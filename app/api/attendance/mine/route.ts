import type { FilterQuery } from 'mongoose';
import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Attendance, type IAttendance } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const month = req.nextUrl.searchParams.get('month');
  const q: FilterQuery<IAttendance> = { user: user._id };
  if (month && /^\d{4}-\d{2}$/.test(month)) q.date = new RegExp(`^${month}`);
  return json(await Attendance.find(q).sort({ date: -1 }).limit(100));
});
