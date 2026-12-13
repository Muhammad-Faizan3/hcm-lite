import { json, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { User } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  requireRole(user, 'admin', 'hr');
  const employees = await User.find({ active: true })
    .select('name empId department designation role salary')
    .sort({ name: 1 });
  return json(employees);
});
