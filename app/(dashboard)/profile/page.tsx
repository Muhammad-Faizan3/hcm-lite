'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Field, PasswordInput } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';

interface PasswordForm {
  currentPassword: string;
  newPassword: string;
}

interface Feedback {
  kind: 'ok' | 'err';
  text: string;
}

const blank: PasswordForm = { currentPassword: '', newPassword: '' };

export default function ProfilePage() {
  const { user } = useAuth();
  const [form, setForm] = useState<PasswordForm>(blank);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  if (!user) return null;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setFeedback(null);
    try {
      await api.post('/auth/change-password', form);
      setFeedback({ kind: 'ok', text: 'Password updated' });
      setForm(blank);
    } catch (error) {
      setFeedback({ kind: 'err', text: errMsg(error) });
    }
  };

  return (
    <>
      <h1>My profile</h1>
      <p className="sub">
        {user.name} · {user.email} · {user.empId}
      </p>
      <div className="card print-hide" style={{ maxWidth: 420, marginBottom: 16 }}>
        <h2>Employment form</h2>
        <p className="sub" style={{ marginBottom: 12 }}>
          View, print or download your employment form and manage your documents.
        </p>
        <Link className="btn" href={`/employees/${user._id}`}>
          View employment form
        </Link>
      </div>
      <form className="card" style={{ maxWidth: 420 }} onSubmit={save}>
        <h2>Change password</h2>
        {feedback && <Alert kind={feedback.kind} msg={feedback.text} />}
        <Field label="Current password">
          <PasswordInput
            required
            value={form.currentPassword}
            onChange={(event) => setForm({ ...form, currentPassword: event.target.value })}
          />
        </Field>
        <Field label="New password (8+ characters)">
          <PasswordInput
            required
            minLength={8}
            value={form.newPassword}
            onChange={(event) => setForm({ ...form, newPassword: event.target.value })}
          />
        </Field>
        <button className="btn">Update password</button>
      </form>
    </>
  );
}
