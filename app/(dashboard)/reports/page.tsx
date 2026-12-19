'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Stat } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type { NameCount, ReportsData } from '@/lib/client/types';

const monthOptions = [3, 6, 12, 24];

const maxOf = (values: number[]): number => Math.max(1, ...values);
const label = (value: string): string => value.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

function Bars<T extends { month: string }>({
  title,
  rows,
  value,
  caption,
  tone,
}: {
  title: string;
  rows: T[];
  value: keyof T;
  caption?: (row: T) => string;
  tone?: string;
}) {
  const max = maxOf(rows.map((row) => Number(row[value] ?? 0)));
  return (
    <div className="card">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <div className="empty">No data in this period.</div>
      ) : (
        <div className="bars">
          {rows.map((row) => (
            <div className="bar" key={String(row.month)}>
              <b>{String(row[value] ?? 0)}</b>
              <div
                style={{
                  height: `${(Number(row[value] ?? 0) / max) * 100}%`,
                  ...(tone ? { background: tone } : {}),
                }}
              />
              <span>{row.month.slice(2)}</span>
              {caption && <small>{caption(row)}</small>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: NameCount[] }) {
  const max = maxOf(rows.map((row) => row.count));
  return (
    <div className="card">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <div className="empty">No data to show.</div>
      ) : (
        rows.map((row) => (
          <div className="hbar" key={row.name}>
            <span>{label(row.name)}</span>
            <div style={{ width: `${(row.count / max) * 60}%` }} />
            <b>{row.count}</b>
          </div>
        ))
      )}
    </div>
  );
}

export default function ReportsPage() {
  const [months, setMonths] = useState(6);
  const [data, setData] = useState<ReportsData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get<ReportsData>(`/reports?months=${months}`);
      setData(response.data);
    } catch (loadError) {
      setError(errMsg(loadError));
    } finally {
      setLoading(false);
    }
  }, [months]);

  useEffect(() => {
    void load();
  }, [load]);

  const sections = data?.sections;
  const payrollTotal = sections?.payroll.reduce((sum, row) => sum + row.net, 0) || 0;
  const attendanceDays = sections?.attendance.reduce((sum, row) => sum + row.days, 0) || 0;
  const leaveDays = sections?.leave.reduce((sum, row) => sum + row.days, 0) || 0;

  return (
    <>
      <div className="row">
        <div>
          <h1>Reports &amp; analytics</h1>
          <p className="sub" style={{ margin: 0 }}>
            {data?.scope === 'organization'
              ? 'Organization-wide snapshots. Read-only.'
              : 'Your own data, scoped to this account. Read-only.'}
          </p>
        </div>
        <div className="sp" />
        <label className="inline-filter">
          Period
          <select value={months} onChange={(event) => setMonths(Number(event.target.value))}>
            {monthOptions.map((option) => (
              <option key={option} value={option}>Last {option} months</option>
            ))}
          </select>
        </label>
        <button className="btn ghost sm" onClick={() => void load()} disabled={loading}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <Alert msg={error} />
      {!data && !error && <div className="empty">Loading reports…</div>}
      {data && sections && (
        <>
          <div className="grid">
            {sections.headcount && (
              <>
                <Stat label="Employees" value={sections.headcount.total} hint={`${sections.headcount.active} active`} />
                <Stat
                  label="Departments"
                  value={sections.headcount.byDepartment.length}
                  hint={sections.headcount.byDepartment[0]?.name || '—'}
                />
              </>
            )}
            <Stat label="Attendance days" value={attendanceDays} hint={data.months[0] ? `since ${data.months[0]}` : ''} />
            <Stat label="Approved leave days" value={leaveDays} />
            <Stat
              label={data.access.payroll ? 'Net payroll' : 'Your net pay'}
              value={money(payrollTotal)}
              hint={`${sections.payroll.filter((row) => row.count > 0).length} months`}
            />
            {sections.recruitment && (
              <Stat label="Open roles" value={sections.recruitment.open} hint={`${sections.recruitment.candidates} candidates`} />
            )}
            <Stat
              label="Goals completed"
              value={sections.performance.completedGoals}
              hint={`${sections.performance.goals} total goals`}
              tone="ok"
            />
            <Stat
              label="Training completed"
              value={sections.training.completed}
              hint={`${sections.training.enrollments} enrollments`}
            />
          </div>

          <div className="two">
            <Bars
              title="Attendance by month"
              rows={sections.attendance}
              value="days"
              caption={(row) => `${row.late} late`}
            />
            <Bars
              title="Approved leave days by month"
              rows={sections.leave}
              value="days"
              caption={(row) => `${row.requests} requests`}
              tone="linear-gradient(180deg,#c79a5b,#9a7248)"
            />
          </div>

          <div className="two">
            <Bars
              title={data.access.payroll ? 'Net payroll by month' : 'Your net pay by month'}
              rows={sections.payroll}
              value="net"
              caption={(row) => `${row.count} paid`}
              tone="linear-gradient(180deg,#4a9b7f,#2f7d63)"
            />
            <Bars
              title="Hours logged by month"
              rows={sections.attendance}
              value="hours"
              caption={(row) => `${row.days} days`}
            />
          </div>

          {sections.headcount && (
            <div className="two">
              <Breakdown title="Headcount by department" rows={sections.headcount.byDepartment} />
              <Breakdown title="Employees by status" rows={sections.headcount.byStatus} />
            </div>
          )}

          {sections.recruitment && (
            <div className="two">
              <Breakdown title="Candidates by stage" rows={sections.recruitment.byStage} />
              <Breakdown title="Training by category" rows={sections.training.byCategory} />
            </div>
          )}

          <div className="two">
            <div className="card">
              <h2>Performance</h2>
              <dl className="kv">
                <dt>Goals</dt><dd>{sections.performance.goals}</dd>
                <dt>Completed goals</dt><dd>{sections.performance.completedGoals}</dd>
                <dt>Average progress</dt><dd>{sections.performance.averageProgress}%</dd>
                <dt>Reviews</dt><dd>{sections.performance.reviews}</dd>
                <dt>Completed reviews</dt><dd>{sections.performance.completedReviews}</dd>
                <dt>Average rating</dt><dd>{sections.performance.averageRating || '—'}</dd>
              </dl>
            </div>
            <div className="card">
              <h2>Training</h2>
              <dl className="kv">
                <dt>Programs</dt><dd>{sections.training.programs}</dd>
                <dt>Published</dt><dd>{sections.training.published}</dd>
                <dt>Enrollments</dt><dd>{sections.training.enrollments}</dd>
                <dt>Completed</dt><dd>{sections.training.completed}</dd>
                <dt>Average score</dt><dd>{sections.training.averageScore || '—'}</dd>
              </dl>
            </div>
          </div>
        </>
      )}
    </>
  );
}
