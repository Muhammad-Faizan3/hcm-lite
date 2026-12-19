import { describe, expect, it } from 'vitest';
import {
  canApproveLeaves,
  canManageAssets,
  canManageEmployees,
  canManageOnboarding,
  canManageOrganization,
  canManagePayroll,
  canManagePerformance,
  canManageRecruitment,
  canManageTraining,
  canReviewPerformance,
  canViewPayroll,
  isAdminRole,
  isHrRole,
  isPayrollRole,
  requireRole,
  type AuthUser,
} from '@/lib/auth';
import type { Role } from '@/lib/models';

const asUser = (role: Role): AuthUser => ({ role }) as unknown as AuthUser;

describe('role helpers', () => {
  it('treats super_admin and admin as administrators', () => {
    expect(isAdminRole('super_admin')).toBe(true);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('hr_admin')).toBe(false);
    expect(isAdminRole('employee')).toBe(false);
  });

  it('treats every HR variant as HR, including admins', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(isHrRole(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee'] as const) {
      expect(isHrRole(role)).toBe(false);
    }
  });

  it('grants organization and employee management only to HR/admin roles', () => {
    expect(canManageEmployees('hr_manager')).toBe(true);
    expect(canManageEmployees('super_admin')).toBe(true);
    expect(canManageOrganization('hr_admin')).toBe(true);
    expect(canManageEmployees('recruiter')).toBe(false);
    expect(canManageOrganization('payroll_officer')).toBe(false);
  });

  it('grants payroll management to HR/admin and payroll officers', () => {
    expect(canManagePayroll('payroll_officer')).toBe(true);
    expect(canManagePayroll('hr_manager')).toBe(true);
    expect(canManagePayroll('employee')).toBe(false);
    expect(isPayrollRole('payroll_officer')).toBe(true);
    expect(isPayrollRole('hr')).toBe(false);
  });

  it('does not grant org-wide payroll visibility to employees', () => {
    expect(canViewPayroll('employee')).toBe(false);
    expect(canViewPayroll('payroll_officer')).toBe(true);
  });

  it('only lets HR/admin roles approve leave', () => {
    expect(canApproveLeaves('hr_manager')).toBe(true);
    expect(canApproveLeaves('admin')).toBe(true);
    expect(canApproveLeaves('department_manager')).toBe(false);
    expect(canApproveLeaves('team_leader')).toBe(false);
  });

  it('grants recruitment to HR/admin and recruiters only', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'recruiter'] as const) {
      expect(canManageRecruitment(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'employee'] as const) {
      expect(canManageRecruitment(role)).toBe(false);
    }
  });

  it('grants onboarding management to HR/admin only', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(canManageOnboarding(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee'] as const) {
      expect(canManageOnboarding(role)).toBe(false);
    }
  });

  it('lets HR/admin manage performance and managers review their teams', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(canManagePerformance(role)).toBe(true);
      expect(canReviewPerformance(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader'] as const) {
      expect(canManagePerformance(role)).toBe(false);
      expect(canReviewPerformance(role)).toBe(true);
    }
    for (const role of ['payroll_officer', 'recruiter', 'employee'] as const) {
      expect(canManagePerformance(role)).toBe(false);
      expect(canReviewPerformance(role)).toBe(false);
    }
  });

  it('grants training management to HR/admin only', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(canManageTraining(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee'] as const) {
      expect(canManageTraining(role)).toBe(false);
    }
  });

  it('grants asset management to HR/admin only', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(canManageAssets(role)).toBe(true);
    }
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee'] as const) {
      expect(canManageAssets(role)).toBe(false);
    }
  });
});

describe('requireRole expansion', () => {
  it('lets super_admin, hr_admin and hr_manager satisfy an admin/HR gate', () => {
    for (const role of ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'] as const) {
      expect(() => requireRole(asUser(role), 'admin', 'hr')).not.toThrow();
    }
  });

  it('rejects roles outside the gate with a 403', () => {
    for (const role of ['department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee'] as const) {
      expect(() => requireRole(asUser(role), 'admin', 'hr')).toThrow(
        expect.objectContaining({ status: 403 }),
      );
    }
  });

  it('supports narrow gates for payroll', () => {
    expect(() => requireRole(asUser('payroll_officer'), 'admin', 'hr')).toThrow();
    expect(() => requireRole(asUser('payroll_officer'), 'admin', 'hr', 'payroll_officer')).not.toThrow();
  });
});
