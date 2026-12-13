'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Badge, Empty, Toast, useToast } from '@/components/ui';
import api, { errMsg, today, tm } from '@/lib/client/api';
import type { AttendanceRecord } from '@/lib/client/types';

function AttendanceTable({ rows, showUser }: { rows: AttendanceRecord[]; showUser?: boolean }) {
  if (rows.length === 0) return <Empty>No attendance records.</Empty>;
  return (
    <table>
      <thead>
        <tr>
          {showUser && <th>Employee</th>}
          <th>Date</th>
          <th>Check in</th>
          <th>Check out</th>
          <th>Hours</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((record) => (
          <tr key={record._id}>
            {showUser && (
              <td>
                {record.user?.name}
                <br />
                <small>{record.user?.department}</small>
              </td>
            )}
            <td>{record.date}</td>
            <td>{tm(record.checkIn)}</td>
            <td>{tm(record.checkOut)}</td>
            <td>{record.hours || '—'}</td>
            <td>
              <Badge v={record.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function AttendancePage() {
  const { user } = useAuth();
  const staff = user?.role !== 'employee';
  const [tab, setTab] = useState<'mine' | 'all'>('mine');
  const [mine, setMine] = useState<AttendanceRecord[]>([]);
  const [all, setAll] = useState<AttendanceRecord[]>([]);
  const [date, setDate] = useState(today());
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const loadMine = useCallback(
    () =>
      api
        .get<AttendanceRecord[]>('/attendance/mine')
        .then((response) => setMine(response.data))
        .catch((error) => say(errMsg(error), 'err')),
    [say],
  );

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  useEffect(() => {
    if (tab !== 'all') return;
    api
      .get<AttendanceRecord[]>('/attendance', { params: { date } })
      .then((response) => setAll(response.data))
      .catch((error) => say(errMsg(error), 'err'));
  }, [tab, date, say]);

  if (!user) return null;

  const todayRecord = mine.find((record) => record.date === today());

  const act = async (path: 'check-in' | 'check-out', message: string) => {
    setBusy(true);
    try {
      await api.post(`/attendance/${path}`);
      say(message);
      await loadMine();
    } catch (error) {
      say(errMsg(error), 'err');
    }
    setBusy(false);
  };

  return (
    <>
      <h1>Attendance</h1>
      <p className="sub">Check in when you start and check out when you finish.</p>
      <div className="card row" style={{ marginBottom: 18 }}>
        <div>
          <b>Today, {today()}</b>
          <br />
          <span className="sub">
            {!todayRecord
              ? 'Not checked in yet'
              : todayRecord.checkOut
                ? `Done: ${tm(todayRecord.checkIn)} to ${tm(todayRecord.checkOut)} (${todayRecord.hours}h)`
                : `Checked in at ${tm(todayRecord.checkIn)}${todayRecord.status === 'late' ? ' (late)' : ''}`}
          </span>
        </div>
        <div className="sp" />
        <button className="btn" disabled={busy || !!todayRecord} onClick={() => act('check-in', 'Checked in')}>
          Check in
        </button>
        <button
          className="btn ghost"
          disabled={busy || !todayRecord || !!todayRecord?.checkOut}
          onClick={() => act('check-out', 'Checked out')}
        >
          Check out
        </button>
      </div>
      {staff && (
        <div className="row">
          <button className={`btn ${tab === 'mine' ? '' : 'ghost'}`} onClick={() => setTab('mine')}>
            My records
          </button>
          <button className={`btn ${tab === 'all' ? '' : 'ghost'}`} onClick={() => setTab('all')}>
            Everyone
          </button>
          {tab === 'all' && <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />}
        </div>
      )}
      <div className="card scroll">{tab === 'mine' ? <AttendanceTable rows={mine} /> : <AttendanceTable rows={all} showUser />}</div>
      <Toast t={toast} />
    </>
  );
}
