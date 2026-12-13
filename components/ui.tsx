'use client';

import { useCallback, useEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';

export type ToastKind = 'ok' | 'err';

export interface ToastState {
  msg: string;
  kind: ToastKind;
}

export const Badge = ({ v }: { v: string }) => <span className={`badge b-${v}`}>{v}</span>;

export const Stat = ({
  label,
  value,
  hint,
  tone,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  tone?: 'ok' | 'warn' | 'bad' | '';
}) => (
  <div className={`stat ${tone || ''}`}>
    <div className="stat-v">{value}</div>
    <div className="stat-l">{label}</div>
    {hint && <div className="stat-h">{hint}</div>}
  </div>
);

export const Modal = ({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) => (
  <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="modal" role="dialog" aria-label={title}>
      <div className="modal-h">
        <h3>{title}</h3>
        <button className="x" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const Field = ({ label, children }: { label: ReactNode; children: ReactNode }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
);

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19" />
    <path d="M6.61 6.61A18.4 18.4 0 0 0 2 12s3.5 7 10 7a9.12 9.12 0 0 0 4-1" />
    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    <path d="m2 2 20 20" />
  </svg>
);

export function PasswordInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="pw">
      <input {...props} type={visible ? 'text' : 'password'} />
      <button
        type="button"
        className="pw-toggle"
        onClick={() => setVisible((current) => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOffIcon /> : <EyeIcon />}
      </button>
    </div>
  );
}

export function Alert({ msg, kind = 'err' }: { msg?: string | null; kind?: 'err' | 'ok' }) {
  return msg ? (
    <div className={`alert ${kind}`} role="alert">
      {msg}
    </div>
  ) : null;
}

export function useToast(): [ToastState | null, (msg: string, kind?: ToastKind) => void] {
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(id);
  }, [toast]);

  const say = useCallback((msg: string, kind: ToastKind = 'ok') => setToast({ msg, kind }), []);

  return [toast, say];
}

export const Toast = ({ t }: { t: ToastState | null }) =>
  t ? <div className={`toast ${t.kind}`}>{t.msg}</div> : null;
