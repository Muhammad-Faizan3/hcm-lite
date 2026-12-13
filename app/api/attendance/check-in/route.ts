import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { getCompany, httpError } from '@/lib/helpers';
import { Attendance } from '@/lib/models';
import { ymd } from '@/lib/utils';

export const POST = route(async (req) => {
  const user = await requireUser(req);
  const date = ymd();
  if (await Attendance.findOne({ user: user._id, date })) {
    throw httpError(400, 'You have already checked in today');
  }

  const company = await getCompany();
  const now = new Date();
  const [h, m] = company.workStart.split(':').map(Number);
  const late = now.getHours() * 60 + now.getMinutes() > h * 60 + m + company.graceMinutes;
  const record = await Attendance.create({
    user: user._id,
    date,
    checkIn: now,
    status: late ? 'late' : 'present',
  });
  return json(record, 201);
});
