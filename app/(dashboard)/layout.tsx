'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Guard } from '@/components/Guard';
import Shell from '@/components/Shell';
import { useAuth } from '@/components/AuthProvider';
import type { Role } from '@/lib/client/types';

const ROUTE_ROLES: Record<string, Role[]> = {
  '/employees': ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'],
  '/recruitment': ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager', 'recruiter'],
  '/organization': ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'],
  '/performance/cycles': ['super_admin', 'admin', 'hr', 'hr_admin', 'hr_manager'],
  '/salary': ['super_admin', 'admin', 'hr', 'hr_admin', 'payroll_officer'],
  '/company': ['super_admin', 'admin'],
  '/audit': ['super_admin', 'admin'],
};

/** Longest matching route wins, so nested dynamic pages inherit their gate. */
function rolesFor(pathname: string): Role[] | undefined {
  const key = Object.keys(ROUTE_ROLES)
    .filter((route) => pathname === route || pathname.startsWith(`${route}/`))
    .sort((a, b) => b.length - a.length)[0];
  return key ? ROUTE_ROLES[key] : undefined;
}

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) return <div className="empty">Loading…</div>;

  const allowed = rolesFor(pathname);
  return <Shell>{allowed ? <Guard roles={allowed}>{children}</Guard> : children}</Shell>;
}
