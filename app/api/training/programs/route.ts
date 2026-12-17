import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManageTraining, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { TrainingEnrollment, TrainingProgram, type ITrainingProgram } from '@/lib/models';
import {
  assertTrainingWindow,
  normalizeTrainingProgram,
  trainingEnrollmentStats,
  trainingProgramStats,
} from '@/lib/training';
import { escapeRegex } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const manage = canManageTraining(actor.role);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<ITrainingProgram> = {};
  if (!manage) q.status = { $in: ['published', 'completed'] };
  const status = params.get('status');
  if (status && status !== 'all' && (manage || status !== 'draft' && status !== 'cancelled')) {
    q.status = status;
  }
  const category = params.get('category');
  if (category && category !== 'all') q.category = category;
  const search = params.get('q');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    q.$or = ['title', 'trainer', 'description', 'locationOrLink'].map((field) => ({ [field]: pattern }));
  }

  const programs = await TrainingProgram.find(q)
    .populate('createdBy', 'name')
    .sort({ startDate: -1, createdAt: -1 })
    .limit(500);

  const ids = programs.map((program) => program._id);
  const enrollments = await TrainingEnrollment.find({ program: { $in: ids } })
    .select('program employee status')
    .lean();

  const byProgram = new Map<string, typeof enrollments>();
  for (const row of enrollments) {
    const key = String(row.program);
    const list = byProgram.get(key) || [];
    list.push(row);
    byProgram.set(key, list);
  }

  const items = programs.map((program) => {
    const rows = byProgram.get(String(program._id)) || [];
    const stats = trainingEnrollmentStats(rows);
    const mine = rows.find((row) => String(row.employee) === String(actor._id));
    const activeSeats = rows.filter((row) => row.status !== 'dropped').length;
    return {
      ...program.toObject(),
      enrollmentCount: activeSeats,
      completedCount: stats.completed,
      myEnrollmentStatus: mine?.status || null,
      isEnrolled: Boolean(mine && mine.status !== 'dropped'),
      seatsLeft:
        typeof program.capacity === 'number' ? Math.max(0, program.capacity - activeSeats) : null,
    };
  });

  const summary = {
    ...trainingProgramStats(programs),
    enrollments: enrollments.length,
    completedEnrollments: enrollments.filter((row) => row.status === 'completed').length,
  };

  return json({ items, summary, canManage: manage });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageTraining(actor.role)) throw httpError(403, 'You cannot manage training programs');

  const body = await readJson<Record<string, unknown>>(req);
  const payload = normalizeTrainingProgram(body);
  assertTrainingWindow(payload.startDate, payload.endDate);

  const program = await TrainingProgram.create({ ...payload, createdBy: actor._id });
  await logAudit(actor, 'create', 'training_program', program.title);

  const populated = await TrainingProgram.findById(program._id).populate('createdBy', 'name');
  return json(populated!.toObject(), 201);
});
