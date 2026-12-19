'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Empty, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type {
  DocumentExpiryData,
  DocumentExpiryItem,
  DocumentExpiryStatus,
  DocumentKind,
} from '@/lib/client/types';
import { DOCUMENT_EXPIRY_LABELS, canManageHrRole } from '@/lib/client/types';

const DOCUMENT_LABELS: Record<DocumentKind, string> = {
  cnic: 'CNIC',
  photograph: 'Photograph',
  certificates: 'Certificate',
  experience: 'Experience',
  cv: 'CV',
};

const dateLabel = (value?: string): string =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString() : '—';

const daysLabel = (days: number | null): string => {
  if (days === null) return '—';
  if (days < 0) return `${Math.abs(days)} days overdue`;
  if (days === 0) return 'Today';
  return `${days} days left`;
};

export default function DocumentExpiryPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DocumentExpiryData>({
    items: [],
    summary: { tracked: 0, valid: 0, expiring: 0, expired: 0, alerts: 0 },
    alertDays: 30,
    canManage: false,
  });
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const canManage = user ? canManageHrRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (status !== 'all') params.set('status', status);
      if (search.trim()) params.set('q', search.trim());
      const response = await api.get<DocumentExpiryData>(`/documents/expiry?${params.toString()}`);
      setData(response.data);
    } catch (error) {
      say(errMsg(error), 'err');
    }
  }, [status, search, say]);

  useEffect(() => {
    void load();
  }, [load]);

  const sendReminders = async () => {
    setBusy(true);
    try {
      const response = await api.post<{ sent: number; skipped: number }>('/documents/expiry/notify');
      say(`${response.data.sent} reminder(s) sent${response.data.skipped ? `, ${response.data.skipped} already sent` : ''}`);
    } catch (error) {
      say(errMsg(error), 'err');
    } finally {
      setBusy(false);
    }
  };

  const visible = data.items.filter((item) => {
    if (status !== 'all' && item.expiryStatus !== status) return false;
    const term = search.trim().toLowerCase();
    if (!term) return true;
    return `${item.employee.name} ${item.employee.empId || ''} ${item.name} ${item.kind}`
      .toLowerCase()
      .includes(term);
  });

  return (
    <>
      <div className="row">
        <div>
          <h1>Document alerts</h1>
          <p className="sub" style={{ margin: 0 }}>
            Documents expiring within {data.alertDays} days or already expired.
            {!canManage ? ' Showing your own documents.' : ''}
          </p>
        </div>
        <div className="sp" />
        {canManage && (
          <button className="btn" disabled={busy || data.summary.alerts === 0} onClick={sendReminders}>
            {busy ? 'Sending…' : 'Send reminders'}
          </button>
        )}
      </div>

      <div className="grid">
        <Stat label="Tracked documents" value={data.summary.tracked} />
        <Stat label="Expiring soon" value={data.summary.expiring} tone="warn" />
        <Stat label="Expired" value={data.summary.expired} tone="bad" />
        <Stat label="Valid" value={data.summary.valid} tone="ok" />
      </div>

      <section className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <input
            placeholder="Search employee or document…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            style={{ maxWidth: 280 }}
          />
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {(Object.keys(DOCUMENT_EXPIRY_LABELS) as DocumentExpiryStatus[])
              .filter((key) => key !== 'none')
              .map((key) => (
                <option key={key} value={key}>{DOCUMENT_EXPIRY_LABELS[key]}</option>
              ))}
          </select>
        </div>
        {visible.length === 0 ? (
          <Empty>No documents need attention.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Document</th>
                  <th>Type</th>
                  <th>Expiry date</th>
                  <th>Timing</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item: DocumentExpiryItem) => (
                  <tr key={item._id}>
                    <td className="goal-cell">
                      <b>{item.employee.name}</b>
                      <small>{[item.employee.department, item.employee.empId].filter(Boolean).join(' · ')}</small>
                    </td>
                    <td>{item.name}</td>
                    <td>{DOCUMENT_LABELS[item.kind]}</td>
                    <td>{dateLabel(item.expiryDate)}</td>
                    <td>{daysLabel(item.daysLeft)}</td>
                    <td>
                      <span className={`badge b-${item.expiryStatus}`}>
                        {DOCUMENT_EXPIRY_LABELS[item.expiryStatus]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Toast t={toast} />
    </>
  );
}
