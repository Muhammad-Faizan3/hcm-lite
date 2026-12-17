import { describe, expect, it } from 'vitest';
import {
  assertCycleTransition,
  assertCycleWindow,
  goalHealth,
  goalStats,
  normalizeCycle,
  normalizeGoal,
  normalizeReviewEntry,
  resolveGoalState,
  reviewRating,
  reviewStage,
  reviewStats,
  type GoalStats,
} from '@/lib/performance';

const badRequest = expect.objectContaining({ status: 400 });

describe('goal validation', () => {
  it('requires a title and trims text fields', () => {
    expect(() => normalizeGoal({})).toThrow(badRequest);
    const goal = normalizeGoal({
      title: '  Ship the performance module  ',
      description: '  Deliver goals and reviews  ',
      category: 'KPI',
      priority: 'HIGH',
      weight: '25',
      progress: '40',
      dueDate: '2026-12-31',
    });
    expect(goal.title).toBe('Ship the performance module');
    expect(goal.description).toBe('Deliver goals and reviews');
    expect(goal.category).toBe('kpi');
    expect(goal.priority).toBe('high');
    expect(goal.weight).toBe(25);
    expect(goal.progress).toBe(40);
    expect(goal.dueDate).toBe('2026-12-31');
  });

  it('rejects out-of-range weight, progress and dates', () => {
    expect(() => normalizeGoal({ title: 'Goal', weight: 101 })).toThrow(badRequest);
    expect(() => normalizeGoal({ title: 'Goal', progress: -1 })).toThrow(badRequest);
    expect(() => normalizeGoal({ title: 'Goal', dueDate: '31-12-2026' })).toThrow(badRequest);
  });

  it('marks completed goals as 100%', () => {
    const goal = normalizeGoal({ title: 'Goal', status: 'completed', progress: 20 });
    expect(goal.status).toBe('completed');
    expect(goal.progress).toBe(100);
  });

  it('derives status from progress and keeps cancellation explicit', () => {
    expect(resolveGoalState(undefined, 0)).toEqual({ status: 'not_started', progress: 0 });
    expect(resolveGoalState(undefined, 45)).toEqual({ status: 'in_progress', progress: 45 });
    expect(resolveGoalState(undefined, 100)).toEqual({ status: 'completed', progress: 100 });
    expect(resolveGoalState('completed', 20)).toEqual({ status: 'completed', progress: 100 });
    expect(resolveGoalState('cancelled', 30)).toEqual({ status: 'cancelled', progress: 30 });
  });
});

describe('review cycle validation', () => {
  it('requires a name and both cycle dates', () => {
    expect(() => normalizeCycle({})).toThrow(badRequest);
    expect(() => normalizeCycle({ name: 'Annual' })).toThrow(badRequest);
  });

  it('accepts a valid cycle window', () => {
    const cycle = normalizeCycle({
      name: ' 2026 Annual Review ',
      type: 'ANNUAL',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      selfReviewDue: '2026-11-30',
      managerReviewDue: '2026-12-15',
    });
    expect(cycle.name).toBe('2026 Annual Review');
    expect(cycle.type).toBe('annual');
    expect(cycle.status).toBe('draft');
  });

  it('rejects inverted or out-of-window review dates', () => {
    expect(() => assertCycleWindow('2026-12-31', '2026-01-01')).toThrow(badRequest);
    expect(() => assertCycleWindow('2026-01-01', '2026-12-31', '2026-12-31', undefined)).not.toThrow();
    expect(() => assertCycleWindow('2026-01-01', '2026-12-31', '2027-01-05', undefined)).toThrow(
      badRequest,
    );
    expect(() => assertCycleWindow('2026-01-01', '2026-12-31', '2026-12-15', '2026-11-30')).toThrow(
      badRequest,
    );
    expect(() =>
      assertCycleWindow('2026-01-01', '2026-12-31', '2026-11-30', '2026-12-15'),
    ).not.toThrow();
  });

  it('enforces draft -> active -> closed', () => {
    expect(() => assertCycleTransition('draft', 'active')).not.toThrow();
    expect(() => assertCycleTransition('active', 'closed')).not.toThrow();
    expect(() => assertCycleTransition('active', 'active')).not.toThrow();
    expect(() => assertCycleTransition('closed', 'active')).toThrow(badRequest);
    expect(() => assertCycleTransition('draft', 'closed')).toThrow(badRequest);
    expect(() => assertCycleTransition('active', 'draft')).toThrow(badRequest);
  });
});

describe('review helpers', () => {
  it('derives the review stage from submitted entries', () => {
    expect(reviewStage({})).toBe('pending_self');
    expect(reviewStage({ selfReview: { submittedAt: new Date() } })).toBe('pending_manager');
    expect(
      reviewStage({
        selfReview: { submittedAt: new Date() },
        managerReview: { submittedAt: new Date() },
      }),
    ).toBe('completed');
  });

  it('prefers the manager rating for the overall score', () => {
    expect(reviewRating({ selfReview: { rating: 5 } })).toBe(5);
    expect(reviewRating({ selfReview: { rating: 5 }, managerReview: { rating: 3 } })).toBe(3);
    expect(reviewRating({})).toBeUndefined();
  });

  it('requires a 1-5 rating and trims review text', () => {
    expect(() => normalizeReviewEntry({}, 'Self review')).toThrow(badRequest);
    expect(() => normalizeReviewEntry({ rating: 0 }, 'Self review')).toThrow(badRequest);
    expect(() => normalizeReviewEntry({ rating: 6 }, 'Self review')).toThrow(badRequest);
    const entry = normalizeReviewEntry(
      { rating: 4, strengths: '  Strong delivery  ', improvements: '  Delegate more  ' },
      'Self review',
    );
    expect(entry.rating).toBe(4);
    expect(entry.strengths).toBe('Strong delivery');
    expect(entry.improvements).toBe('Delegate more');
  });
});

describe('performance summaries', () => {
  it('computes goal health and aggregate progress', () => {
    const goals = [
      { status: 'completed' as const, progress: 100, dueDate: '2026-12-01' },
      { status: 'in_progress' as const, progress: 50, dueDate: '2026-12-01' },
      { status: 'in_progress' as const, progress: 30, dueDate: '2026-12-15' },
      { status: 'not_started' as const, progress: 0, dueDate: '2026-12-31' },
      { status: 'cancelled' as const, progress: 10 },
    ];
    expect(goalHealth(goals[0], '2026-12-13')).toBe('done');
    expect(goalHealth(goals[1], '2026-12-13')).toBe('overdue');
    expect(goalHealth(goals[2], '2026-12-13')).toBe('at_risk');
    expect(goalHealth(goals[3], '2026-12-13')).toBe('on_track');
    expect(goalHealth(goals[4], '2026-12-13')).toBe('cancelled');

    const summary: GoalStats = goalStats(goals, '2026-12-13');
    expect(summary).toEqual({
      total: 4,
      completed: 1,
      inProgress: 2,
      notStarted: 1,
      overdue: 1,
      atRisk: 1,
      averageProgress: 45,
    });
  });

  it('summarises review stages and average ratings', () => {
    const reviews = [
      {},
      { selfReview: { rating: 3, submittedAt: new Date() } },
      {
        selfReview: { rating: 4, submittedAt: new Date() },
        managerReview: { rating: 5, submittedAt: new Date() },
      },
      {
        selfReview: { rating: 2, submittedAt: new Date() },
        managerReview: { rating: 4, submittedAt: new Date() },
      },
    ];
    expect(reviewStats(reviews)).toEqual({
      total: 4,
      pendingSelf: 1,
      pendingManager: 1,
      completed: 2,
      averageRating: 4,
    });
    expect(reviewStats([])).toEqual({
      total: 0,
      pendingSelf: 0,
      pendingManager: 0,
      completed: 0,
      averageRating: null,
    });
  });
});
