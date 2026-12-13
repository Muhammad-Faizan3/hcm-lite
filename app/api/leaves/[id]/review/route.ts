import { json, readJson, route, type RouteContext } from '@/lib/api';
import { isAdminRole, requireRole, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Leave, User } from '@/lib/models';

interface ReviewBody {
  status?: string;
  comment?: string;
}

export const PUT = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');
  const { id } = await ctx.params;

  const { status, comment = '' } = await readJson<ReviewBody>(req);
  if (!status || !['approved', 'rejected'].includes(status)) {
    throw httpError(400, 'Status must be approved or rejected');
  }

  const leave = await Leave.findById(id);
  if (!leave) throw httpError(404, 'Leave request not found');
  if (leave.status !== 'pending') throw httpError(400, `This request is already ${leave.status}`);
  if (String(leave.user) === String(actor._id)) throw httpError(403, 'You cannot review your own leave request');

  const owner = await User.findById(leave.user);
  if (!owner) throw httpError(404, 'Employee not found');
  if (owner.role !== 'employee' && !isAdminRole(actor.role)) {
    throw httpError(403, 'Only an admin can review HR or Admin leave requests');
  }

  if (status === 'approved' && leave.type !== 'unpaid') {
    if (owner.leaveBalance[leave.type] < leave.days) {
      throw httpError(400, `${owner.name} only has ${owner.leaveBalance[leave.type]} ${leave.type} day(s) left`);
    }
    owner.leaveBalance[leave.type] -= leave.days;
    await owner.save();
  }

  leave.status = status as 'approved' | 'rejected';
  leave.comment = comment;
  leave.reviewedBy = actor._id;
  await leave.save();

  await logAudit(actor, status.toUpperCase(), 'Leave', `${owner.name} ${leave.type} ${leave.from}→${leave.to}`);
  await notify(
    owner._id,
    `Your ${leave.type} leave (${leave.from} to ${leave.to}) was ${status}.${comment ? ' Note: ' + comment : ''}`,
    '/leaves',
  );
  return json(leave);
});
