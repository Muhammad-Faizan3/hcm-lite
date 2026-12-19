import jwt, { type SignOptions } from 'jsonwebtoken';
import type { HydratedDocument } from 'mongoose';
import type { NextRequest } from 'next/server';
import { httpError } from './helpers';
import { User, type IUser, type Role } from './models';

export type AuthUser = HydratedDocument<IUser>;

export function signToken(user: { _id: unknown }): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET must be configured.');
  const options: SignOptions = { expiresIn: '8h' };
  return jwt.sign({ id: String(user._id) }, secret, options);
}

export async function requireUser(req: NextRequest): Promise<AuthUser> {
  const header = req.headers.get('authorization') || '';
  if (!header.startsWith('Bearer ')) throw httpError(401, 'Not authenticated');

  let payload: jwt.JwtPayload;
  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error('JWT_SECRET must be configured.');
    payload = jwt.verify(header.slice(7), secret) as jwt.JwtPayload;
  } catch {
    throw httpError(401, 'Session expired, please log in again');
  }

  const user = await User.findById(payload.id);
  if (!user || !user.active) throw httpError(401, 'Account not found or disabled');
  return user;
}

export function requireRole(user: AuthUser, ...roles: Role[]): void {
  if (roles.includes(user.role)) return;
  if (roles.includes('admin') && isAdminRole(user.role)) return;
  if (roles.includes('hr') && isHrRole(user.role)) return;
  throw httpError(403, 'You do not have permission to do this');
}

export function hasRole(user: AuthUser, roles: readonly Role[]): boolean {
  return roles.includes(user.role);
}

export function isAdminRole(role: Role): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isHrRole(role: Role): boolean {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'hr' ||
    role === 'hr_admin' ||
    role === 'hr_manager'
  );
}

export function canManageEmployees(role: Role): boolean {
  return isHrRole(role) || isAdminRole(role);
}

export function canManageOrganization(role: Role): boolean {
  return canManageEmployees(role);
}

export function canManagePayroll(role: Role): boolean {
  return isAdminRole(role) || isHrRole(role) || role === 'payroll_officer';
}

/**
 * Org-wide payroll visibility (all payslips / salary records). Employees are
 * excluded on purpose: they may still view their own payslips through the
 * owner-scoped endpoints.
 */
export function canViewPayroll(role: Role): boolean {
  return canManagePayroll(role);
}

export function isPayrollRole(role: Role): boolean {
  return role === 'payroll_officer';
}

export function canApproveLeaves(role: Role): boolean {
  return isHrRole(role);
}

export function canManageRecruitment(role: Role): boolean {
  return isHrRole(role) || role === 'recruiter';
}

export function canManageOnboarding(role: Role): boolean {
  return isHrRole(role);
}

export function canManagePerformance(role: Role): boolean {
  return isHrRole(role);
}

/**
 * Performance reviewers include HR/admin plus people managers. Managers can
 * only see and review their own direct reports (enforced by the API routes).
 */
export function canReviewPerformance(role: Role): boolean {
  return canManagePerformance(role) || role === 'department_manager' || role === 'team_leader';
}

export function canManageTraining(role: Role): boolean {
  return isHrRole(role);
}

export function canManageAssets(role: Role): boolean {
  return isHrRole(role);
}

export function canManageShifts(role: Role): boolean {
  return isHrRole(role);
}
