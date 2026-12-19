'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import api from '@/lib/client/api';
import type { NotificationEnvelope, Role } from '@/lib/client/types';
import { useAuth } from './AuthProvider';
import ChatWidget from './ChatWidget';

const NAV: Array<[string, string, Role[]]> = [
  ['/', 'Dashboard', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/reports', 'Reports', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/attendance', 'Attendance', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'employee']],
  ['/leaves', 'Leaves', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'employee']],
  ['/performance', 'Performance', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/training', 'Training', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/assets', 'Assets', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/documents/expiry', 'Document alerts', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/shifts', 'Shifts & roster', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['/payroll', 'Payslips & payroll', ['super_admin', 'admin', 'hr', 'hr_admin', 'payroll_officer', 'employee']],
  ['/announcements', 'Announcements', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'payroll_officer', 'recruiter', 'employee']],
  ['--', 'Management', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'recruiter']],
  ['/employees', 'Employees', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager']],
  ['/recruitment', 'Recruitment', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'recruiter']],
  ['/onboarding', 'Onboarding', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'department_manager', 'team_leader', 'recruiter', 'employee']],
  ['/organization', 'Organization', ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager']],
  ['/salary', 'Salary structure', ['super_admin', 'admin', 'hr', 'hr_admin', 'payroll_officer']],
  ['--', 'Admin', ['super_admin', 'admin']],
  ['/company', 'Company setup', ['super_admin', 'admin']],
  ['/audit', 'Audit log', ['super_admin', 'admin']],
];

export default function Shell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const load = () => {
      api
        .get<NotificationEnvelope>('/notifications')
        .then((response) => setUnread(response.data.unread))
        .catch(() => undefined);
    };
    load();
    const id = setInterval(load, 30000);
    window.addEventListener('notif-changed', load);
    return () => {
      clearInterval(id);
      window.removeEventListener('notif-changed', load);
    };
  }, []);

  if (!user) return null;
  const items = NAV.filter((item) => item[2].includes(user.role));
  const isActive = (to: string): boolean =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <i /> HCM Lite
        </div>
        <nav className="nav">
          {items.map(([to, label]) =>
            to === '--' ? (
              <small key={label}>{label}</small>
            ) : (
              <Link key={to} href={to} className={isActive(to) ? 'active' : undefined}>
                {label}
              </Link>
            ),
          )}
        </nav>
        <div className="who">
          <b>{user.name}</b>
          {user.role === 'hr' ? 'HR' : user.role[0].toUpperCase() + user.role.slice(1)}
          <br />
          <Link href="/profile" style={{ color: '#a9cbc3' }}>
            Change password
          </Link>
        </div>
      </aside>
      <div className="main">
        <div className="top">
          <select
            className="mnav"
            onChange={(event) => router.push(event.target.value)}
            value={pathname}
            aria-label="Go to page"
          >
            {items
              .filter((item) => item[0] !== '--')
              .map(([to, label]) => (
                <option key={to} value={to}>
                  {label}
                </option>
              ))}
          </select>
          <button className="bell" onClick={() => router.push('/notifications')} aria-label="Notifications">
            🔔{unread > 0 && <span className="n">{unread}</span>}
          </button>
          <button className="btn ghost sm" onClick={logout}>
            Log out
          </button>
        </div>
        <main className="content">{children}</main>
      </div>
      <ChatWidget />
    </div>
  );
}
