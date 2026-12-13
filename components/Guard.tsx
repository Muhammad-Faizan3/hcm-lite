'use client';

import type { ReactNode } from 'react';
import { useAuth } from './AuthProvider';
import type { Role } from '@/lib/client/types';

export function Guard({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { user } = useAuth();
  if (!user) return null;
  if (!roles.includes(user.role)) {
    return (
      <div className="card">
        <h2>No access</h2>
        <p>Your role ({user.role}) can’t open this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
