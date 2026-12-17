import { httpError } from './helpers';
import {
  CYCLE_STATUSES,
  CYCLE_TYPES,
  GOAL_CATEGORIES,
  GOAL_PRIORITIES,
  GOAL_STATUSES,
  type CycleStatus,
  type CycleType,
  type GoalCategory,
  type GoalPriority,
  type GoalStatus,
  type IPerformanceGoal,
  type IReviewCycle,
  type IReviewSubmission,
  type ReviewStage,
} from './models';
import { isYmd, parseYmd, ymd } from './utils';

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

const integer = (value: unknown, min: number, max: number, label: string, fallback?: number): number => {
  if (value === '' || value === null || value === undefined) {
    if (fallback !== undefined) return fallback;
    throw httpError(400, `${label} is required`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw httpError(400, `${label} must be a whole number between ${min} and ${max}`);
  }
  return n;
};

const optionalDate = (value: unknown, label: string): string | undefined => {
  const raw = text(value, 10);
  if (!raw) return undefined;
  if (!isYmd(raw)) throw httpError(400, `${label} must be a valid date`);
  return raw;
};

export const RATING_MIN = 1;
export const RATING_MAX = 5;

/** Validate a performance goal. Pass `partial` when applying an update. */
export function normalizeGoal(
  body: Record<string, unknown>,
  partial = false,
): Partial<IPerformanceGoal> {
  const out: Partial<IPerformanceGoal> = {};

  if (!partial || has(body, 'title')) {
    const title = text(body.title, 160);
    if (!title) throw httpError(400, 'Goal title is required');
    out.title = title;
  }
  if (!partial || has(body, 'description')) {
    out.description = text(body.description, 4000) || undefined;
  }
  if (!partial || has(body, 'category')) {
    out.category = oneOf(body.category, GOAL_CATEGORIES, 'Goal category', 'okr') as GoalCategory;
  }
  if (!partial || has(body, 'priority')) {
    out.priority = oneOf(body.priority, GOAL_PRIORITIES, 'Goal priority', 'medium') as GoalPriority;
  }
  if (!partial || has(body, 'weight')) {
    out.weight = integer(body.weight, 0, 100, 'Goal weight', 20);
  }
  if (!partial || has(body, 'target')) out.target = text(body.target, 300) || undefined;
  if (!partial || has(body, 'progress')) {
    out.progress = integer(body.progress, 0, 100, 'Goal progress', 0);
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, GOAL_STATUSES, 'Goal status', 'not_started') as GoalStatus;
  }
  if (!partial || has(body, 'dueDate')) {
    out.dueDate = optionalDate(body.dueDate, 'Due date');
  }
  if (!partial || has(body, 'cycle')) {
    const cycle = text(body.cycle, 40);
    out.cycle = (cycle || undefined) as IPerformanceGoal['cycle'];
  }

  // Keep status and progress in sync so a completed goal always shows 100%.
  if (out.status === 'completed') {
    out.progress = 100;
  } else if (
    out.progress !== undefined &&
    out.progress >= 100 &&
    out.status !== 'cancelled'
  ) {
    out.status = 'completed';
  }

  return out;
}

/** Derive the stored goal status from the requested status and progress. */
export function resolveGoalState(
  requestedStatus: GoalStatus | undefined,
  progress: number,
): { status: GoalStatus; progress: number } {
  if (requestedStatus === 'cancelled') return { status: 'cancelled', progress };
  if (requestedStatus === 'completed' || progress >= 100) {
    return { status: 'completed', progress: 100 };
  }
  if (progress > 0) return { status: 'in_progress', progress };
  return { status: 'not_started', progress: 0 };
}

/** Validate a review cycle. Pass `partial` when applying an update. */
export function normalizeCycle(
  body: Record<string, unknown>,
  partial = false,
): Partial<IReviewCycle> {
  const out: Partial<IReviewCycle> = {};

  if (!partial || has(body, 'name')) {
    const name = text(body.name, 160);
    if (!name) throw httpError(400, 'Cycle name is required');
    out.name = name;
  }
  if (!partial || has(body, 'type')) {
    out.type = oneOf(body.type, CYCLE_TYPES, 'Cycle type', 'annual') as CycleType;
  }
  if (!partial || has(body, 'startDate')) {
    const startDate = optionalDate(body.startDate, 'Start date');
    if (!startDate) throw httpError(400, 'Start date is required');
    out.startDate = startDate;
  }
  if (!partial || has(body, 'endDate')) {
    const endDate = optionalDate(body.endDate, 'End date');
    if (!endDate) throw httpError(400, 'End date is required');
    out.endDate = endDate;
  }
  if (!partial || has(body, 'selfReviewDue')) {
    out.selfReviewDue = optionalDate(body.selfReviewDue, 'Self review due date');
  }
  if (!partial || has(body, 'managerReviewDue')) {
    out.managerReviewDue = optionalDate(body.managerReviewDue, 'Manager review due date');
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, CYCLE_STATUSES, 'Cycle status', 'draft') as CycleStatus;
  }
  if (!partial || has(body, 'description')) {
    out.description = text(body.description, 4000) || undefined;
  }

  return out;
}

/** Validate a merged cycle window, including optional review due dates. */
export function assertCycleWindow(
  startDate: string,
  endDate: string,
  selfReviewDue?: string,
  managerReviewDue?: string,
): void {
  if (startDate > endDate) throw httpError(400, 'Cycle end date must be after the start date');
  for (const [label, due] of [
    ['Self review due date', selfReviewDue],
    ['Manager review due date', managerReviewDue],
  ] as const) {
    if (due && (due < startDate || due > endDate)) {
      throw httpError(400, `${label} must fall inside the cycle`);
    }
  }
  if (selfReviewDue && managerReviewDue && selfReviewDue > managerReviewDue) {
    throw httpError(400, 'Manager review due date must be after the self review due date');
  }
}

/** Enforce draft -> active -> closed, with no backwards or skipped steps. */
export function assertCycleTransition(from: CycleStatus, to: CycleStatus): void {
  if (!(CYCLE_STATUSES as readonly string[]).includes(to)) {
    throw httpError(400, 'Invalid cycle status');
  }
  if (from === to) return;
  if (from === 'closed') throw httpError(400, 'A closed cycle cannot be reopened');
  if (from === 'draft' && to === 'closed') {
    throw httpError(400, 'Activate the cycle before closing it');
  }
  if (from === 'active' && to === 'draft') {
    throw httpError(400, 'An active cycle cannot return to draft');
  }
}

export function reviewStage(review: {
  selfReview?: Pick<IReviewSubmission, 'submittedAt'> | null;
  managerReview?: Pick<IReviewSubmission, 'submittedAt'> | null;
}): ReviewStage {
  if (review.managerReview?.submittedAt) return 'completed';
  if (review.selfReview?.submittedAt) return 'pending_manager';
  return 'pending_self';
}

export function reviewRating(review: {
  selfReview?: Pick<IReviewSubmission, 'rating'> | null;
  managerReview?: Pick<IReviewSubmission, 'rating'> | null;
}): number | undefined {
  return review.managerReview?.rating ?? review.selfReview?.rating;
}

/** Validate a submitted self or manager review. A rating is required. */
export function normalizeReviewEntry(body: unknown, label: string): IReviewSubmission {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw httpError(400, `${label} details are required`);
  }
  const record = body as Record<string, unknown>;
  const out: IReviewSubmission = {};
  out.rating = integer(record.rating, RATING_MIN, RATING_MAX, `${label} rating`);
  out.strengths = text(record.strengths, 4000) || undefined;
  out.improvements = text(record.improvements, 4000) || undefined;
  out.comments = text(record.comments, 4000) || undefined;
  return out;
}

export type GoalHealth = 'on_track' | 'at_risk' | 'overdue' | 'done' | 'cancelled';

export function goalHealth(
  goal: { status: GoalStatus; progress: number; dueDate?: string },
  today = ymd(),
): GoalHealth {
  if (goal.status === 'cancelled') return 'cancelled';
  if (goal.status === 'completed' || goal.progress >= 100) return 'done';
  if (goal.dueDate) {
    if (goal.dueDate < today) return 'overdue';
    const daysLeft = Math.round(
      (parseYmd(goal.dueDate).getTime() - parseYmd(today).getTime()) / 86_400_000,
    );
    if (daysLeft <= 7 && goal.progress < 70) return 'at_risk';
  }
  return 'on_track';
}

export interface GoalStats {
  total: number;
  completed: number;
  inProgress: number;
  notStarted: number;
  overdue: number;
  atRisk: number;
  averageProgress: number;
}

export function goalStats(
  goals: Array<{ status: GoalStatus; progress: number; dueDate?: string }>,
  today = ymd(),
): GoalStats {
  const active = goals.filter((goal) => goal.status !== 'cancelled');
  const total = active.length;
  const completed = active.filter(
    (goal) => goal.status === 'completed' || goal.progress >= 100,
  ).length;
  const inProgress = active.filter(
    (goal) => goal.status === 'in_progress' && goal.progress < 100,
  ).length;
  const notStarted = active.filter(
    (goal) => goal.status === 'not_started' && goal.progress === 0,
  ).length;
  const health = active.map((goal) => goalHealth(goal, today));
  return {
    total,
    completed,
    inProgress,
    notStarted,
    overdue: health.filter((value) => value === 'overdue').length,
    atRisk: health.filter((value) => value === 'at_risk').length,
    averageProgress:
      total === 0
        ? 0
        : Math.round(active.reduce((sum, goal) => sum + goal.progress, 0) / total),
  };
}

export interface ReviewStats {
  total: number;
  pendingSelf: number;
  pendingManager: number;
  completed: number;
  averageRating: number | null;
}

export function reviewStats(
  reviews: Array<{
    selfReview?: Pick<IReviewSubmission, 'rating' | 'submittedAt'> | null;
    managerReview?: Pick<IReviewSubmission, 'rating' | 'submittedAt'> | null;
  }>,
): ReviewStats {
  const stages = reviews.map((review) => reviewStage(review));
  const ratings = reviews
    .map((review) => reviewRating(review))
    .filter((rating): rating is number => typeof rating === 'number');
  const average =
    ratings.length === 0
      ? null
      : Math.round((ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length) * 10) / 10;
  return {
    total: reviews.length,
    pendingSelf: stages.filter((stage) => stage === 'pending_self').length,
    pendingManager: stages.filter((stage) => stage === 'pending_manager').length,
    completed: stages.filter((stage) => stage === 'completed').length,
    averageRating: average,
  };
}
