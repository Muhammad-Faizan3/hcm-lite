import { httpError } from './helpers';
import {
  TRAINING_CATEGORIES,
  TRAINING_ENROLLMENT_STATUSES,
  TRAINING_MODES,
  TRAINING_PROGRAM_STATUSES,
  type ITrainingEnrollment,
  type ITrainingProgram,
  type TrainingCategory,
  type TrainingEnrollmentStatus,
  type TrainingMode,
  type TrainingProgramStatus,
} from './models';
import { isYmd } from './utils';

const text = (value: unknown, max = 200): string => String(value ?? '').trim().slice(0, max);
const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  fallback?: T,
): T | undefined => {
  const raw = text(value, 40).toLowerCase();
  if (!raw) return fallback;
  if (!(allowed as readonly string[]).includes(raw)) {
    throw httpError(400, `${label} must be one of: ${allowed.join(', ')}`);
  }
  return raw as T;
};

const optionalDate = (value: unknown, label: string): string | undefined => {
  const raw = text(value, 10);
  if (!raw) return undefined;
  if (!isYmd(raw)) throw httpError(400, `${label} must be a valid date`);
  return raw;
};

const optionalCapacity = (value: unknown): number | undefined => {
  if (value === '' || value === null || value === undefined) return undefined;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 5000) {
    throw httpError(400, 'Capacity must be a whole number between 1 and 5000');
  }
  return n;
};

/** Validate a training program. Pass `partial` when applying an update. */
export function normalizeTrainingProgram(
  body: Record<string, unknown>,
  partial = false,
): Partial<ITrainingProgram> {
  const out: Partial<ITrainingProgram> = {};

  if (!partial || has(body, 'title')) {
    const title = text(body.title, 160);
    if (!title) throw httpError(400, 'Program title is required');
    out.title = title;
  }
  if (!partial || has(body, 'category')) {
    out.category = oneOf(body.category, TRAINING_CATEGORIES, 'Training category', 'other') as TrainingCategory;
  }
  if (!partial || has(body, 'description')) out.description = text(body.description, 4000) || undefined;
  if (!partial || has(body, 'trainer')) out.trainer = text(body.trainer, 120) || undefined;
  if (!partial || has(body, 'mode')) {
    out.mode = oneOf(body.mode, TRAINING_MODES, 'Training mode', 'onsite') as TrainingMode;
  }
  if (!partial || has(body, 'locationOrLink')) {
    out.locationOrLink = text(body.locationOrLink, 300) || undefined;
  }
  if (!partial || has(body, 'startDate')) out.startDate = optionalDate(body.startDate, 'Start date');
  if (!partial || has(body, 'endDate')) out.endDate = optionalDate(body.endDate, 'End date');
  if (!partial || has(body, 'capacity')) out.capacity = optionalCapacity(body.capacity);
  if (!partial || has(body, 'status')) {
    out.status = oneOf(
      body.status,
      TRAINING_PROGRAM_STATUSES,
      'Training status',
      'draft',
    ) as TrainingProgramStatus;
  }

  return out;
}

export function assertTrainingWindow(startDate?: string, endDate?: string): void {
  if (startDate && endDate && startDate > endDate) {
    throw httpError(400, 'Training end date must be after the start date');
  }
}

export function assertProgramStatusTransition(
  from: TrainingProgramStatus,
  to: TrainingProgramStatus,
): void {
  if (!(TRAINING_PROGRAM_STATUSES as readonly string[]).includes(to)) {
    throw httpError(400, 'Invalid training status');
  }
  if (from === to) return;
  if (from === 'cancelled') throw httpError(400, 'A cancelled program cannot be changed');
  if (from === 'completed' && to !== 'completed') {
    throw httpError(400, 'A completed program cannot be reopened');
  }
}

export function canEnrollInProgram(status: TrainingProgramStatus): boolean {
  return status === 'published';
}

export function normalizeEnrollmentStatus(value: unknown): TrainingEnrollmentStatus {
  return oneOf(
    value,
    TRAINING_ENROLLMENT_STATUSES,
    'Enrollment status',
    'nominated',
  ) as TrainingEnrollmentStatus;
}

export function assertEnrollmentStatusTransition(
  from: TrainingEnrollmentStatus,
  to: TrainingEnrollmentStatus,
): void {
  if (from === to) return;
  if (from === 'completed') throw httpError(400, 'A completed enrollment cannot be changed');
  if (from === 'dropped' && to === 'completed') {
    throw httpError(400, 'A dropped enrollment cannot be marked completed');
  }
}

export function normalizeEnrollmentUpdate(body: Record<string, unknown>): Partial<ITrainingEnrollment> {
  const out: Partial<ITrainingEnrollment> = {};
  if (has(body, 'status')) out.status = normalizeEnrollmentStatus(body.status);
  if (has(body, 'notes')) out.notes = text(body.notes, 2000) || undefined;
  if (has(body, 'feedback')) out.feedback = text(body.feedback, 2000) || undefined;
  if (has(body, 'score')) {
    if (body.score === '' || body.score === null || body.score === undefined) {
      out.score = undefined;
    } else {
      const n = Number(body.score);
      if (!Number.isInteger(n) || n < 0 || n > 100) {
        throw httpError(400, 'Score must be a whole number between 0 and 100');
      }
      out.score = n;
    }
  }
  return out;
}

export interface TrainingProgramStats {
  programs: number;
  published: number;
  completed: number;
  draft: number;
}

export function trainingProgramStats(
  programs: Array<{ status: TrainingProgramStatus }>,
): TrainingProgramStats {
  return {
    programs: programs.length,
    published: programs.filter((program) => program.status === 'published').length,
    completed: programs.filter((program) => program.status === 'completed').length,
    draft: programs.filter((program) => program.status === 'draft').length,
  };
}

export interface TrainingEnrollmentStats {
  total: number;
  nominated: number;
  enrolled: number;
  completed: number;
  dropped: number;
}

export function trainingEnrollmentStats(
  enrollments: Array<{ status: TrainingEnrollmentStatus }>,
): TrainingEnrollmentStats {
  return {
    total: enrollments.length,
    nominated: enrollments.filter((row) => row.status === 'nominated').length,
    enrolled: enrollments.filter((row) => row.status === 'enrolled').length,
    completed: enrollments.filter((row) => row.status === 'completed').length,
    dropped: enrollments.filter((row) => row.status === 'dropped').length,
  };
}
