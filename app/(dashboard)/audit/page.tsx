'use client';

import { useEffect, useState } from 'react';
import { Badge, Empty } from '@/components/ui';
import api, { dt } from '@/lib/client/api';
import type { AuditRecord } from '@/lib/client/types';

export default function AuditPage() {
  const [rows, setRows] = useState<AuditRecord[]>([]);
  const [q, setQ] = useState('');

  useEffect(() => {
    const id = setTimeout(() => {
      api
        .get<AuditRecord[]>('/audit', { params: { q } })
        .then((response) => setRows(response.data))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <>
      <div className="row">
        <div>
          <h1>Audit log</h1>
          <p className="sub" style={{ margin: 0 }}>
            Who did what, most recent first.
          </p>
        </div>
        <div className="sp" />
        <input placeholder="Search the log" value={q} onChange={(event) => setQ(event.target.value)} />
      </div>
      <div className="card scroll">
        {rows.length === 0 ? (
          <Empty>No log entries found.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>User</th>
                <th>Action</th>
                <th>Item</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row._id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{dt(row.createdAt)}</td>
                  <td>
                    {row.actorName} <Badge v={row.role || 'employee'} />
                  </td>
                  <td>
                    <b>{row.action}</b>
                  </td>
                  <td>{row.entity}</td>
                  <td>{row.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
