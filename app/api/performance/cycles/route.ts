import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManagePerformance, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import {
  PerformanceGoal,
  PerformanceReview,
  ReviewCycle,
  type IReviewCycle,
} from '@/lib/models';
import {
  assertCycleWindow,
  goalStats,
  normalizeCycle,
  reviewStats,
} from '@/lib/performance';
import { ymd } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const manage = canManagePerformance(actor.role);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IReviewCycle> = {};
  if (!manage) q.status = { $in: ['active', 'closed'] };
  const status = params.get('status');
  if (status && status !== 'all' && (manage || status !== 'draft')) q.status = status;
  const type = params.get('type');
  if (type && type !== 'all') q.type = type;

  const cycles = await ReviewCycle.find(q)
    .populate('createdBy', 'name')
    .sort({ startDate: -1, createdAt: -1 });

  const ids = cycles.map((cycle) => cycle._id);
  const [goals, reviews] = await Promise.all([
    PerformanceGoal.find({ cycle: { $in: ids } })
      .select('cycle status progress dueDate')
      .lean(),
    PerformanceReview.find({ cycle: { $in: ids } })
      .select('cycle selfReview managerReview')
      .lean(),
  ]);

  const today = ymd();
  const goalsByCycle = new Map<string, typeof goals>();
  for (const goal of goals) {
    const key = String(goal.cycle);
    const list = goalsByCycle.get(key) || [];
    list.push(goal);
    goalsByCycle.set(key, list);
  }
  const reviewsByCycle = new Map<string, typeof reviews>();
  for (const review of reviews) {
    const key = String(review.cycle);
    const list = reviewsByCycle.get(key) || [];
    list.push(review);
    reviewsByCycle.set(key, list);
  }

  const items = cycles.map((cycle) => {
    const key = String(cycle._id);
    const cycleGoals = goalsByCycle.get(key) || [];
    const cycleReviews = reviewsByCycle.get(key) || [];
    const goalsSummary = goalStats(cycleGoals, today);
    const reviewsSummary = reviewStats(cycleReviews);
    return {
      ...cycle.toObject(),
      goalCount: goalsSummary.total,
      goalProgress: goalsSummary.averageProgress,
      reviewTotal: reviewsSummary.total,
      reviewCompleted: reviewsSummary.completed,
      pendingSelf: reviewsSummary.pendingSelf,
      pendingManager: reviewsSummary.pendingManager,
      averageRating: reviewsSummary.averageRating,
    };
  });

  const overall = reviewStats(reviews);
  return json({
    items,
    summary: {
      cycles: cycles.length,
      draft: cycles.filter((cycle) => cycle.status === 'draft').length,
      active: cycles.filter((cycle) => cycle.status === 'active').length,
      closed: cycles.filter((cycle) => cycle.status === 'closed').length,
      pendingReviews: overall.pendingSelf + overall.pendingManager,
      completedReviews: overall.completed,
      averageRating: overall.averageRating,
    },
  });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManagePerformance(actor.role)) throw httpError(403, 'You cannot manage review cycles');

  const body = await readJson<Record<string, unknown>>(req);
  const payload = normalizeCycle(body);
  if (payload.status === 'closed') {
    throw httpError(400, 'Create the cycle as draft or active');
  }
  assertCycleWindow(
    payload.startDate!,
    payload.endDate!,
    payload.selfReviewDue,
    payload.managerReviewDue,
  );

  const cycle = await ReviewCycle.create({
    ...payload,
    createdBy: actor._id,
    launchedAt: payload.status === 'active' ? new Date() : undefined,
  });

  await logAudit(actor, 'create', 'review_cycle', cycle.name);
  const populated = await ReviewCycle.findById(cycle._id).populate('createdBy', 'name');
  return json(populated!.toObject(), 201);
});
