'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type { CycleStatus, CycleType, CyclesData, ReviewCycleRecord } from '@/lib/client/types';
import { CYCLE_STATUS_LABELS, CYCLE_TYPE_LABELS } from '@/lib/client/types';

interface CycleForm {
  _id?: string;
  name: string;
  type: CycleType;
  startDate: string;
  endDate: string;
  selfReviewDue: string;
  managerReviewDue: string;
  description: string;
}

const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const blank = (): CycleForm => ({
  name: '',
  type: 'annual',
  startDate: today(),
  endDate: `${new Date().getFullYear()}-12-31`,
  selfReviewDue: '',
  managerReviewDue: '',
  description: '',
});

const percent = (done: number, total: number): number =>
  total === 0 ? 0 : Math.round((done / total) * 100);

export default function PerformanceCyclesPage() {
  const [data, setData] = useState<CyclesData>({
    items: [],
    summary: {
      cycles: 0,
      draft: 0,
      active: 0,
      closed: 0,
      pendingReviews: 0,
      completedReviews: 0,
      averageRating: null,
    },
  });
  const [form, setForm] = useState<CycleForm | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    try {
      const response = await api.get<CyclesData>('/performance/cycles');
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [say]);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setError('');
    setForm(blank());
  };

  const openEdit = (cycle: ReviewCycleRecord) => {
    setError('');
    setForm({
      _id: cycle._id,
      name: cycle.name,
      type: cycle.type,
      startDate: cycle.startDate,
      endDate: cycle.endDate,
      selfReviewDue: cycle.selfReviewDue || '',
      managerReviewDue: cycle.managerReviewDue || '',
      description: cycle.description || '',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        type: form.type,
        startDate: form.startDate,
        endDate: form.endDate,
        selfReviewDue: form.selfReviewDue,
        managerReviewDue: form.managerReviewDue,
        description: form.description,
      };
      if (form._id) await api.put(`/performance/cycles/${form._id}`, payload);
      else await api.post('/performance/cycles', payload);
      say(form._id ? 'Cycle updated' : 'Cycle created');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (cycle: ReviewCycleRecord, status: CycleStatus) => {
    if (status === 'closed' && !window.confirm(`Close "${cycle.name}"? Reviews become read-only.`)) {
      return;
    }
    try {
      await api.put(`/performance/cycles/${cycle._id}`, { status });
      say(`Cycle marked ${CYCLE_STATUS_LABELS[status].toLowerCase()}`);
      await load();
    } catch (statusError) {
      say(errMsg(statusError), 'err');
    }
  };

  const launch = async (cycle: ReviewCycleRecord) => {
    if (!window.confirm(`Create review records for "${cycle.name}"?`)) return;
    try {
      const response = await api.post<{ created: number; skipped: number }>('/performance/reviews', {
        cycle: cycle._id,
      });
      say(
        `${response.data.created} review${response.data.created === 1 ? '' : 's'} created` +
          (response.data.skipped ? `, ${response.data.skipped} already existed` : ''),
      );
      await load();
    } catch (launchError) {
      say(errMsg(launchError), 'err');
    }
  };

  const remove = async (cycle: ReviewCycleRecord) => {
    if (!window.confirm(`Delete the draft cycle "${cycle.name}"?`)) return;
    try {
      await api.delete(`/performance/cycles/${cycle._id}`);
      say('Cycle deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  return (
    <>
      <div className="row">
        <div>
          <h1>Review cycles</h1>
          <p className="sub" style={{ margin: 0 }}>
            Open an appraisal window, launch reviews and close the cycle when sign-off is complete.
          </p>
        </div>
        <div className="sp" />
        <button className="btn" onClick={openCreate}>
          New cycle
        </button>
      </div>

      <div className="perf-tabs">
        <Link className="btn ghost sm" href="/performance">
          Goals
        </Link>
        <Link className="btn ghost sm" href="/performance/reviews">
          Reviews
        </Link>
      </div>

      <div className="grid">
        <Stat label="Cycles" value={data.summary.cycles} />
        <Stat label="Active" value={data.summary.active} tone="ok" />
        <Stat label="Pending reviews" value={data.summary.pendingReviews} tone="warn" />
        <Stat label="Completed reviews" value={data.summary.completedReviews} />
        <Stat
          label="Average rating"
          value={
            data.summary.averageRating === null ? '—' : `${data.summary.averageRating} / 5`
          }
        />
      </div>

      <section className="card">
        {data.items.length === 0 ? (
          <Empty>No review cycles yet. Create one to start the appraisal process.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Cycle</th>
                  <th>Period</th>
                  <th>Reviews</th>
                  <th>Goals</th>
                  <th>Average</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((cycle) => {
                  const done = cycle.reviewCompleted || 0;
                  const total = cycle.reviewTotal || 0;
                  const progress = percent(done, total);
                  return (
                    <tr key={cycle._id}>
                      <td className="goal-cell">
                        <b>{cycle.name}</b>
                        <small>{CYCLE_TYPE_LABELS[cycle.type]}</small>
                      </td>
                      <td>
                        {cycle.startDate} → {cycle.endDate}
                        {cycle.selfReviewDue && (
                          <>
                            <br />
                            <small>Self due {cycle.selfReviewDue}</small>
                          </>
                        )}
                        {cycle.managerReviewDue && (
                          <>
                            <br />
                            <small>Manager due {cycle.managerReviewDue}</small>
                          </>
                        )}
                      </td>
                      <td className="goal-progress">
                        {total === 0 ? (
                          <small>Not launched</small>
                        ) : (
                          <>
                            <div className="progress">
                              <i className={progress >= 100 ? 'done' : undefined} style={{ width: `${progress}%` }} />
                            </div>
                            <small>
                              {done} / {total} complete
                            </small>
                            {(cycle.pendingSelf || cycle.pendingManager) && (
                              <small>
                                {cycle.pendingSelf || 0} self · {cycle.pendingManager || 0} manager pending
                              </small>
                            )}
                          </>
                        )}
                      </td>
                      <td>
                        {cycle.goalCount || 0} goal{cycle.goalCount === 1 ? '' : 's'}
                        {typeof cycle.goalProgress === 'number' && (
                          <>
                            <br />
                            <small>{cycle.goalProgress}% average</small>
                          </>
                        )}
                      </td>
                      <td>
                        {typeof cycle.averageRating === 'number' ? (
                          <span className="rating">{cycle.averageRating} / 5</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className={`badge b-${cycle.status}`}>
                          {CYCLE_STATUS_LABELS[cycle.status]}
                        </span>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {cycle.status !== 'closed' && (
                          <button className="btn ghost sm" onClick={() => openEdit(cycle)}>
                            Edit
                          </button>
                        )}{' '}
                        {cycle.status === 'draft' && (
                          <button className="btn ghost sm" onClick={() => setStatus(cycle, 'active')}>
                            Activate
                          </button>
                        )}{' '}
                        {cycle.status === 'active' && (
                          <button className="btn ghost sm" onClick={() => launch(cycle)}>
                            Launch reviews
                          </button>
                        )}{' '}
                        {cycle.status === 'active' && (
                          <button className="btn ghost sm" onClick={() => setStatus(cycle, 'closed')}>
                            Close
                          </button>
                        )}{' '}
                        {cycle.status === 'draft' && (
                          <button className="btn ghost sm" onClick={() => remove(cycle)}>
                            Delete
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal title={form._id ? 'Edit review cycle' : 'New review cycle'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Cycle name">
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </Field>
              <Field label="Type">
                <select
                  value={form.type}
                  onChange={(event) => setForm({ ...form, type: event.target.value as CycleType })}
                >
                  {(Object.keys(CYCLE_TYPE_LABELS) as CycleType[]).map((key) => (
                    <option key={key} value={key}>
                      {CYCLE_TYPE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Start date">
                <input
                  required
                  type="date"
                  value={form.startDate}
                  onChange={(event) => setForm({ ...form, startDate: event.target.value })}
                />
              </Field>
              <Field label="End date">
                <input
                  required
                  type="date"
                  value={form.endDate}
                  onChange={(event) => setForm({ ...form, endDate: event.target.value })}
                />
              </Field>
              <Field label="Self review due">
                <input
                  type="date"
                  value={form.selfReviewDue}
                  onChange={(event) => setForm({ ...form, selfReviewDue: event.target.value })}
                />
              </Field>
              <Field label="Manager review due">
                <input
                  type="date"
                  value={form.managerReviewDue}
                  onChange={(event) => setForm({ ...form, managerReviewDue: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Description">
              <textarea
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <p className="perf-note">
              New cycles start as a draft. Activate the cycle, then launch reviews for employees.
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : form._id ? 'Save changes' : 'Create cycle'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
