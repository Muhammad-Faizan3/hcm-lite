'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import { useAuth } from '@/components/AuthProvider';
import api, { errMsg } from '@/lib/client/api';
import type {
  CyclesData,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  GoalsData,
  PerformanceGoalRecord,
  PersonLite,
  ReviewCycleRecord,
} from '@/lib/client/types';
import {
  GOAL_CATEGORY_LABELS,
  GOAL_HEALTH_LABELS,
  GOAL_PRIORITY_LABELS,
  GOAL_STATUS_LABELS,
  canManagePerformanceRole,
  canReviewPerformanceRole,
} from '@/lib/client/types';

interface GoalForm {
  _id?: string;
  employee: string;
  title: string;
  category: GoalCategory;
  priority: GoalPriority;
  weight: string;
  target: string;
  dueDate: string;
  cycle: string;
  progress: string;
  description: string;
}

const blank: GoalForm = {
  employee: '',
  title: '',
  category: 'okr',
  priority: 'medium',
  weight: '20',
  target: '',
  dueDate: '',
  cycle: '',
  progress: '0',
  description: '',
};

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};

const personName = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

const cycleName = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

export default function PerformancePage() {
  const { user } = useAuth();
  const [data, setData] = useState<GoalsData>({
    items: [],
    summary: {
      total: 0,
      completed: 0,
      inProgress: 0,
      notStarted: 0,
      overdue: 0,
      atRisk: 0,
      averageProgress: 0,
    },
  });
  const [cycles, setCycles] = useState<ReviewCycleRecord[]>([]);
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [status, setStatus] = useState('all');
  const [cycleFilter, setCycleFilter] = useState('all');
  const [form, setForm] = useState<GoalForm | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const canManage = user ? canManagePerformanceRole(user.role) : false;
  const canReview = user ? canReviewPerformanceRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const response = await api.get<GoalsData>('/performance/goals', {
        params: {
          status,
          cycle: cycleFilter,
        },
      });
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [status, cycleFilter, say]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .get<CyclesData>('/performance/cycles')
      .then((response) => setCycles(response.data.items))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!canReview) return;
    api
      .get<PersonLite[]>('/users/directory')
      .then((response) => setPeople(response.data))
      .catch(() => undefined);
  }, [canReview]);

  const openCreate = () => {
    setError('');
    const activeCycle = cycles.find((cycle) => cycle.status === 'active');
    setForm({ ...blank, cycle: activeCycle?._id || '', employee: user?._id || '' });
  };

  const openEdit = (goal: PerformanceGoalRecord) => {
    setError('');
    setForm({
      _id: goal._id,
      employee: refId(goal.employee),
      title: goal.title,
      category: goal.category,
      priority: goal.priority,
      weight: String(goal.weight ?? 0),
      target: goal.target || '',
      dueDate: goal.dueDate || '',
      cycle: refId(goal.cycle),
      progress: String(goal.progress ?? 0),
      description: goal.description || '',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        employee: form.employee || undefined,
        title: form.title,
        category: form.category,
        priority: form.priority,
        weight: Number(form.weight) || 0,
        target: form.target,
        dueDate: form.dueDate,
        cycle: form.cycle || undefined,
        progress: Number(form.progress) || 0,
        description: form.description,
      };
      if (form._id) await api.put(`/performance/goals/${form._id}`, payload);
      else await api.post('/performance/goals', payload);
      say(form._id ? 'Goal updated' : 'Goal created');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (goal: PerformanceGoalRecord) => {
    if (!window.confirm(`Delete the goal "${goal.title}"?`)) return;
    try {
      await api.delete(`/performance/goals/${goal._id}`);
      say('Goal deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  const cycleOptions = (cycles || []).filter((cycle) => cycle.status !== 'closed');
  const assignablePeople = canManage
    ? people
    : people.filter((person) => person._id === user?._id || refId(person.manager) === user?._id);

  return (
    <>
      <div className="row">
        <div>
          <h1>Performance</h1>
          <p className="sub" style={{ margin: 0 }}>
            Set goals, track progress and keep appraisal evidence in one place.
          </p>
        </div>
        <div className="sp" />
        <button className="btn" onClick={openCreate}>
          New goal
        </button>
      </div>

      <div className="perf-tabs">
        <Link className="btn ghost sm" href="/performance/reviews">
          Reviews
        </Link>
        {canManage && (
          <Link className="btn ghost sm" href="/performance/cycles">
            Review cycles
          </Link>
        )}
      </div>

      <div className="grid">
        <Stat label="Goals" value={data.summary.total} />
        <Stat label="In progress" value={data.summary.inProgress} tone="warn" />
        <Stat label="Completed" value={data.summary.completed} tone="ok" />
        <Stat
          label="Overdue"
          value={data.summary.overdue}
          tone={data.summary.overdue > 0 ? 'bad' : ''}
          hint={data.summary.atRisk > 0 ? `${data.summary.atRisk} at risk` : undefined}
        />
        <Stat label="Average progress" value={`${data.summary.averageProgress}%`} />
      </div>

      <div className="row">
        <label className="inline-filter">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {(Object.keys(GOAL_STATUS_LABELS) as GoalStatus[]).map((key) => (
              <option key={key} value={key}>
                {GOAL_STATUS_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-filter">
          Cycle
          <select value={cycleFilter} onChange={(event) => setCycleFilter(event.target.value)}>
            <option value="all">All cycles</option>
            {cycles.map((cycle) => (
              <option key={cycle._id} value={cycle._id}>
                {cycle.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="card">
        {data.items.length === 0 ? (
          <Empty>No goals match your filters yet.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Goal</th>
                  <th>Weight</th>
                  <th>Progress</th>
                  <th>Status</th>
                  <th>Due</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((goal) => (
                  <tr key={goal._id}>
                    <td>
                      <b>{personName(goal.employee)}</b>
                      {typeof goal.employee === 'object' && goal.employee.designation && (
                        <>
                          <br />
                          <small>{goal.employee.designation}</small>
                        </>
                      )}
                    </td>
                    <td className="goal-cell">
                      <b>{goal.title}</b>
                      <small>
                        {GOAL_CATEGORY_LABELS[goal.category]} · {GOAL_PRIORITY_LABELS[goal.priority]}
                        {goal.target ? ` · ${goal.target}` : ''}
                      </small>
                      {goal.cycle && (
                        <small>
                          Cycle: {cycleName(goal.cycle)}
                        </small>
                      )}
                    </td>
                    <td>{goal.weight}%</td>
                    <td className="goal-progress">
                      <div className="progress">
                        <i
                          className={goal.progress >= 100 ? 'done' : undefined}
                          style={{ width: `${goal.progress}%` }}
                        />
                      </div>
                      <small>{goal.progress}%</small>
                    </td>
                    <td>
                      <span className={`badge b-${goal.status}`}>{GOAL_STATUS_LABELS[goal.status]}</span>
                      {goal.health && goal.health !== 'done' && goal.health !== 'on_track' && (
                        <>
                          {' '}
                          <span className={`badge b-${goal.health}`}>
                            {GOAL_HEALTH_LABELS[goal.health]}
                          </span>
                        </>
                      )}
                    </td>
                    <td>{goal.dueDate || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button className="btn ghost sm" onClick={() => openEdit(goal)}>
                        Edit
                      </button>{' '}
                      <button className="btn ghost sm" onClick={() => remove(goal)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal title={form._id ? 'Edit goal' : 'New goal'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              {canReview && (
                <Field label="Employee">
                  <select
                    value={form.employee}
                    onChange={(event) => setForm({ ...form, employee: event.target.value })}
                  >
                    <option value={user?._id || ''}>{user?.name || 'Me'}</option>
                    {assignablePeople
                      .filter((person) => person._id !== user?._id)
                      .map((person) => (
                        <option key={person._id} value={person._id}>
                          {person.name}
                          {person.designation ? ` — ${person.designation}` : ''}
                        </option>
                      ))}
                  </select>
                </Field>
              )}
              <Field label="Goal title">
                <input
                  required
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                />
              </Field>
              <Field label="Category">
                <select
                  value={form.category}
                  onChange={(event) => setForm({ ...form, category: event.target.value as GoalCategory })}
                >
                  {(Object.keys(GOAL_CATEGORY_LABELS) as GoalCategory[]).map((key) => (
                    <option key={key} value={key}>
                      {GOAL_CATEGORY_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Priority">
                <select
                  value={form.priority}
                  onChange={(event) => setForm({ ...form, priority: event.target.value as GoalPriority })}
                >
                  {(Object.keys(GOAL_PRIORITY_LABELS) as GoalPriority[]).map((key) => (
                    <option key={key} value={key}>
                      {GOAL_PRIORITY_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Weight (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.weight}
                  onChange={(event) => setForm({ ...form, weight: event.target.value })}
                />
              </Field>
              <Field label="Review cycle">
                <select
                  value={form.cycle}
                  onChange={(event) => setForm({ ...form, cycle: event.target.value })}
                >
                  <option value="">No cycle</option>
                  {cycleOptions.map((cycle) => (
                    <option key={cycle._id} value={cycle._id}>
                      {cycle.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Due date">
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(event) => setForm({ ...form, dueDate: event.target.value })}
                />
              </Field>
              <Field label="Progress (%)">
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.progress}
                  onChange={(event) => setForm({ ...form, progress: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Target / success measure">
              <input
                value={form.target}
                placeholder="What does success look like?"
                onChange={(event) => setForm({ ...form, target: event.target.value })}
              />
            </Field>
            <Field label="Description">
              <textarea
                rows={3}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <p className="perf-note">
              Progress is saved with the goal. Reaching 100% marks it complete; lower it to reopen.
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : form._id ? 'Save changes' : 'Create goal'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
