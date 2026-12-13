import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Payroll } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  return json(await Payroll.find({ user: user._id }).sort({ month: -1 }));
});
