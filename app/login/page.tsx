'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Field, PasswordInput } from '@/components/ui';
import { errMsg } from '@/lib/client/api';

const DEMOS: Array<[string, string, string]> = [
  ['Admin', 'admin@hcm.com', 'Admin@123'],
  ['HR', 'hr@hcm.com', 'Hr@12345'],
  ['Employee', 'sara@hcm.com', 'Emp@12345'],
];

const publicDemo = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
const showDemos = process.env.NODE_ENV !== 'production' || publicDemo;

export default function LoginPage() {
  const { user, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) router.replace('/');
  }, [user, router]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
    } catch (error) {
      setError(errMsg(error));
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-art">
        <h1>People, time and pay in one place.</h1>
        <p>
          Attendance, leave, payroll and announcements for your whole team, with an assistant that reads your real
          records.
        </p>
      </div>
      <div className="login-form">
        <form onSubmit={submit}>
          <h1>Log in</h1>
          <p className="sub">Use your company account.</p>
          <Alert msg={error} />
          <Field label="Email">
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoFocus />
          </Field>
          <Field label="Password">
            <PasswordInput required value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          <button className="btn" style={{ width: '100%' }} disabled={busy}>
            {busy ? 'Logging in…' : 'Log in'}
          </button>
          {showDemos && (
            <div className="demo">
              {publicDemo && <p>Public demo · read-only; changes are disabled.</p>}
              Demo accounts (click to fill)
              {DEMOS.map(([role, demoEmail, demoPassword]) => (
                <button
                  type="button"
                  key={role}
                  onClick={() => {
                    setEmail(demoEmail);
                    setPassword(demoPassword);
                  }}
                >
                  <b>{role}</b> · {demoEmail}
                </button>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
