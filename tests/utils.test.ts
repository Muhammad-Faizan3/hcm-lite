import { describe, expect, it } from 'vitest';
import { computeNet, weekdaysBetween, weekdaysInMonth } from '@/lib/utils';

describe('date helpers', () => {
  it('excludes weekends when counting weekdays', () => {
    expect(weekdaysBetween('2026-10-23', '2026-10-27')).toBe(3); // Fri, Mon, Tue
    expect(weekdaysBetween('2026-10-24', '2026-10-25')).toBe(0); // Sat, Sun
  });

  it('only counts the requested month for a cross-month leave', () => {
    expect(weekdaysInMonth('2026-09-29', '2026-10-02', '2026-10')).toBe(2);
  });
});

describe('payroll helpers', () => {
  it('deducts unpaid leave from net pay', () => {
    const result = computeNet({ basic: 100000, allowances: 20000, deductions: 10000 }, 2, 20);
    expect(result).toEqual({ gross: 120000, unpaidDeduction: 12000, net: 98000 });
  });

  it('never returns a negative net pay', () => {
    expect(computeNet({ basic: 100, allowances: 0, deductions: 500 }).net).toBe(0);
  });
});
