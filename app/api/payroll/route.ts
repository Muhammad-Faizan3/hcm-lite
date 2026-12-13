import type { FilterQuery } from 'mongoose';
import { json, route } from '@/lib/api';
import { canManagePayroll, requireUser } from '@/lib/auth';
import { httpError } from '@/lib/helpers';
import { Payroll, type IPayroll, type UserLite } from '@/lib/models';

const validMonth = (month: string | null): month is string => !!month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManagePayroll(actor.role)) throw httpError(403, 'You cannot view payroll');

  const month = req.nextUrl.searchParams.get('month');
  const q: FilterQuery<IPayroll> = validMonth(month) ? { month } : {};
  const rows = await Payroll.find(q)
    .populate<{ user: UserLite }>('user', 'name empId department')
    .sort({ month: -1 })
    .limit(500);
  return json(rows);
});
