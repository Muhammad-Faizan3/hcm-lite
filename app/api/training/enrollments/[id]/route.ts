import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageTraining, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { TrainingEnrollment } from '@/lib/models';
import { assertEnrollmentStatusTransition, normalizeEnrollmentUpdate } from '@/lib/training';

type IdContext = RouteContext<{ id: string }>;

const POPULATE = [
  { path: 'employee', select: 'name empId department designation' },
  { path: 'program', select: 'title category mode startDate endDate status capacity' },
  { path: 'nominatedBy', select: 'name' },
];

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageTraining(actor.role)) throw httpError(403, 'You cannot manage training enrollments');
  const { id } = await ctx.params;

  const enrollment = await TrainingEnrollment.findById(id).populate(POPULATE);
  if (!enrollment) throw httpError(404, 'Enrollment not found');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeEnrollmentUpdate(body);
  const nextStatus = patch.status ?? enrollment.status;
  assertEnrollmentStatusTransition(enrollment.status, nextStatus);

  if (patch.status) enrollment.status = patch.status;
  if (Object.prototype.hasOwnProperty.call(body, 'notes')) enrollment.notes = patch.notes;
  if (Object.prototype.hasOwnProperty.call(body, 'feedback')) enrollment.feedback = patch.feedback;
  if (Object.prototype.hasOwnProperty.call(body, 'score')) enrollment.score = patch.score;

  if (enrollment.status === 'completed') {
    enrollment.completedAt = enrollment.completedAt || new Date();
  } else {
    enrollment.completedAt = undefined;
  }

  await enrollment.save();
  const employee = enrollment.employee as { _id?: unknown; name?: string };
  const program = enrollment.program as { title?: string };
  await logAudit(actor, 'update', 'training_enrollment', `${employee.name || 'Employee'} -> ${program.title || 'Program'} (${enrollment.status})`);
  if (String(employee._id) !== String(actor._id)) {
    await notify(employee._id as string, `Your training status was updated: ${program.title || 'Training'} (${enrollment.status})`, '/training');
  }

  const populated = await TrainingEnrollment.findById(enrollment._id).populate(POPULATE);
  return json(populated!.toObject());
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;
  const enrollment = await TrainingEnrollment.findById(id).populate(POPULATE);
  if (!enrollment) throw httpError(404, 'Enrollment not found');

  const employee = enrollment.employee as { _id?: unknown; name?: string };
  const isOwner = String(employee._id) === String(actor._id);
  const manage = canManageTraining(actor.role);
  if (!manage && !isOwner) throw httpError(403, 'You cannot remove this enrollment');
  if (!manage && enrollment.status === 'completed') {
    throw httpError(400, 'Completed training cannot be removed');
  }

  await enrollment.deleteOne();
  const program = enrollment.program as { title?: string };
  await logAudit(actor, 'delete', 'training_enrollment', `${employee.name || 'Employee'} -> ${program.title || 'Program'}`);
  return json({ ok: true });
});
