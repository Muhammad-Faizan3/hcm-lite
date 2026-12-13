import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { httpError } from '@/lib/helpers';
import { Attendance } from '@/lib/models';
import { ymd } from '@/lib/utils';

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const record = await Attendance.findOne({ user: user._id, date: ymd() });
  if (!record) throw httpError(400, 'You have not checked in today');
  if (record.checkOut) throw httpError(400, 'You have already checked out today');
  if (!record.checkIn) throw httpError(400, 'You have not checked in today');

  record.checkOut = new Date();
  record.hours = Math.round(((record.checkOut.getTime() - record.checkIn.getTime()) / 36e5) * 100) / 100;
  await record.save();
  return json(record);
});
