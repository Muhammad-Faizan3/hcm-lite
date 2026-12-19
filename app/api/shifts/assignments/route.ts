import { json, readJson, route } from '@/lib/api';
import { canManageShifts, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Shift, ShiftAssignment, User } from '@/lib/models';
import { assertNoShiftOverlap, normalizeAssignment } from '@/lib/shifts';

const POPULATE = [
  { path: 'employee', select: 'name empId department designation' },
  { path: 'shift', select: 'name code start end weeklyOff' },
];

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const canManage = canManageShifts(actor.role);
  const assignments = await ShiftAssignment.find(canManage ? {} : { employee: actor._id })
    .populate(POPULATE)
    .sort({ effectiveFrom: -1 });
  return json({ items: assignments, canManage });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageShifts(actor.role)) throw httpError(403, 'You cannot manage shifts');

  const data = normalizeAssignment(await readJson<Record<string, unknown>>(req));
  const employee = await User.findOne({ _id: data.employee, active: true }).select('name');
  if (!employee) throw httpError(404, 'Employee not found or inactive');
  const shift = await Shift.findById(data.shift);
  if (!shift) throw httpError(404, 'Shift not found');
  if (!shift.active) throw httpError(400, 'An inactive shift cannot be assigned');

  const existing = await ShiftAssignment.find({ employee: employee._id });
  assertNoShiftOverlap(existing, data);

  const assignment = await ShiftAssignment.create({
    employee: employee._id,
    shift: shift._id,
    effectiveFrom: data.effectiveFrom,
    effectiveTo: data.effectiveTo,
    assignedBy: actor._id,
    notes: data.notes,
  });
  await logAudit(actor, 'ASSIGN', 'Shift', `${employee.name}: ${shift.code} from ${assignment.effectiveFrom}`);
  if (String(employee._id) !== String(actor._id)) {
    await notify(employee._id, `Shift assigned: ${shift.name} (${shift.start}–${shift.end}) from ${assignment.effectiveFrom}`, '/shifts');
  }

  const populated = await ShiftAssignment.findById(assignment._id).populate(POPULATE);
  return json(populated!.toObject(), 201);
});
