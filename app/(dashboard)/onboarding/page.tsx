'use client';

import { useCallback, useEffect, useState } from 'react';
import { Empty, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type { OnboardingData, OnboardingItem, OnboardingProgress } from '@/lib/client/types';

interface ToggleResponse {
  user: { _id: string; name: string; empId?: string };
  onboarding: OnboardingItem['onboarding'];
  progress: OnboardingProgress;
}

export default function OnboardingPage() {
  const [data, setData] = useState<OnboardingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState('');
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    try {
      const response = await api.get<OnboardingData>('/onboarding');
      setData(response.data);
      if (response.data.scope === 'self' && response.data.items[0]) {
        setOpen({ [response.data.items[0].user._id]: true });
      }
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    } finally {
      setLoading(false);
    }
  }, [say]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleTask = async (userId: string, key: string, done: boolean) => {
    setSaving(`${userId}:${key}`);
    try {
      const response = await api.put<ToggleResponse>(`/onboarding/${userId}`, { key, done });
      setData((current) => {
        if (!current) return current;
        const items = current.items.map((item) =>
          item.user._id === userId
            ? { ...item, onboarding: response.data.onboarding, progress: response.data.progress }
            : item,
        );
        return {
          ...current,
          items,
          summary: {
            employees: items.length,
            completed: items.filter((item) => item.progress.total > 0 && item.progress.percent === 100).length,
            inProgress: items.filter((item) => item.progress.percent > 0 && item.progress.percent < 100).length,
            notStarted: items.filter((item) => item.progress.percent === 0).length,
            tasksDone: items.reduce((sum, item) => sum + item.progress.done, 0),
            tasksTotal: items.reduce((sum, item) => sum + item.progress.total, 0),
          },
        };
      });
      if (response.data.progress.total > 0 && response.data.progress.percent === 100) {
        say('Onboarding complete for this employee');
      }
    } catch (toggleError) {
      say(errMsg(toggleError), 'err');
    } finally {
      setSaving('');
    }
  };

  if (loading) return <div className="empty">Loading…</div>;
  if (!data) return <Empty>Onboarding data unavailable.</Empty>;

  const self = data.scope === 'self';

  return (
    <>
      <div className="row">
        <div>
          <h1>Onboarding</h1>
          <p className="sub" style={{ margin: 0 }}>
            {self
              ? 'Complete the checklist to finish setting up your employee profile.'
              : 'Track new hires through the standard onboarding checklist.'}
          </p>
        </div>
      </div>

      <div className="grid">
        <Stat label={self ? 'Your tasks' : 'New hires'} value={data.summary.employees} />
        <Stat label="Completed" value={data.summary.completed} tone="ok" />
        <Stat label="In progress" value={data.summary.inProgress} tone="warn" />
        <Stat label="Checklist items done" value={`${data.summary.tasksDone}/${data.summary.tasksTotal}`} />
      </div>

      {data.items.length === 0 ? (
        <Empty>
          {self
            ? 'Your onboarding checklist has not been created yet.'
            : 'No onboarding checklists yet. Hired candidates appear here automatically.'}
        </Empty>
      ) : (
        <div className="onb-list">
          {data.items.map((item) => {
            const expanded = open[item.user._id];
            return (
              <section className="card onb-item" key={item.user._id}>
                <button
                  type="button"
                  className="onb-head"
                  onClick={() => setOpen((current) => ({ ...current, [item.user._id]: !expanded }))}
                  aria-expanded={Boolean(expanded)}
                >
                  <div>
                    <b>{item.user.name}</b>
                    <small>
                      {[item.user.empId, item.user.designation, item.user.department].filter(Boolean).join(' · ') ||
                        item.user.email}
                    </small>
                  </div>
                  <div className="onb-progress">
                    <div className="progress" aria-label={`${item.progress.percent}% complete`}>
                      <i
                        className={item.progress.percent === 100 ? 'done' : undefined}
                        style={{ width: `${item.progress.percent}%` }}
                      />
                    </div>
                    <small>
                      {item.progress.done}/{item.progress.total} · {item.progress.percent}%
                    </small>
                  </div>
                  <span className="onb-chevron">{expanded ? '▾' : '▸'}</span>
                </button>
                {expanded && (
                  <ul className="checklist">
                    {item.onboarding.tasks.map((task) => (
                      <li key={task.key} className={task.done ? 'done' : undefined}>
                        <label>
                          <input
                            type="checkbox"
                            checked={task.done}
                            disabled={saving === `${item.user._id}:${task.key}`}
                            onChange={(event) => toggleTask(item.user._id, task.key, event.target.checked)}
                          />
                          <span>{task.label}</span>
                        </label>
                        {task.done && task.doneBy && <small>by {task.doneBy}</small>}
                      </li>
                    ))}
                  </ul>
                )}
                {item.onboarding.completedAt && <p className="onb-done">Checklist completed.</p>}
              </section>
            );
          })}
        </div>
      )}

      <Toast t={toast} />
    </>
  );
}
