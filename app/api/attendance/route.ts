import type { FilterQuery } from 'mongoose';
import { json, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { Attendance, type IAttendance, type UserLite } from '@/lib/models';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IAttendance> = {};
  const date = params.get('date');
  const month = params.get('month');
  if (date) q.date = date;
  else if (month && /^\d{4}-\d{2}$/.test(month)) q.date = new RegExp(`^${month}`);
  if (params.get('user')) q.user = params.get('user') as string;

  const rows = await Attendance.find(q)
    .populate<{ user: UserLite }>('user', 'name empId department')
    .sort({ date: -1 })
    .limit(500);
  return json(rows);
});
