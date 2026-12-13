import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManagePayroll, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { User, type Salary } from '@/lib/models';

interface SalaryBody {
  basic?: number | string;
  allowances?: number | string;
  deductions?: number | string;
}

export const PUT = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  if (!canManagePayroll(actor.role)) throw httpError(403, 'You cannot edit salary records');
  const { id } = await ctx.params;

  const user = await User.findById(id);
  if (!user) throw httpError(404, 'Employee not found');

  const body = await readJson<SalaryBody>(req);
  const salary = {} as Salary;
  for (const key of ['basic', 'allowances', 'deductions'] as const) {
    const value = Number(body[key]);
    if (Number.isNaN(value) || value < 0) throw httpError(400, `${key} must be a non-negative number`);
    salary[key] = value;
  }

  user.salary = salary;
  await user.save();
  await logAudit(
    actor,
    'UPDATE_SALARY',
    'Salary',
    `${user.name}: basic ${salary.basic}, allowances ${salary.allowances}, deductions ${salary.deductions}`,
  );
  await notify(user._id, 'Your salary structure was updated.', '/payroll');
  return json(user);
});
