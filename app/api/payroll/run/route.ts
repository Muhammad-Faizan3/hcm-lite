import { json, readJson, route } from '@/lib/api';
import { canManagePayroll, requireUser } from '@/lib/auth';
import { getCompany, httpError, logAudit, notify } from '@/lib/helpers';
import { Attendance, Leave, Payroll, User } from '@/lib/models';
import { computeNet, weekdaysInMonth } from '@/lib/utils';

const validMonth = (month: unknown): month is string =>
  typeof month === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(month);

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManagePayroll(actor.role)) throw httpError(403, 'You cannot run payroll');

  const { month } = await readJson<{ month?: string }>(req);
  if (!validMonth(month)) throw httpError(400, 'Choose a month in YYYY-MM format');

  const now = new Date();
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (month > currentMonth) throw httpError(400, 'You cannot run payroll for a future month');

  const company = await getCompany();
  const users = await User.find({ active: true });
  let count = 0;
  let total = 0;

  for (const user of users) {
    if (!user.salary || user.salary.basic + user.salary.allowances <= 0) continue;

    const leaves = await Leave.find({ user: user._id, type: 'unpaid', status: 'approved' });
    const unpaidDays = leaves.reduce((sum, leave) => sum + weekdaysInMonth(leave.from, leave.to, month), 0);
    const presentDays = await Attendance.countDocuments({ user: user._id, date: new RegExp(`^${month}`) });
    const { gross, unpaidDeduction, net } = computeNet(user.salary, unpaidDays, company.workingDays);

    await Payroll.findOneAndUpdate(
      { user: user._id, month },
      {
        user: user._id,
        month,
        basic: user.salary.basic,
        allowances: user.salary.allowances,
        deductions: user.salary.deductions,
        unpaidDays,
        unpaidDeduction,
        presentDays,
        gross,
        net,
        generatedBy: actor._id,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    await notify(user._id, `Your payslip for ${month} is ready.`, '/payroll');
    count++;
    total += net;
  }

  await logAudit(actor, 'RUN_PAYROLL', 'Payroll', `${month}: ${count} payslips, total net ${total}`);
  return json({ month, count, total });
});
