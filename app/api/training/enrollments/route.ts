import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManageTraining, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { TrainingEnrollment, TrainingProgram, User, type ITrainingEnrollment } from '@/lib/models';
import { canEnrollInProgram, trainingEnrollmentStats } from '@/lib/training';

const POPULATE = [
  { path: 'employee', select: 'name empId department designation' },
  { path: 'program', select: 'title category mode startDate endDate status capacity' },
  { path: 'nominatedBy', select: 'name' },
];

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const manage = canManageTraining(actor.role);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<ITrainingEnrollment> = {};
  if (!manage) q.employee = actor._id;
  const employee = params.get('employee');
  if (employee && employee !== 'all' && manage) q.employee = employee;
  const program = params.get('program');
  if (program && program !== 'all') q.program = program;
  const status = params.get('status');
  if (status && status !== 'all') q.status = status;

  const enrollments = await TrainingEnrollment.find(q)
    .populate(POPULATE)
    .sort({ createdAt: -1 })
    .limit(1000);

  return json({ items: enrollments, summary: trainingEnrollmentStats(enrollments) });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  const manage = canManageTraining(actor.role);
  const body = await readJson<Record<string, unknown>>(req);

  const programId = String(body.program ?? '').trim();
  if (!programId) throw httpError(400, 'Training program is required');
  const program = await TrainingProgram.findById(programId).select('title status capacity');
  if (!program) throw httpError(404, 'Training program not found');

  const requestedEmployee = String(body.employee ?? '').trim();
  const employeeId = requestedEmployee || String(actor._id);
  if (!manage && employeeId !== String(actor._id)) {
    throw httpError(403, 'You can only enroll yourself');
  }
  if (!manage && !canEnrollInProgram(program.status)) {
    throw httpError(400, 'This training program is not open for enrollment');
  }
  if (manage && program.status === 'cancelled') {
    throw httpError(400, 'Cannot enroll employees in a cancelled program');
  }

  const employee = await User.findOne({ _id: employeeId, active: true }).select('name');
  if (!employee) throw httpError(404, 'Employee not found');

  const existing = await TrainingEnrollment.findOne({ program: program._id, employee: employee._id });
  if (existing && existing.status !== 'dropped') {
    throw httpError(400, 'Employee is already enrolled in this program');
  }

  const activeSeats = await TrainingEnrollment.countDocuments({
    program: program._id,
    status: { $ne: 'dropped' },
  });
  if (typeof program.capacity === 'number' && activeSeats >= program.capacity) {
    throw httpError(400, 'This training program is full');
  }

  const status = manage
    ? (String(body.status ?? 'nominated').trim() || 'nominated')
    : 'enrolled';
  if (!['nominated', 'enrolled'].includes(status)) {
    throw httpError(400, 'New enrollments can only be nominated or enrolled');
  }

  let enrollment;
  if (existing) {
    existing.status = status as ITrainingEnrollment['status'];
    existing.nominatedBy = actor._id;
    existing.notes = String(body.notes ?? '').trim().slice(0, 2000) || undefined;
    existing.completedAt = undefined;
    existing.score = undefined;
    existing.feedback = undefined;
    await existing.save();
    enrollment = existing;
  } else {
    enrollment = await TrainingEnrollment.create({
      program: program._id,
      employee: employee._id,
      status,
      nominatedBy: actor._id,
      notes: String(body.notes ?? '').trim().slice(0, 2000) || undefined,
    });
  }

  await logAudit(actor, 'enroll', 'training_enrollment', `${employee.name} -> ${program.title}`);
  if (employeeId !== String(actor._id)) {
    await notify(employee._id, `You were ${status} for training: ${program.title}`, '/training');
  }

  const populated = await TrainingEnrollment.findById(enrollment._id).populate(POPULATE);
  return json(populated!.toObject(), existing ? 200 : 201);
});
