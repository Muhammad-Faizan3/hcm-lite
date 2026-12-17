import { describe, expect, it } from 'vitest';
import {
  assertEnrollmentStatusTransition,
  assertProgramStatusTransition,
  assertTrainingWindow,
  canEnrollInProgram,
  normalizeEnrollmentUpdate,
  normalizeTrainingProgram,
  trainingEnrollmentStats,
  trainingProgramStats,
} from '@/lib/training';

const badRequest = expect.objectContaining({ status: 400 });

describe('training program validation', () => {
  it('requires a title and trims fields', () => {
    expect(() => normalizeTrainingProgram({})).toThrow(badRequest);
    const program = normalizeTrainingProgram({
      title: '  Secure Coding  ',
      category: 'TECHNICAL',
      mode: 'ONLINE',
      trainer: '  Jane  ',
      startDate: '2026-01-10',
      endDate: '2026-01-12',
      capacity: '25',
      status: 'published',
    });
    expect(program.title).toBe('Secure Coding');
    expect(program.category).toBe('technical');
    expect(program.mode).toBe('online');
    expect(program.trainer).toBe('Jane');
    expect(program.capacity).toBe(25);
    expect(program.status).toBe('published');
  });

  it('rejects bad dates, capacity and status', () => {
    expect(() => normalizeTrainingProgram({ title: 'X', startDate: '10-01-2026' })).toThrow(badRequest);
    expect(() => normalizeTrainingProgram({ title: 'X', capacity: 0 })).toThrow(badRequest);
    expect(() => normalizeTrainingProgram({ title: 'X', status: 'live' })).toThrow(badRequest);
    expect(() => assertTrainingWindow('2026-02-01', '2026-01-01')).toThrow(badRequest);
    expect(() => assertTrainingWindow('2026-01-01', '2026-02-01')).not.toThrow();
  });

  it('enforces program status transitions', () => {
    expect(() => assertProgramStatusTransition('draft', 'published')).not.toThrow();
    expect(() => assertProgramStatusTransition('published', 'completed')).not.toThrow();
    expect(() => assertProgramStatusTransition('completed', 'published')).toThrow(badRequest);
    expect(() => assertProgramStatusTransition('cancelled', 'published')).toThrow(badRequest);
    expect(canEnrollInProgram('published')).toBe(true);
    expect(canEnrollInProgram('draft')).toBe(false);
  });
});

describe('training enrollment validation', () => {
  it('validates enrollment updates and transitions', () => {
    expect(() => assertEnrollmentStatusTransition('nominated', 'completed')).not.toThrow();
    expect(() => assertEnrollmentStatusTransition('completed', 'enrolled')).toThrow(badRequest);
    expect(() => assertEnrollmentStatusTransition('dropped', 'completed')).toThrow(badRequest);

    const patch = normalizeEnrollmentUpdate({ status: 'completed', score: '90', feedback: ' Great ' });
    expect(patch.status).toBe('completed');
    expect(patch.score).toBe(90);
    expect(patch.feedback).toBe('Great');
    expect(() => normalizeEnrollmentUpdate({ score: 101 })).toThrow(badRequest);
  });

  it('summarizes programs and enrollments', () => {
    expect(
      trainingProgramStats([{ status: 'draft' }, { status: 'published' }, { status: 'published' }, { status: 'completed' }]),
    ).toEqual({ programs: 4, published: 2, completed: 1, draft: 1 });

    expect(
      trainingEnrollmentStats([
        { status: 'nominated' },
        { status: 'enrolled' },
        { status: 'completed' },
        { status: 'dropped' },
      ]),
    ).toEqual({ total: 4, nominated: 1, enrolled: 1, completed: 1, dropped: 1 });
  });
});
