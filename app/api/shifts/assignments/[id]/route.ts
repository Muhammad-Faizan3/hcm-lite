import { json, route, type RouteContext } from '@/lib/api';
import { canManageShifts, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { ShiftAssignment } from '@/lib/models';

type IdContext = RouteContext<{ id: string }>;

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageShifts(actor.role)) throw httpError(403, 'You cannot manage shifts');
  const { id } = await ctx.params;

  const assignment = await ShiftAssignment.findById(id)
    .populate('employee', 'name')
    .populate('shift', 'code');
  if (!assignment) throw httpError(404, 'Shift assignment not found');
  await assignment.deleteOne();

  const employee = assignment.employee as { name?: string };
  const shift = assignment.shift as { code?: string };
  await logAudit(actor, 'UNASSIGN', 'Shift', `${employee.name || 'Employee'}: ${shift.code || 'shift'} removed`);
  return json({ ok: true });
});
