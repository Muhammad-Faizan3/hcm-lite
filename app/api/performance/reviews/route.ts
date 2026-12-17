import type { FilterQuery, Types } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import {
  PerformanceReview,
  ReviewCycle,
  User,
  type IPerformanceReview,
} from '@/lib/models';
import { reviewRating, reviewStage, reviewStats } from '@/lib/performance';
import {
  performanceScope,
  scopedEmployeeIds,
} from '@/lib/performanceAccess';

const POPULATE = [
  { path: 'employee', select: 'name empId department designation manager' },
  { path: 'cycle', select: 'name type status startDate endDate selfReviewDue managerReviewDue' },
  { path: 'reviewer', select: 'name empId designation' },
];

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IPerformanceReview> = {};
  if (scope.manage) {
    // HR/admin see the whole organisation.
  } else if (scope.reviewer) {
    q.$or = [
      { employee: { $in: scopedEmployeeIds(scope, actor._id) } },
      { reviewer: actor._id },
    ];
  } else {
    q.employee = actor._id;
  }

  const employee = params.get('employee');
  if (employee && employee !== 'all') q.employee = employee;
  const cycle = params.get('cycle');
  if (cycle && cycle !== 'all') q.cycle = cycle;

  const reviews = await PerformanceReview.find(q).populate(POPULATE).sort({ createdAt: -1 });
  const status = params.get('status');
  const filtered =
    status && status !== 'all'
      ? reviews.filter((review) => reviewStage(review) === status)
      : reviews;

  const items = filtered.map((review) => ({
    ...review.toObject(),
    stage: reviewStage(review),
    rating: reviewRating(review),
  }));

  return json({ items, summary: reviewStats(filtered) });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  const scope = await performanceScope(actor);
  if (!scope.manage && !scope.reviewer) throw httpError(403, 'You cannot launch reviews');

  const body = await readJson<Record<string, unknown>>(req);
  const cycleId = String(body.cycle ?? '').trim();
  if (!cycleId) throw httpError(400, 'Review cycle is required');

  const cycle = await ReviewCycle.findById(cycleId).select('name status');
  if (!cycle) throw httpError(404, 'Review cycle not found');
  if (cycle.status !== 'active') {
    throw httpError(400, 'Reviews can only be launched for an active cycle');
  }

  const requested = String(body.employee ?? '').trim();
  let employees;
  if (requested) {
    if (!scope.manage && requested !== String(actor._id) && !scope.reports.includes(requested)) {
      throw httpError(403, 'You can only launch reviews for your direct reports');
    }
    const employee = await User.findOne({ _id: requested, active: true }).select('name manager');
    if (!employee) throw httpError(404, 'Employee not found');
    employees = [employee];
  } else if (scope.manage) {
    employees = await User.find({ active: true }).select('name manager').sort({ name: 1 });
  } else {
    employees = await User.find({ _id: { $in: scope.reports }, active: true })
      .select('name manager')
      .sort({ name: 1 });
  }

  if (employees.length === 0) {
    throw httpError(400, 'There are no employees in scope for this review cycle');
  }

  const existing = await PerformanceReview.find({
    cycle: cycle._id,
    employee: { $in: employees.map((employee) => employee._id) },
  })
    .select('employee')
    .lean();
  const taken = new Set(existing.map((review) => String(review.employee)));

  if (requested && taken.has(requested)) {
    throw httpError(400, 'A review already exists for this employee in this cycle');
  }

  const pending = employees.filter((employee) => !taken.has(String(employee._id)));
  if (pending.length === 0) {
    return json({ created: 0, skipped: employees.length }, 200);
  }

  const created = await PerformanceReview.insertMany(
    pending.map((employee) => ({
      employee: employee._id,
      cycle: cycle._id,
      reviewer: employee.manager || (scope.manage ? undefined : actor._id),
    })),
  );

  await Promise.all(
    created.map((review) =>
      notify(
        review.employee as Types.ObjectId,
        `${cycle.name}: your self review is ready to complete.`,
        '/performance/reviews',
      ),
    ),
  );
  await logAudit(
    actor,
    'launch',
    'performance_review',
    `${created.length} review(s) for ${cycle.name}`,
  );

  return json({ created: created.length, skipped: employees.length - created.length }, 201);
});
