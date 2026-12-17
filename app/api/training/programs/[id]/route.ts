import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageTraining, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { TrainingEnrollment, TrainingProgram } from '@/lib/models';
import {
  assertProgramStatusTransition,
  assertTrainingWindow,
  normalizeTrainingProgram,
  trainingEnrollmentStats,
} from '@/lib/training';

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const manage = canManageTraining(actor.role);
  const { id } = await ctx.params;

  const program = await TrainingProgram.findById(id).populate('createdBy', 'name');
  if (!program) throw httpError(404, 'Training program not found');
  if (!manage && !['published', 'completed'].includes(program.status)) {
    throw httpError(404, 'Training program not found');
  }

  const enrollments = await TrainingEnrollment.find({ program: program._id })
    .populate('employee', 'name empId department designation')
    .populate('nominatedBy', 'name')
    .sort({ createdAt: -1 });
  const stats = trainingEnrollmentStats(enrollments);
  const activeSeats = enrollments.filter((row) => row.status !== 'dropped').length;

  return json({
    ...program.toObject(),
    enrollmentCount: activeSeats,
    seatsLeft: typeof program.capacity === 'number' ? Math.max(0, program.capacity - activeSeats) : null,
    stats,
    enrollments: manage
      ? enrollments
      : enrollments.filter((row) => String((row.employee as { _id?: unknown })._id || row.employee) === String(actor._id)),
  });
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageTraining(actor.role)) throw httpError(403, 'You cannot manage training programs');
  const { id } = await ctx.params;

  const program = await TrainingProgram.findById(id);
  if (!program) throw httpError(404, 'Training program not found');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeTrainingProgram(body, true);
  if (patch.status && patch.status !== program.status) {
    assertProgramStatusTransition(program.status, patch.status);
  }
  const startDate = patch.startDate ?? program.startDate;
  const endDate = patch.endDate ?? program.endDate;
  assertTrainingWindow(startDate, endDate);

  if (patch.capacity !== undefined) {
    const activeSeats = await TrainingEnrollment.countDocuments({
      program: program._id,
      status: { $ne: 'dropped' },
    });
    if (patch.capacity < activeSeats) {
      throw httpError(400, `Capacity cannot be lower than current enrollments (${activeSeats})`);
    }
  }

  Object.assign(program, patch);
  await program.save();
  await logAudit(actor, 'update', 'training_program', program.title);

  const populated = await TrainingProgram.findById(program._id).populate('createdBy', 'name');
  return json(populated!.toObject());
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageTraining(actor.role)) throw httpError(403, 'You cannot manage training programs');
  const { id } = await ctx.params;

  const program = await TrainingProgram.findById(id);
  if (!program) throw httpError(404, 'Training program not found');

  const enrollments = await TrainingEnrollment.countDocuments({ program: program._id });
  if (enrollments > 0) {
    throw httpError(400, 'Remove enrollments before deleting this training program');
  }

  await program.deleteOne();
  await logAudit(actor, 'delete', 'training_program', program.title);
  return json({ ok: true });
});
