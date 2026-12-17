import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManagePerformance, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { PerformanceGoal, PerformanceReview, ReviewCycle } from '@/lib/models';
import {
  assertCycleTransition,
  assertCycleWindow,
  goalStats,
  normalizeCycle,
  reviewStats,
} from '@/lib/performance';
import { ymd } from '@/lib/utils';

type IdContext = RouteContext<{ id: string }>;

const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

async function statsFor(cycleId: string) {
  const [goals, reviews] = await Promise.all([
    PerformanceGoal.find({ cycle: cycleId }).select('status progress dueDate').lean(),
    PerformanceReview.find({ cycle: cycleId }).select('selfReview managerReview').lean(),
  ]);
  return { goals: goalStats(goals, ymd()), reviews: reviewStats(reviews) };
}

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const manage = canManagePerformance(actor.role);
  const { id } = await ctx.params;

  const cycle = await ReviewCycle.findById(id).populate('createdBy', 'name');
  if (!cycle) throw httpError(404, 'Review cycle not found');
  if (cycle.status === 'draft' && !manage) throw httpError(403, 'This review cycle is not published');

  const stats = await statsFor(String(cycle._id));
  return json({ ...cycle.toObject(), stats });
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManagePerformance(actor.role)) throw httpError(403, 'You cannot manage review cycles');
  const { id } = await ctx.params;

  const cycle = await ReviewCycle.findById(id);
  if (!cycle) throw httpError(404, 'Review cycle not found');
  if (cycle.status === 'closed') throw httpError(400, 'Closed cycles are read-only');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeCycle(body, true);

  if (patch.status && patch.status !== cycle.status) {
    assertCycleTransition(cycle.status, patch.status);
    if (patch.status === 'active' && !cycle.launchedAt) cycle.launchedAt = new Date();
    if (patch.status === 'closed') cycle.closedAt = new Date();
  }

  const startDate = patch.startDate ?? cycle.startDate;
  const endDate = patch.endDate ?? cycle.endDate;
  const selfReviewDue = has(body, 'selfReviewDue') ? patch.selfReviewDue : cycle.selfReviewDue;
  const managerReviewDue = has(body, 'managerReviewDue')
    ? patch.managerReviewDue
    : cycle.managerReviewDue;
  assertCycleWindow(startDate, endDate, selfReviewDue, managerReviewDue);

  Object.assign(cycle, patch);
  await cycle.save();
  await logAudit(actor, 'update', 'review_cycle', cycle.name);

  const populated = await ReviewCycle.findById(cycle._id).populate('createdBy', 'name');
  return json(populated!.toObject());
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManagePerformance(actor.role)) throw httpError(403, 'You cannot manage review cycles');
  const { id } = await ctx.params;

  const cycle = await ReviewCycle.findById(id);
  if (!cycle) throw httpError(404, 'Review cycle not found');
  if (cycle.status !== 'draft') throw httpError(400, 'Only draft cycles can be deleted');

  const [goals, reviews] = await Promise.all([
    PerformanceGoal.countDocuments({ cycle: cycle._id }),
    PerformanceReview.countDocuments({ cycle: cycle._id }),
  ]);
  if (goals || reviews) {
    throw httpError(400, 'Remove the linked goals and reviews before deleting this cycle');
  }

  await cycle.deleteOne();
  await logAudit(actor, 'delete', 'review_cycle', cycle.name);
  return json({ ok: true });
});
