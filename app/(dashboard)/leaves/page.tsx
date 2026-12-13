'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Badge, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg, today } from '@/lib/client/api';
import type { LeaveRecord, LeaveType } from '@/lib/client/types';

const nextWeekday = (date: string = today()): string => {
  const d = new Date(`${date}T00:00:00`);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const hasWeekday = (from: string, to: string): boolean => {
  const d = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  while (d <= end) {
    if (d.getDay() !== 0 && d.getDay() !== 6) return true;
    d.setDate(d.getDate() + 1);
  }
  return false;
};

interface LeaveForm {
  type: LeaveType;
  from: string;
  to: string;
  reason: string;
}

interface ReviewState {
  leave: LeaveRecord;
  comment: string;
}

export default function LeavesPage() {
  const { user, refresh } = useAuth();
  const staff = user?.role !== 'employee';
  const initialDate = nextWeekday();
  const [form, setForm] = useState<LeaveForm>({ type: 'annual', from: initialDate, to: initialDate, reason: '' });
  const [fromAI, setFromAI] = useState(false);
  const [mine, setMine] = useState<LeaveRecord[]>([]);
  const [queue, setQueue] = useState<LeaveRecord[]>([]);
  const [error, setError] = useState('');
  const [toast, say] = useToast();
  const [review, setReview] = useState<ReviewState | null>(null);

  const load = useCallback(() => {
    api
      .get<LeaveRecord[]>('/leaves/mine')
      .then((response) => setMine(response.data))
      .catch((error) => say(errMsg(error), 'err'));
    if (staff) {
      api
        .get<LeaveRecord[]>('/leaves', { params: { status: 'pending' } })
        .then((response) => setQueue(response.data))
        .catch((error) => say(errMsg(error), 'err'));
    }
  }, [staff, say]);

  useEffect(() => {
    const raw = sessionStorage.getItem('leave-prefill');
    if (raw) {
      try {
        const draft = JSON.parse(raw) as Partial<LeaveForm>;
        setForm((current) => ({ ...current, ...draft }));
        setFromAI(true);
      } catch {
        /* ignore malformed drafts */
      }
      sessionStorage.removeItem('leave-prefill');
    }
  }, []);

  useEffect(() => {
    load();
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  if (!user) return null;

  const set = <K extends keyof LeaveForm>(key: K, value: LeaveForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (form.to < form.from) {
      setError('End date cannot be before start date.');
      return;
    }
    if (!hasWeekday(form.from, form.to)) {
      setError('Choose at least one weekday (Monday to Friday) for leave.');
      return;
    }
    try {
      await api.post('/leaves', form);
      say('Leave request submitted');
      const date = nextWeekday();
      setForm({ type: 'annual', from: date, to: date, reason: '' });
      setFromAI(false);
      load();
    } catch (error) {
      setError(errMsg(error));
    }
  };

  const cancel = async (id: string) => {
    try {
      await api.put(`/leaves/${id}/cancel`);
      say('Request cancelled');
      load();
    } catch (error) {
      say(errMsg(error), 'err');
    }
  };

  const decide = async (status: 'approved' | 'rejected') => {
    if (!review) return;
    try {
      await api.put(`/leaves/${review.leave._id}/review`, { status, comment: review.comment });
      setReview(null);
      say(`Request ${status}`);
      load();
      refresh();
    } catch (error) {
      say(errMsg(error), 'err');
      setReview(null);
    }
  };

  const balance = user.leaveBalance;

  return (
    <>
      <h1>Leaves</h1>
      <p className="sub">Apply for leave and track your requests.</p>
      <div className="grid">
        <Stat label="Annual left" value={balance.annual} />
        <Stat label="Sick left" value={balance.sick} />
        <Stat label="Casual left" value={balance.casual} />
      </div>
      <div className="two">
        <div className="card">
          <h2>Apply for leave</h2>
          {fromAI && <Alert kind="ok" msg="Pre-filled by the AI assistant. Check the details, then submit." />}
          <Alert msg={error} />
          <form onSubmit={submit}>
            <Field label="Leave type">
              <select value={form.type} onChange={(event) => set('type', event.target.value as LeaveType)}>
                <option value="annual">Annual</option>
                <option value="sick">Sick</option>
                <option value="casual">Casual</option>
                <option value="unpaid">Unpaid</option>
              </select>
            </Field>
            <div className="fgrid">
              <Field label="From">
                <input type="date" required value={form.from} onChange={(event) => set('from', event.target.value)} />
              </Field>
              <Field label="To">
                <input
                  type="date"
                  required
                  min={form.from}
                  value={form.to}
                  onChange={(event) => set('to', event.target.value)}
                />
              </Field>
            </div>
            <Field label="Reason">
              <textarea rows={3} value={form.reason} onChange={(event) => set('reason', event.target.value)} />
            </Field>
            <button className="btn">Submit request</button>
          </form>
        </div>
        <div className="card scroll">
          <h2>My requests</h2>
          {mine.length === 0 ? (
            <Empty>You haven’t applied for any leave yet.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {mine.map((leave) => (
                  <tr key={leave._id}>
                    <td style={{ textTransform: 'capitalize' }}>{leave.type}</td>
                    <td>
                      {leave.from} → {leave.to}
                    </td>
                    <td>{leave.days}</td>
                    <td>
                      <Badge v={leave.status} />
                    </td>
                    <td>
                      {leave.status === 'pending' && (
                        <button className="btn ghost sm" onClick={() => cancel(leave._id)}>
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      {staff && (
        <div className="card scroll">
          <h2>Waiting for your approval</h2>
          {queue.length === 0 ? (
            <Empty>No pending requests.</Empty>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {queue.map((leave) => (
                  <tr key={leave._id}>
                    <td>
                      {leave.user?.name}
                      <br />
                      <small>{leave.user?.department}</small>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{leave.type}</td>
                    <td>
                      {leave.from} → {leave.to}
                    </td>
                    <td>{leave.days}</td>
                    <td>{leave.reason || '—'}</td>
                    <td>
                      {String(leave.user?._id) !== String(user._id) ? (
                        <button className="btn sm" onClick={() => setReview({ leave, comment: '' })}>
                          Review
                        </button>
                      ) : (
                        <small>Your own request</small>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {review && (
        <Modal title="Review leave request" onClose={() => setReview(null)}>
          <p>
            <b>{review.leave.user?.name}</b> · {review.leave.type} · {review.leave.from} → {review.leave.to} (
            {review.leave.days} day{review.leave.days > 1 ? 's' : ''})
            <br />
            {review.leave.reason}
          </p>
          <Field label="Comment (optional)">
            <textarea
              rows={2}
              value={review.comment}
              onChange={(event) => setReview({ ...review, comment: event.target.value })}
            />
          </Field>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
            <button className="btn bad" onClick={() => decide('rejected')}>
              Reject
            </button>
            <button className="btn" onClick={() => decide('approved')}>
              Approve
            </button>
          </div>
        </Modal>
      )}
      <Toast t={toast} />
    </>
  );
}
