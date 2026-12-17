import type { HydratedDocument } from 'mongoose';
import { json, readJson, route, type RouteContext } from '@/lib/api';
import { requireUser, type AuthUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import {
  PerformanceGoal,
  type IPerformanceGoal,
  type IReviewCycle,
  type UserLite,
} from '@/lib/models';
import { goalHealth, normalizeGoal, resolveGoalState } from '@/lib/performance';
import {
  isManagedBy,
  performanceScope,
  refId,
  type PerformanceScope,
} from '@/lib/performanceAccess';
import { ymd } from '@/lib/utils';

type IdContext = RouteContext<{ id: string }>;
type GoalDoc = HydratedDocument<IPerformanceGoal>;

const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

const POPULATE = [
  { path: 'employee', select: 'name empId department designation manager' },
  { path: 'cycle', select: 'name type status startDate endDate' },
  { path: 'createdBy', select: 'name' },
];

async function loadGoal(id: string, actor: AuthUser, scope: PerformanceScope): Promise<GoalDoc> {
  const goal = await PerformanceGoal.findById(id).populate(POPULATE);
  if (!goal) throw httpError(404, 'Goal not found');
  const employee = goal.employee as UserLite;
  const allowed =
    scope.manage ||
    refId(goal.employee) === String(actor._id) ||
    (scope.reviewer && isManagedBy(employee.manager, actor._id));
  if (!allowed) throw httpError(403, 'You cannot access this goal');
  return goal;
}

const cycleStatusOf = (goal: GoalDoc): IReviewCycle['status'] | undefined => {
  const cycle = goal.cycle;
  if (cycle && typeof cycle === 'object' && 'status' in cycle) {
    return (cycle as IReviewCycle).status;
  }
  return undefined;
};

const view = (goal: GoalDoc) => ({
  ...goal.toObject(),
  health: goalHealth(goal, ymd()),
});

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const { id } = await ctx.params;
  const goal = await loadGoal(id, actor, scope);
  return json(view(goal));
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const { id } = await ctx.params;
  const goal = await loadGoal(id, actor, scope);
  const body = await readJson<Record<string, unknown>>(req);

  if (cycleStatusOf(goal) === 'closed' && !scope.manage) {
    throw httpError(400, 'This review cycle is closed');
  }

  const patch = normalizeGoal(body, true);
  // A progress-only edit must re-derive the status, otherwise lowering a
  // completed goal back below 100% would leave it stuck as "completed".
  const requestedStatus = has(body, 'status') ? patch.status : undefined;
  const touched = has(body, 'status') || has(body, 'progress');
  const state = touched
    ? resolveGoalState(requestedStatus, patch.progress ?? goal.progress)
    : { status: goal.status, progress: goal.progress };
  patch.status = state.status;
  patch.progress = state.progress;

  if (state.status === 'completed') {
    if (!goal.completedAt) goal.completedAt = new Date();
  } else {
    goal.completedAt = undefined;
  }

  Object.assign(goal, patch);
  await goal.save();

  await logAudit(actor, 'update', 'performance_goal', `${goal.title} (${state.progress}%)`);
  const employee = goal.employee as UserLite;
  if (refId(goal.employee) !== String(actor._id)) {
    await notify(employee._id, `Your goal "${goal.title}" was updated to ${state.progress}%.`, '/performance');
  }

  const populated = await PerformanceGoal.findById(goal._id).populate(POPULATE);
  return json(view(populated as GoalDoc));
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const { id } = await ctx.params;
  const goal = await loadGoal(id, actor, scope);

  if (cycleStatusOf(goal) === 'closed' && !scope.manage) {
    throw httpError(400, 'This review cycle is closed');
  }

  await goal.deleteOne();
  await logAudit(actor, 'delete', 'performance_goal', goal.title);
  return json({ ok: true });
});
