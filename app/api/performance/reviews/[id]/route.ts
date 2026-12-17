import type { HydratedDocument } from 'mongoose';
import { json, readJson, route, type RouteContext } from '@/lib/api';
import { requireUser, type AuthUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import {
  PerformanceReview,
  type IPerformanceReview,
  type IReviewCycle,
  type UserLite,
} from '@/lib/models';
import {
  normalizeReviewEntry,
  reviewRating,
  reviewStage,
} from '@/lib/performance';
import {
  isManagedBy,
  performanceScope,
  refId,
  type PerformanceScope,
} from '@/lib/performanceAccess';

type IdContext = RouteContext<{ id: string }>;
type ReviewDoc = HydratedDocument<IPerformanceReview>;

const POPULATE = [
  { path: 'employee', select: 'name empId department designation manager' },
  { path: 'cycle', select: 'name type status startDate endDate selfReviewDue managerReviewDue' },
  { path: 'reviewer', select: 'name empId designation' },
];

const view = (review: ReviewDoc) => ({
  ...review.toObject(),
  stage: reviewStage(review),
  rating: reviewRating(review),
});

async function loadReview(id: string, actor: AuthUser, scope: PerformanceScope): Promise<ReviewDoc> {
  const review = await PerformanceReview.findById(id).populate(POPULATE);
  if (!review) throw httpError(404, 'Review not found');

  const employee = review.employee as UserLite;
  const allowed =
    scope.manage ||
    refId(review.employee) === String(actor._id) ||
    (scope.reviewer &&
      (refId(review.reviewer) === String(actor._id) || isManagedBy(employee.manager, actor._id)));
  if (!allowed) throw httpError(403, 'You cannot access this review');

  return review;
}

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const { id } = await ctx.params;
  const review = await loadReview(id, actor, scope);
  return json(view(review));
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const { id } = await ctx.params;
  const review = await loadReview(id, actor, scope);
  const body = await readJson<Record<string, unknown>>(req);

  const part = String(body.part ?? '').trim();
  if (part !== 'self' && part !== 'manager') {
    throw httpError(400, 'Review part must be self or manager');
  }

  const cycle = review.cycle as IReviewCycle;
  if (cycle.status === 'closed') throw httpError(400, 'This review cycle is closed');

  const employee = review.employee as UserLite;
  const employeeId = refId(review.employee);
  const entry = normalizeReviewEntry(
    body.entry,
    part === 'self' ? 'Self review' : 'Manager review',
  );

  if (part === 'self') {
    if (employeeId !== String(actor._id)) {
      throw httpError(403, 'Only the employee can submit their self review');
    }
    if (review.managerReview?.submittedAt) {
      throw httpError(400, 'The manager review is already submitted');
    }
    review.selfReview = {
      ...entry,
      submittedAt: review.selfReview?.submittedAt || new Date(),
      submittedBy: actor.name,
    };
    if (review.reviewer) {
      await notify(
        refId(review.reviewer),
        `${actor.name} submitted a self review for ${cycle.name}.`,
        '/performance/reviews',
      );
    }
  } else {
    const reviewer =
      refId(review.reviewer) === String(actor._id) || isManagedBy(employee.manager, actor._id);
    if (!scope.manage && !(scope.reviewer && reviewer)) {
      throw httpError(403, 'You cannot submit this manager review');
    }
    if (!review.selfReview?.submittedAt && !scope.manage) {
      throw httpError(400, 'The employee must complete the self review first');
    }
    review.managerReview = {
      ...entry,
      submittedAt: review.managerReview?.submittedAt || new Date(),
      submittedBy: actor.name,
    };
    await notify(
      employee._id,
      `${cycle.name}: your manager review has been submitted.`,
      '/performance/reviews',
    );
  }

  await review.save();
  await logAudit(
    actor,
    part === 'self' ? 'submit_self_review' : 'submit_manager_review',
    'performance_review',
    `${employee.name} · ${cycle.name}`,
  );

  const populated = await PerformanceReview.findById(review._id).populate(POPULATE);
  return json(view(populated as ReviewDoc));
});
