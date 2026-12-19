import { describe, expect, it } from 'vitest';
import {
  assertNoShiftOverlap,
  buildRoster,
  dateRange,
  isTime,
  normalizeAssignment,
  normalizeShift,
  resolveShiftForDate,
  shiftStats,
  weekRange,
} from '@/lib/shifts';

const badRequest = expect.objectContaining({ status: 400 });

describe('shift validation', () => {
  it('validates 24-hour times', () => {
    expect(isTime('09:00')).toBe(true);
    expect(isTime('23:59')).toBe(true);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('9:00')).toBe(false);
    expect(isTime('09:60')).toBe(false);
  });

  it('normalizes shift fields with defaults', () => {
    const shift = normalizeShift({
      name: '  General Shift ', code: ' gen shift ', start: '09:00', end: '17:00',
    });
    expect(shift).toMatchObject({
      name: 'General Shift', code: 'GEN-SHIFT', start: '09:00', end: '17:00',
      graceMinutes: 15, weeklyOff: 0, active: true,
    });
  });

  it('rejects invalid times, bounds and missing fields', () => {
    expect(() => normalizeShift({})).toThrow(badRequest);
    expect(() => normalizeShift({ name: 'X', code: 'X', start: '9:00', end: '17:00' })).toThrow(badRequest);
    expect(() => normalizeShift({ name: 'X', code: 'X', start: '09:00', end: '17:00', graceMinutes: 500 })).toThrow(badRequest);
    expect(() => normalizeShift({ name: 'X', code: 'X', start: '09:00', end: '17:00', weeklyOff: 7 })).toThrow(badRequest);
  });

  it('supports partial updates', () => {
    expect(normalizeShift({ active: false }, true)).toEqual({ active: false });
    expect(normalizeShift({}, true)).toEqual({});
  });
});

describe('shift assignment validation', () => {
  it('requires employee, shift and effective date', () => {
    expect(() => normalizeAssignment({})).toThrow(badRequest);
    const assignment = normalizeAssignment({
      employee: '64a1b2c3d4e5f6a7b8c9d0e1',
      shift: '64a1b2c3d4e5f6a7b8c9d0e2',
      effectiveFrom: '2026-01-01',
      effectiveTo: '',
      notes: '  night roster  ',
    });
    expect(assignment).toMatchObject({
      employee: '64a1b2c3d4e5f6a7b8c9d0e1',
      shift: '64a1b2c3d4e5f6a7b8c9d0e2',
      effectiveFrom: '2026-01-01',
      effectiveTo: undefined,
      notes: 'night roster',
    });
  });

  it('treats a missing end date as ongoing', () => {
    const assignment = normalizeAssignment({
      employee: 'e', shift: 's', effectiveFrom: '2026-01-01',
    });
    expect(assignment.effectiveTo).toBeUndefined();
    expect(assignment.effectiveFrom).toBe('2026-01-01');
  });

  it('rejects an end date before the start date', () => {
    expect(() => normalizeAssignment({
      employee: 'e', shift: 's', effectiveFrom: '2026-02-01', effectiveTo: '2026-01-01',
    })).toThrow(badRequest);
    expect(() => normalizeAssignment({
      employee: 'e', shift: 's', effectiveFrom: 'nope',
    })).toThrow(badRequest);
  });

  it('rejects overlapping periods for the same employee', () => {
    const existing = [
      { _id: 'a', effectiveFrom: '2026-01-01', effectiveTo: '2026-01-31' },
      { _id: 'b', effectiveFrom: '2026-03-01' },
    ];
    expect(() => assertNoShiftOverlap(existing, { effectiveFrom: '2026-02-01', effectiveTo: '2026-02-28' })).not.toThrow();
    expect(() => assertNoShiftOverlap(existing, { effectiveFrom: '2026-01-20' })).toThrow(badRequest);
    expect(() => assertNoShiftOverlap(existing, { effectiveFrom: '2026-02-20', effectiveTo: '2026-03-10' })).toThrow(badRequest);
    expect(() => assertNoShiftOverlap(existing, { _id: 'a', effectiveFrom: '2026-01-10', effectiveTo: '2026-01-31' })).not.toThrow();
  });
});

describe('roster helpers', () => {
  const shift = { _id: 's1', name: 'General', code: 'GEN', start: '09:00', end: '17:00', weeklyOff: 0 };
  const assignments = [
    { employee: { _id: 'e1' }, shift, effectiveFrom: '2026-01-01' },
    { employee: { _id: 'e1' }, shift, effectiveFrom: '2026-01-05', effectiveTo: '2026-01-10' },
  ];

  it('resolves the most recent applicable assignment', () => {
    expect(resolveShiftForDate(assignments, '2026-01-03')?.effectiveFrom).toBe('2026-01-01');
    expect(resolveShiftForDate(assignments, '2026-01-07')?.effectiveFrom).toBe('2026-01-05');
    expect(resolveShiftForDate(assignments, '2026-01-11')?.effectiveFrom).toBe('2026-01-01');
  });

  it('builds an inclusive date range with a 31-day cap', () => {
    expect(dateRange('2026-01-10', '2026-01-12')).toEqual(['2026-01-10', '2026-01-11', '2026-01-12']);
    expect(() => dateRange('2026-01-12', '2026-01-10')).toThrow(badRequest);
    expect(() => dateRange('2026-01-01', '2026-03-01')).toThrow(badRequest);
  });

  it('returns a Monday-to-Sunday week', () => {
    const week = weekRange('2026-01-15');
    expect(week.from).toBe('2026-01-12');
    expect(week.to).toBe('2026-01-18');
    expect(week.days).toHaveLength(7);
  });

  it('builds roster rows with weekly-off flags', () => {
    const rows = buildRoster(
      [{ _id: 'e1', name: 'Sara', department: 'Engineering' }, { _id: 'e2', name: 'Hamza' }],
      assignments,
      [shift],
      ['2026-01-11', '2026-01-12'],
    );
    expect(rows[0].employee.name).toBe('Sara');
    expect(rows[0].cells[0]).toMatchObject({ code: 'GEN', off: true });
    expect(rows[0].cells[1]).toMatchObject({ code: 'GEN', off: false });
    expect(rows[1].cells).toEqual([null, null]);
  });

  it('counts shifts and active assignments', () => {
    expect(shiftStats(
      [{ active: true }, { active: false }],
      [{ effectiveTo: undefined }, { effectiveTo: '2026-01-01' }],
    )).toEqual({ shifts: 2, activeShifts: 1, assignments: 2, activeAssignments: 1 });
  });
});
