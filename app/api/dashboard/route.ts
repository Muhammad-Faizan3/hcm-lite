import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { employeeStats, orgStats } from '@/lib/services/dashboard';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const mine = await employeeStats(user);
  if (user.role === 'employee') return json({ scope: 'employee', mine });
  return json({ scope: 'org', org: await orgStats(), mine });
});
