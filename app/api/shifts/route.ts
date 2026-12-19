import { json, readJson, route } from '@/lib/api';
import { canManageShifts, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Shift, ShiftAssignment, type IShift } from '@/lib/models';
import { normalizeShift, shiftStats } from '@/lib/shifts';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const canManage = canManageShifts(actor.role);
  const shifts = await Shift.find(canManage ? {} : { active: true }).sort({ name: 1 });
  const assignments = await ShiftAssignment.find(canManage ? {} : { employee: actor._id })
    .populate('employee', 'name empId department designation')
    .populate('shift', 'name code start end weeklyOff')
    .sort({ effectiveFrom: -1 });

  return json({
    items: shifts,
    assignments,
    canManage,
    stats: shiftStats(shifts, assignments),
  });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageShifts(actor.role)) throw httpError(403, 'You cannot manage shifts');

  const body = await readJson<Record<string, unknown>>(req);
  const payload = normalizeShift(body) as IShift;
  if (await Shift.exists({ $or: [{ name: payload.name }, { code: payload.code }] })) {
    throw httpError(409, 'A shift with that name or code already exists');
  }

  const shift = await Shift.create({ ...payload, createdBy: actor._id });
  await logAudit(actor, 'CREATE', 'Shift', `${shift.code} · ${shift.name}`);
  return json(shift, 201);
});
