import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { httpError, logAudit, notifyRoles } from '@/lib/helpers';
import { LEAVE_TYPES, Leave, type ILeave, type LeaveStatus, type LeaveType, type PaidLeaveType, type UserLite } from '@/lib/models';
import { isYmd, weekdaysBetween } from '@/lib/utils';

interface LeaveBody {
  type?: string;
  from?: string;
  to?: string;
  reason?: string;
}

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const { type, from, to, reason = '' } = await readJson<LeaveBody>(req);

  if (!type || !(LEAVE_TYPES as readonly string[]).includes(type)) throw httpError(400, 'Choose a valid leave type');
  if (!isYmd(from) || !isYmd(to)) throw httpError(400, 'Choose valid start and end dates');
  if (to < from) throw httpError(400, 'End date cannot be before start date');

  const days = weekdaysBetween(from, to);
  if (days < 1) throw httpError(400, 'The selected dates contain no working days');

  if (type !== 'unpaid') {
    const paidType = type as PaidLeaveType;
    if (user.leaveBalance[paidType] < days) {
      throw httpError(
        400,
        `Not enough ${type} leave: you have ${user.leaveBalance[paidType]} day(s) left and requested ${days}`,
      );
    }
  }

  const clash = await Leave.findOne({
    user: user._id,
    status: { $in: ['pending', 'approved'] },
    from: { $lte: to },
    to: { $gte: from },
  });
  if (clash) throw httpError(400, `These dates overlap an existing ${clash.status} leave (${clash.from} to ${clash.to})`);

  const leave = await Leave.create({ user: user._id, type: type as LeaveType, from, to, days, reason });
  await logAudit(user, 'APPLY', 'Leave', `${type} ${from}→${to} (${days}d)`);
  await notifyRoles(
    user.role === 'employee' ? ['hr', 'admin'] : ['admin'],
    `${user.name} requested ${days} day(s) of ${type} leave.`,
    '/leaves',
    user._id,
  );
  return json(leave, 201);
});

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');

  const status = req.nextUrl.searchParams.get('status');
  const q: FilterQuery<ILeave> = status ? { status: status as LeaveStatus } : {};
  const rows = await Leave.find(q)
    .populate<{ user: UserLite }>('user', 'name empId department role')
    .populate('reviewedBy', 'name')
    .sort({ createdAt: -1 })
    .limit(300);
  return json(rows);
});
