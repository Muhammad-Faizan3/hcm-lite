'use client';

import axios from 'axios';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import api from '@/lib/client/api';
import type { AuthResponse, SessionUser } from '@/lib/client/types';

interface RegisterDetails {
  name: string;
  email: string;
  password: string;
}

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (details: RegisterDetails) => Promise<void>;
  logout: () => void;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get<SessionUser>('/auth/me')
      .then((response) => setUser(response.data))
      .catch((error) => {
        if (axios.isAxiosError(error) && error.response?.status === 401) localStorage.removeItem('token');
        else console.error('Failed to restore session:', error);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    const { data } = await api.post<AuthResponse>('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    router.push('/');
  };

  const register = async (details: RegisterDetails) => {
    const { data } = await api.post<AuthResponse>('/auth/register', details);
    localStorage.setItem('token', data.token);
    setUser(data.user);
    router.push('/');
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
    router.push('/login');
  };

  const refresh = async () => {
    const { data } = await api.get<SessionUser>('/auth/me');
    setUser(data);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}
