import { canManagePerformance, canReviewPerformance, type AuthUser } from './auth';
import { User } from './models';

export interface PerformanceScope {
  manage: boolean;
  reviewer: boolean;
  /** Direct report ids for department managers and team leaders. */
  reports: string[];
}

export async function performanceScope(actor: AuthUser): Promise<PerformanceScope> {
  const manage = canManagePerformance(actor.role);
  const reviewer = canReviewPerformance(actor.role);
  const reports: string[] = [];
  if (reviewer && !manage) {
    const rows = await User.find({ manager: actor._id, active: true }).select('_id').lean();
    reports.push(...rows.map((row) => String(row._id)));
  }
  return { manage, reviewer, reports };
}

export function refId(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object') {
    const record = value as { _id?: unknown };
    if (record._id) return String(record._id);
  }
  return String(value);
}

export function isManagedBy(manager: unknown, actorId: unknown): boolean {
  return Boolean(manager) && refId(manager) === String(actorId);
}

export function scopedEmployeeIds(scope: PerformanceScope, actorId: unknown): string[] {
  return [String(actorId), ...scope.reports];
}

export function employeeInScope(
  scope: PerformanceScope,
  actorId: unknown,
  employeeId: unknown,
): boolean {
  if (scope.manage) return true;
  return scopedEmployeeIds(scope, actorId).includes(String(employeeId));
}
