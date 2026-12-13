'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Stat } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type { DashboardData } from '@/lib/client/types';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get<DashboardData>('/dashboard')
      .then((response) => setData(response.data))
      .catch((error) => setError(errMsg(error)));
  }, []);

  const summarize = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<{ summary: string }>('/ai/summary');
      setSummary(data.summary);
    } catch (error) {
      setSummary(errMsg(error));
    }
    setBusy(false);
  };

  if (error) return <Alert msg={error} />;
  if (!data || !user) return <div className="empty">Loading…</div>;

  const org = data.org;
  const mine = data.mine;
  const max = org ? Math.max(1, ...org.week.map((week) => week.present)) : 1;
  const departmentMax = org ? Math.max(1, ...org.byDepartment.map((department) => department.count)) : 1;

  return (
    <>
      <div className="row">
        <div>
          <h1>Hello, {user.name.split(' ')[0]}</h1>
          <p className="sub" style={{ margin: 0 }}>
            {new Date().toLocaleDateString([], { dateStyle: 'full' })}
          </p>
        </div>
        <div className="sp" />
        <button className="btn" onClick={summarize} disabled={busy}>
          {busy ? 'Summarizing…' : 'Summarize with AI'}
        </button>
      </div>
      {summary && (
        <div className="ai-box" style={{ marginBottom: 18 }}>
          {summary}
        </div>
      )}
      {org && (
        <>
          <div className="grid">
            <Stat label="Employees" value={org.totalEmployees} hint={`${org.roles.admin} admin · ${org.roles.hr} HR`} />
            <Stat label="Present today" value={org.presentToday} tone="ok" hint={`${org.lateToday} late`} />
            <Stat label="On leave" value={org.onLeaveToday} />
            <Stat label="Absent" value={org.absentToday} tone={org.absentToday ? 'bad' : ''} />
            <Stat
              label="Pending leave requests"
              value={org.pendingLeaves}
              tone={org.pendingLeaves ? 'warn' : ''}
              hint={<Link href="/leaves">Review</Link>}
            />
            <Stat
              label={org.lastPayroll ? `Payroll ${org.lastPayroll.month}` : 'Payroll'}
              value={org.lastPayroll ? money(org.lastPayroll.total) : '—'}
              hint={org.lastPayroll ? `${org.lastPayroll.count} payslips` : 'Not run yet'}
            />
          </div>
          <div className="two">
            <div className="card">
              <h2>Check-ins, last working days</h2>
              <div className="bars">
                {org.week.map((week) => (
                  <div className="bar" key={week.date}>
                    <b>{week.present}</b>
                    <div style={{ height: `${(week.present / max) * 100}%` }} />
                    {week.date.slice(5)}
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h2>Employees by department</h2>
              {org.byDepartment.map((department) => (
                <div className="hbar" key={department.name}>
                  <span>{department.name}</span>
                  <div style={{ width: `${(department.count / departmentMax) * 60}%` }} />
                  <b>{department.count}</b>
                </div>
              ))}
            </div>
          </div>
          <h2>Your own summary</h2>
        </>
      )}
      <div className="grid">
        <Stat
          label="Days present this month"
          value={mine.presentThisMonth}
          hint={`${mine.lateThisMonth} late · ${mine.hoursThisMonth}h`}
          tone="ok"
        />
        <Stat label="Annual leave left" value={mine.leaveBalance.annual} />
        <Stat label="Sick leave left" value={mine.leaveBalance.sick} />
        <Stat label="Casual leave left" value={mine.leaveBalance.casual} />
        <Stat label="Your pending requests" value={mine.pendingLeaves} />
        <Stat
          label={mine.lastPayslip ? `Net pay ${mine.lastPayslip.month}` : 'Net pay'}
          value={mine.lastPayslip ? money(mine.lastPayslip.net) : '—'}
        />
      </div>
      {!mine.checkedIn && (
        <div className="card">
          You haven’t checked in today. <Link href="/attendance">Go to Attendance</Link>
        </div>
      )}
    </>
  );
}
