import { isHrRole } from './auth';
import { httpError } from './helpers';

export interface ReportAccess {
  org: boolean;
  payroll: boolean;
  recruitment: boolean;
  performanceAll: boolean;
  trainingAll: boolean;
}

/** Read-only report visibility. Employees and non-HR roles get an owner-scoped view. */
export function reportAccess(role: Parameters<typeof isHrRole>[0]): ReportAccess {
  const admin = isHrRole(role);
  return {
    org: admin,
    payroll: admin || role === 'payroll_officer',
    recruitment: admin || role === 'recruiter',
    performanceAll: admin,
    trainingAll: admin,
  };
}

export function canViewOrgReports(role: Parameters<typeof isHrRole>[0]): boolean {
  return reportAccess(role).org;
}

export function reportMonths(count = 6, now = new Date()): string[] {
  const n = Number(count);
  if (!Number.isInteger(n) || n < 1 || n > 24) {
    throw httpError(400, 'Report period must be between 1 and 24 months');
  }
  const months: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

export function countByName(
  rows: Array<{ name?: string; count: number }>,
): Array<{ name: string; count: number }> {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const name = row.name || 'Unassigned';
    totals.set(name, (totals.get(name) || 0) + row.count);
  }
  return [...totals.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export interface HeadcountReport {
  total: number;
  active: number;
  byDepartment: Array<{ name: string; count: number }>;
  byStatus: Array<{ name: string; count: number }>;
  byRole: Array<{ name: string; count: number }>;
}

export function headcountReport(
  users: Array<{ active?: boolean; department?: string; employmentStatus?: string; role: string }>,
): HeadcountReport {
  const activeUsers = users.filter((user) => user.active !== false);
  return {
    total: users.length,
    active: activeUsers.length,
    byDepartment: countByName(activeUsers.map((user) => ({ name: user.department, count: 1 }))),
    byStatus: countByName(users.map((user) => ({ name: user.employmentStatus, count: 1 }))),
    byRole: countByName(users.map((user) => ({ name: user.role, count: 1 }))),
  };
}

export interface AttendancePoint {
  month: string;
  days: number;
  late: number;
  hours: number;
}

export function attendanceReport(
  rows: Array<{ date: string; status?: string; hours?: number }>,
  months: string[],
): AttendancePoint[] {
  const byMonth = new Map<string, AttendancePoint>(
    months.map((month) => [month, { month, days: 0, late: 0, hours: 0 }]),
  );
  for (const row of rows) {
    const month = row.date.slice(0, 7);
    const point = byMonth.get(month);
    if (!point) continue;
    point.days += 1;
    if (row.status === 'late') point.late += 1;
    point.hours += Number(row.hours || 0);
  }
  return [...byMonth.values()].map((point) => ({
    ...point,
    hours: Math.round(point.hours * 10) / 10,
  }));
}

export interface LeavePoint {
  month: string;
  days: number;
  requests: number;
  paidDays: number;
  unpaidDays: number;
}

export function leaveReport(
  rows: Array<{ from: string; days: number; type: string; status: string }>,
  months: string[],
): LeavePoint[] {
  const points = new Map<string, LeavePoint>(
    months.map((month) => [month, { month, days: 0, requests: 0, paidDays: 0, unpaidDays: 0 }]),
  );
  for (const row of rows) {
    const month = row.from.slice(0, 7);
    const point = points.get(month);
    if (!point) continue;
    point.requests += 1;
    if (row.status === 'approved') {
      point.days += Number(row.days || 0);
      if (row.type === 'unpaid') point.unpaidDays += Number(row.days || 0);
      else point.paidDays += Number(row.days || 0);
    }
  }
  return [...points.values()];
}

export interface PayrollPoint {
  month: string;
  gross: number;
  net: number;
  deductions: number;
  count: number;
}

export function payrollReport(
  rows: Array<{ month: string; gross?: number; net?: number; deductions?: number }>,
  months: string[],
): PayrollPoint[] {
  const points = new Map<string, PayrollPoint>(
    months.map((month) => [month, { month, gross: 0, net: 0, deductions: 0, count: 0 }]),
  );
  for (const row of rows) {
    const point = points.get(row.month);
    if (!point) continue;
    point.gross += Number(row.gross || 0);
    point.net += Number(row.net || 0);
    point.deductions += Number(row.deductions || 0);
    point.count += 1;
  }
  return [...points.values()].map((point) => ({
    ...point,
    gross: Math.round(point.gross),
    net: Math.round(point.net),
    deductions: Math.round(point.deductions),
  }));
}

export interface RecruitmentReport {
  openings: number;
  open: number;
  candidates: number;
  hired: number;
  byStage: Array<{ name: string; count: number }>;
}

export function recruitmentReport(
  openings: Array<{ status: string }>,
  candidates: Array<{ stage: string }>,
): RecruitmentReport {
  return {
    openings: openings.length,
    open: openings.filter((opening) => opening.status === 'open').length,
    candidates: candidates.length,
    hired: candidates.filter((candidate) => candidate.stage === 'hired').length,
    byStage: countByName(candidates.map((candidate) => ({ name: candidate.stage, count: 1 }))),
  };
}

export interface PerformanceReport {
  goals: number;
  completedGoals: number;
  averageProgress: number;
  reviews: number;
  completedReviews: number;
  averageRating: number;
}

const average = (values: number[]): number =>
  values.length ? Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10 : 0;

export function performanceReport(
  goals: Array<{ progress?: number; status?: string }>,
  reviews: Array<{ selfSubmitted?: boolean; managerSubmitted?: boolean; rating?: number }>,
): PerformanceReport {
  const ratings: number[] = [];
  for (const review of reviews) {
    if (typeof review.rating === 'number') ratings.push(review.rating);
  }
  return {
    goals: goals.length,
    completedGoals: goals.filter((goal) => goal.status === 'completed' || goal.progress === 100).length,
    averageProgress: average(goals.map((goal) => Number(goal.progress || 0))),
    reviews: reviews.length,
    completedReviews: reviews.filter((review) => review.selfSubmitted && review.managerSubmitted).length,
    averageRating: average(ratings),
  };
}

export interface TrainingReport {
  programs: number;
  published: number;
  enrollments: number;
  completed: number;
  averageScore: number;
  byCategory: Array<{ name: string; count: number }>;
}

export function trainingReport(
  programs: Array<{ status: string; category: string }>,
  enrollments: Array<{ status: string; score?: number }>,
): TrainingReport {
  const scores: number[] = [];
  for (const enrollment of enrollments) {
    if (typeof enrollment.score === 'number') scores.push(enrollment.score);
  }
  return {
    programs: programs.length,
    published: programs.filter((program) => program.status === 'published').length,
    enrollments: enrollments.length,
    completed: enrollments.filter((enrollment) => enrollment.status === 'completed').length,
    averageScore: average(scores),
    byCategory: countByName(programs.map((program) => ({ name: program.category, count: 1 }))),
  };
}
