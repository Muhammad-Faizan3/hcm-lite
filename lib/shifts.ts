import { httpError } from './helpers';
import { WEEKDAYS, type IShift } from './models';
import { isYmd, parseYmd, ymd } from './utils';

const text = (value: unknown, max = 120): string => String(value ?? '').trim().slice(0, max);
const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

export const isTime = (value: unknown): value is string =>
  typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

const time = (value: unknown, label: string): string => {
  const raw = text(value, 5);
  if (!isTime(raw)) throw httpError(400, `${label} must use HH:MM (24-hour)`);
  return raw;
};

const date = (value: unknown, label: string): string => {
  const raw = text(value, 10);
  if (!isYmd(raw)) throw httpError(400, `${label} must be a valid date`);
  return raw;
};

const integer = (value: unknown, label: string, min: number, max: number, fallback: number): number => {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw httpError(400, `${label} must be between ${min} and ${max}`);
  }
  return parsed;
};

export function normalizeShift(body: Record<string, unknown>, partial = false): Partial<IShift> {
  const out: Partial<IShift> = {};
  if (!partial || has(body, 'name')) {
    const name = text(body.name, 80);
    if (!name) throw httpError(400, 'Shift name is required');
    out.name = name;
  }
  if (!partial || has(body, 'code')) {
    const code = text(body.code, 30).toUpperCase().replace(/\s+/g, '-');
    if (!code) throw httpError(400, 'Shift code is required');
    out.code = code;
  }
  if (!partial || has(body, 'start')) out.start = time(body.start, 'Start time');
  if (!partial || has(body, 'end')) out.end = time(body.end, 'End time');
  if (!partial || has(body, 'graceMinutes')) {
    out.graceMinutes = integer(body.graceMinutes, 'Grace minutes', 0, 240, 15);
  }
  if (!partial || has(body, 'weeklyOff')) {
    out.weeklyOff = integer(body.weeklyOff, 'Weekly off day', 0, 6, 0);
  }
  if (!partial || has(body, 'description')) out.description = text(body.description, 2000) || undefined;
  if (!partial || has(body, 'active')) out.active = body.active !== false;
  return out;
}

export interface NormalizedAssignment {
  employee: string;
  shift: string;
  effectiveFrom: string;
  effectiveTo?: string;
  notes?: string;
}

export function normalizeAssignment(body: Record<string, unknown>, partial?: false): NormalizedAssignment;
export function normalizeAssignment(body: Record<string, unknown>, partial: true): Partial<NormalizedAssignment>;
export function normalizeAssignment(body: Record<string, unknown>, partial = false): Partial<NormalizedAssignment> {
  const out: Partial<NormalizedAssignment> = {};
  if (!partial || has(body, 'employee')) {
    const employee = text(body.employee, 120);
    if (!employee) throw httpError(400, 'Employee is required');
    out.employee = employee;
  }
  if (!partial || has(body, 'shift')) {
    const shift = text(body.shift, 120);
    if (!shift) throw httpError(400, 'Shift is required');
    out.shift = shift;
  }
  if (!partial || has(body, 'effectiveFrom')) {
    out.effectiveFrom = date(body.effectiveFrom, 'Effective from');
  }
  if (!partial || has(body, 'effectiveTo')) {
    const value = body.effectiveTo;
    out.effectiveTo = value === null || value === undefined || value === ''
      ? undefined
      : date(value, 'Effective to');
  }
  if (out.effectiveFrom && out.effectiveTo && out.effectiveTo < out.effectiveFrom) {
    throw httpError(400, 'Effective to must not be before effective from');
  }
  if (!partial || has(body, 'notes')) out.notes = text(body.notes, 2000) || undefined;
  return out;
}

export type AssignmentRange = {
  _id?: unknown;
  effectiveFrom: string;
  effectiveTo?: string | null;
};

/** Rejects overlapping assignments for the same employee (ISO dates sort lexically). */
export function assertNoShiftOverlap<T extends AssignmentRange>(
  existing: T[],
  candidate: AssignmentRange,
): void {
  const from = candidate.effectiveFrom;
  const until = candidate.effectiveTo || '9999-12-31';
  const conflict = existing.find((item) => {
    if (candidate._id && String(item._id) === String(candidate._id)) return false;
    return item.effectiveFrom <= until && (item.effectiveTo || '9999-12-31') >= from;
  });
  if (conflict) throw httpError(400, 'This employee already has a shift covering that period');
}

export function resolveShiftForDate<T extends AssignmentRange>(assignments: T[], day: string): T | null {
  return (
    assignments
      .filter((item) => item.effectiveFrom <= day && (item.effectiveTo || '9999-12-31') >= day)
      .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : a.effectiveFrom > b.effectiveFrom ? -1 : 0))[0] || null
  );
}

export function dateRange(from: string, to: string): string[] {
  const start = parseYmd(from);
  const end = parseYmd(to);
  if (end < start) throw httpError(400, 'End date must not be before start date');
  if (Math.round((end.getTime() - start.getTime()) / 86_400_000) > 30) {
    throw httpError(400, 'Date range cannot exceed 31 days');
  }
  const days: string[] = [];
  for (const cursor = start; cursor <= end; cursor.setDate(cursor.getDate() + 1)) days.push(ymd(cursor));
  return days;
}

/** Monday-to-Sunday week containing the given date. */
export function weekRange(anchor: string): { from: string; to: string; days: string[] } {
  const start = parseYmd(anchor);
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const days = dateRange(ymd(start), ymd(end));
  return { from: ymd(start), to: ymd(end), days };
}

export interface RosterCell {
  date: string;
  shiftId: string;
  code: string;
  name: string;
  start: string;
  end: string;
  off: boolean;
}

export interface RosterRow {
  employee: { _id: string; name: string; empId?: string; department?: string };
  cells: Array<RosterCell | null>;
}

export function buildRoster<T extends AssignmentRange>(
  employees: Array<{ _id: unknown; name: string; empId?: string; department?: string }>,
  assignments: Array<T & { employee: { _id?: unknown } | unknown; shift: { _id?: unknown; name: string; code: string; start: string; end: string; weeklyOff: number } | unknown }>,
  shifts: Array<{ _id: unknown; name: string; code: string; start: string; end: string; weeklyOff: number }>,
  days: string[],
): RosterRow[] {
  const shiftMap = new Map(shifts.map((shift) => [String(shift._id), shift]));
  return employees.map((employee) => {
    const mine = assignments.filter(
      (item) => String((item.employee as { _id?: unknown })?._id ?? item.employee) === String(employee._id),
    );
    return {
      employee: {
        _id: String(employee._id),
        name: employee.name,
        empId: employee.empId,
        department: employee.department,
      },
      cells: days.map((day) => {
        const assignment = resolveShiftForDate(mine, day);
        if (!assignment) return null;
        const shift = shiftMap.get(String((assignment.shift as { _id?: unknown })?._id ?? assignment.shift));
        if (!shift) return null;
        return {
          date: day,
          shiftId: String(shift._id),
          code: shift.code,
          name: shift.name,
          start: shift.start,
          end: shift.end,
          off: parseYmd(day).getDay() === shift.weeklyOff,
        };
      }),
    };
  });
}

export function shiftStats(
  shifts: Array<{ active: boolean }>,
  assignments: Array<{ effectiveTo?: string | null }>,
): { shifts: number; activeShifts: number; assignments: number; activeAssignments: number } {
  return {
    shifts: shifts.length,
    activeShifts: shifts.filter((shift) => shift.active).length,
    assignments: assignments.length,
    activeAssignments: assignments.filter((assignment) => !assignment.effectiveTo).length,
  };
}

export const weekdayLabel = (day: number): string => WEEKDAYS[day] || 'Sunday';
