import { json, route } from '@/lib/api';
import { canManagePayroll, requireUser } from '@/lib/auth';
import { httpError } from '@/lib/helpers';
import { User } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  if (!canManagePayroll(user.role)) throw httpError(403, 'You cannot view salary records');
  const employees = await User.find({ active: true })
    .select('name empId department designation role salary')
    .sort({ name: 1 });
  return json(employees);
});
