import { describe, expect, it } from 'vitest';
import {
  attendanceReport,
  canViewOrgReports,
  countByName,
  headcountReport,
  leaveReport,
  payrollReport,
  performanceReport,
  recruitmentReport,
  reportAccess,
  reportMonths,
  trainingReport,
} from '@/lib/reports';

describe('report period and access', () => {
  it('returns an ascending list of YYYY-MM months ending in the current month', () => {
    const now = new Date(2026, 11, 19);
    expect(reportMonths(3, now)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(reportMonths(1, now)).toEqual(['2026-12']);
    expect(() => reportMonths(0, now)).toThrow(expect.objectContaining({ status: 400 }));
    expect(() => reportMonths(25, now)).toThrow(expect.objectContaining({ status: 400 }));
  });

  it('scopes reports by role without leaking org data to employees', () => {
    expect(canViewOrgReports('hr')).toBe(true);
    expect(canViewOrgReports('admin')).toBe(true);
    expect(canViewOrgReports('employee')).toBe(false);
    expect(canViewOrgReports('department_manager')).toBe(false);

    expect(reportAccess('payroll_officer')).toEqual({
      org: false,
      payroll: true,
      recruitment: false,
      performanceAll: false,
      trainingAll: false,
    });
    expect(reportAccess('recruiter')).toEqual({
      org: false,
      payroll: false,
      recruitment: true,
      performanceAll: false,
      trainingAll: false,
    });
    expect(reportAccess('employee')).toEqual({
      org: false,
      payroll: false,
      recruitment: false,
      performanceAll: false,
      trainingAll: false,
    });
  });
});

describe('report aggregation helpers', () => {
  const months = ['2026-10', '2026-11', '2026-12'];

  it('counts values by name and sorts by frequency', () => {
    expect(
      countByName([
        { name: 'HR', count: 1 },
        { name: 'HR', count: 2 },
        { name: undefined, count: 1 },
      ]),
    ).toEqual([
      { name: 'HR', count: 3 },
      { name: 'Unassigned', count: 1 },
    ]);
  });

  it('summarizes headcount from user records', () => {
    const report = headcountReport([
      { active: true, department: 'Engineering', employmentStatus: 'confirmed', role: 'employee' },
      { active: false, department: 'Engineering', employmentStatus: 'resigned', role: 'employee' },
      { active: true, employmentStatus: 'probation', role: 'hr' },
    ]);
    expect(report.total).toBe(3);
    expect(report.active).toBe(2);
    expect(report.byDepartment).toEqual([
      { name: 'Engineering', count: 1 },
      { name: 'Unassigned', count: 1 },
    ]);
    expect(report.byStatus).toContainEqual({ name: 'resigned', count: 1 });
    expect(report.byRole).toContainEqual({ name: 'employee', count: 2 });
  });

  it('buckets attendance, leave and payroll by month', () => {
    expect(
      attendanceReport(
        [
          { date: '2026-11-02', status: 'present', hours: 8 },
          { date: '2026-11-03', status: 'late', hours: 7.5 },
          { date: '2026-12-01', status: 'present', hours: 8 },
          { date: '2026-09-01', status: 'present', hours: 8 },
        ],
        months,
      ),
    ).toEqual([
      { month: '2026-10', days: 0, late: 0, hours: 0 },
      { month: '2026-11', days: 2, late: 1, hours: 15.5 },
      { month: '2026-12', days: 1, late: 0, hours: 8 },
    ]);

    expect(
      leaveReport(
        [
          { from: '2026-11-02', days: 2, type: 'annual', status: 'approved' },
          { from: '2026-11-10', days: 1, type: 'unpaid', status: 'approved' },
          { from: '2026-12-01', days: 1, type: 'sick', status: 'pending' },
        ],
        months,
      ),
    ).toEqual([
      { month: '2026-10', days: 0, requests: 0, paidDays: 0, unpaidDays: 0 },
      { month: '2026-11', days: 3, requests: 2, paidDays: 2, unpaidDays: 1 },
      { month: '2026-12', days: 0, requests: 1, paidDays: 0, unpaidDays: 0 },
    ]);

    expect(
      payrollReport(
        [
          { month: '2026-11', gross: 100.4, net: 80.6, deductions: 19.8 },
          { month: '2026-11', gross: 200, net: 160, deductions: 40 },
        ],
        months,
      ),
    ).toEqual([
      { month: '2026-10', gross: 0, net: 0, deductions: 0, count: 0 },
      { month: '2026-11', gross: 300, net: 241, deductions: 60, count: 2 },
      { month: '2026-12', gross: 0, net: 0, deductions: 0, count: 0 },
    ]);
  });

  it('summarizes recruitment, performance and training', () => {
    expect(
      recruitmentReport(
        [{ status: 'open' }, { status: 'open' }, { status: 'closed' }],
        [{ stage: 'applied' }, { stage: 'hired' }, { stage: 'hired' }],
      ),
    ).toEqual({
      openings: 3,
      open: 2,
      candidates: 3,
      hired: 2,
      byStage: [
        { name: 'hired', count: 2 },
        { name: 'applied', count: 1 },
      ],
    });

    expect(
      performanceReport(
        [
          { progress: 100, status: 'completed' },
          { progress: 60, status: 'in_progress' },
        ],
        [
          { selfSubmitted: true, managerSubmitted: true, rating: 4 },
          { selfSubmitted: true, managerSubmitted: false, rating: 3 },
        ],
      ),
    ).toEqual({
      goals: 2,
      completedGoals: 1,
      averageProgress: 80,
      reviews: 2,
      completedReviews: 1,
      averageRating: 3.5,
    });

    expect(
      trainingReport(
        [
          { status: 'published', category: 'technical' },
          { status: 'published', category: 'technical' },
          { status: 'completed', category: 'onboarding' },
        ],
        [
          { status: 'completed', score: 90 },
          { status: 'enrolled' },
        ],
      ),
    ).toEqual({
      programs: 3,
      published: 2,
      enrollments: 2,
      completed: 1,
      averageScore: 90,
      byCategory: [
        { name: 'technical', count: 2 },
        { name: 'onboarding', count: 1 },
      ],
    });
  });
});
