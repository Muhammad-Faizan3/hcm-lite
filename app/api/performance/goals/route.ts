import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import {
  PerformanceGoal,
  ReviewCycle,
  User,
  type IPerformanceGoal,
} from '@/lib/models';
import { goalHealth, goalStats, normalizeGoal, resolveGoalState } from '@/lib/performance';
import { performanceScope, scopedEmployeeIds } from '@/lib/performanceAccess';
import { escapeRegex, ymd } from '@/lib/utils';

const POPULATE = [
  { path: 'employee', select: 'name empId department designation manager' },
  { path: 'cycle', select: 'name type status startDate endDate' },
  { path: 'createdBy', select: 'name' },
];

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IPerformanceGoal> = {};
  if (!scope.manage) q.employee = { $in: scopedEmployeeIds(scope, actor._id) };

  const employee = params.get('employee');
  if (employee && employee !== 'all') q.employee = employee;
  const cycle = params.get('cycle');
  if (cycle && cycle !== 'all') q.cycle = cycle;
  const status = params.get('status');
  if (status && status !== 'all') q.status = status;
  const search = params.get('q');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    q.$or = ['title', 'target', 'description'].map((field) => ({ [field]: pattern }));
  }

  const goals = await PerformanceGoal.find(q).populate(POPULATE).sort({ createdAt: -1, title: 1 });
  const today = ymd();
  const items = goals.map((goal) => ({
    ...goal.toObject(),
    health: goalHealth(goal, today),
  }));

  return json({ items, summary: goalStats(goals, today) });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  const body = await readJson<Record<string, unknown>>(req);

  const requested = String(body.employee ?? '').trim();
  const employeeId = requested || String(actor._id);
  if (employeeId !== String(actor._id)) {
    if (!scope.manage && !(scope.reviewer && scope.reports.includes(employeeId))) {
      throw httpError(403, 'You can only create goals for yourself or your direct reports');
    }
  }

  const employee = await User.findOne({ _id: employeeId, active: true }).select('name manager');
  if (!employee) throw httpError(404, 'Employee not found');

  const payload = normalizeGoal(body);
  const state = resolveGoalState(payload.status, payload.progress ?? 0);
  payload.status = state.status;
  payload.progress = state.progress;
  if (payload.cycle) {
    const cycle = await ReviewCycle.findById(payload.cycle).select('name status');
    if (!cycle) throw httpError(404, 'Review cycle not found');
    if (cycle.status === 'closed') throw httpError(400, 'This review cycle is closed');
    if (cycle.status === 'draft' && !scope.manage) {
      throw httpError(400, 'Goals can only be added to an active cycle');
    }
  }

  const goal = await PerformanceGoal.create({
    ...payload,
    employee: employee._id,
    createdBy: actor._id,
    completedAt: payload.status === 'completed' ? new Date() : undefined,
  });

  await logAudit(actor, 'create', 'performance_goal', `${goal.title} for ${employee.name}`);
  if (employeeId !== String(actor._id)) {
    await notify(employee._id, `A new performance goal was assigned to you: ${goal.title}`, '/performance');
  }

  const populated = await PerformanceGoal.findById(goal._id).populate(POPULATE);
  return json(
    {
      ...populated!.toObject(),
      health: goalHealth(populated!, ymd()),
    },
    201,
  );
});
