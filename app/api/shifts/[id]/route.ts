import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageShifts, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Shift, ShiftAssignment } from '@/lib/models';
import { normalizeShift } from '@/lib/shifts';

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  await requireUser(req);
  const { id } = await ctx.params;
  const shift = await Shift.findById(id);
  if (!shift) throw httpError(404, 'Shift not found');
  return json(shift);
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageShifts(actor.role)) throw httpError(403, 'You cannot manage shifts');
  const { id } = await ctx.params;

  const shift = await Shift.findById(id);
  if (!shift) throw httpError(404, 'Shift not found');
  const patch = normalizeShift(await readJson<Record<string, unknown>>(req), true);
  const name = patch.name ?? shift.name;
  const code = patch.code ?? shift.code;
  if (await Shift.exists({ _id: { $ne: shift._id }, $or: [{ name }, { code }] })) {
    throw httpError(409, 'A shift with that name or code already exists');
  }

  Object.assign(shift, patch);
  await shift.save();
  await logAudit(actor, 'UPDATE', 'Shift', `${shift.code} · ${shift.name}`);
  return json(shift);
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageShifts(actor.role)) throw httpError(403, 'You cannot manage shifts');
  const { id } = await ctx.params;

  const shift = await Shift.findById(id);
  if (!shift) throw httpError(404, 'Shift not found');
  if (await ShiftAssignment.exists({ shift: shift._id })) {
    throw httpError(400, 'Remove this shift from its assignments before deleting it');
  }

  await shift.deleteOne();
  await logAudit(actor, 'DELETE', 'Shift', `${shift.code} · ${shift.name}`);
  return json({ ok: true });
});
