import { json, route } from '@/lib/api';
import { canManageShifts, requireUser } from '@/lib/auth';
import { Shift, ShiftAssignment, User } from '@/lib/models';
import { buildRoster, dateRange, weekRange } from '@/lib/shifts';
import { ymd } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const canManage = canManageShifts(actor.role);
  const params = req.nextUrl.searchParams;
  const from = params.get('from');
  const to = params.get('to');
  const days = from && to ? dateRange(from, to) : weekRange(from || ymd()).days;
  const rangeFrom = days[0];
  const rangeTo = days[days.length - 1];

  const department = params.get('department');
  const employeeQuery = canManage
    ? { active: true, ...(department && department !== 'all' ? { department } : {}) }
    : { _id: actor._id };

  const [employees, assignments, shifts, departments] = await Promise.all([
    User.find(employeeQuery).select('name empId department designation').sort({ name: 1 }).limit(200),
    ShiftAssignment.find(canManage ? {} : { employee: actor._id })
      .populate('employee', 'name empId department')
      .populate('shift', 'name code start end weeklyOff')
      .limit(2000),
    Shift.find().select('name code start end weeklyOff'),
    canManage ? User.distinct('department', { active: true }) : Promise.resolve([] as string[]),
  ]);

  const rows = buildRoster(
    employees.map((employee) => ({
      _id: employee._id,
      name: employee.name,
      empId: employee.empId,
      department: employee.department,
    })),
    assignments as never,
    shifts.map((shift) => ({
      _id: shift._id,
      name: shift.name,
      code: shift.code,
      start: shift.start,
      end: shift.end,
      weeklyOff: shift.weeklyOff,
    })),
    days,
  );

  return json({
    from: rangeFrom,
    to: rangeTo,
    days,
    rows,
    canManage,
    departments: departments.filter(Boolean).sort(),
  });
});
