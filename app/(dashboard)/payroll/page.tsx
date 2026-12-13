'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Empty, Toast, useToast } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type { PayrollRecord } from '@/lib/client/types';

const thisMonth = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

async function downloadPdf(p: PayrollRecord, say: (msg: string, kind?: 'ok' | 'err') => void): Promise<void> {
  try {
    const response = await api.get(`/payroll/${p._id}/pdf`, { responseType: 'blob' });
    const url = URL.createObjectURL(response.data as Blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `payslip-${p.month}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  } catch {
    say('Could not download the payslip', 'err');
  }
}

interface PayrollRunResult {
  month: string;
  count: number;
}

export default function PayrollPage() {
  const { user } = useAuth();
  const staff = user?.role !== 'employee';
  const [mine, setMine] = useState<PayrollRecord[]>([]);
  const [all, setAll] = useState<PayrollRecord[]>([]);
  const [month, setMonth] = useState(thisMonth());
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const load = useCallback(() => {
    api
      .get<PayrollRecord[]>('/payroll/mine')
      .then((response) => setMine(response.data))
      .catch((error) => say(errMsg(error), 'err'));
    if (staff) {
      api
        .get<PayrollRecord[]>('/payroll', { params: { month } })
        .then((response) => setAll(response.data))
        .catch((error) => say(errMsg(error), 'err'));
    }
  }, [staff, month, say]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) return null;

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await api.post<PayrollRunResult>('/payroll/run', { month });
      say(`Payroll for ${data.month}: ${data.count} payslips generated`);
      load();
    } catch (error) {
      say(errMsg(error), 'err');
    }
    setBusy(false);
  };

  return (
    <>
      <h1>Payslips{staff ? ' & payroll' : ''}</h1>
      <p className="sub">Download your payslips as PDF.</p>
      {staff && (
        <div className="card">
          <h2>Run monthly payroll</h2>
          <div className="row">
            <input type="month" value={month} max={thisMonth()} onChange={(event) => setMonth(event.target.value)} />
            <button className="btn" onClick={run} disabled={busy}>
              {busy ? 'Running…' : `Generate payroll for ${month}`}
            </button>
            <small>Running it again for the same month replaces that month’s payslips with current data.</small>
          </div>
          <div className="scroll">
            {all.length === 0 ? (
              <Empty>No payslips for {month} yet.</Empty>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Present</th>
                    <th>Unpaid days</th>
                    <th>Gross</th>
                    <th>Deductions</th>
                    <th>Net</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {all.map((p) => (
                    <tr key={p._id}>
                      <td>
                        {p.user?.name}
                        <br />
                        <small>{p.user?.department}</small>
                      </td>
                      <td>{p.presentDays}</td>
                      <td>{p.unpaidDays}</td>
                      <td>{money(p.gross)}</td>
                      <td>{money(p.deductions + p.unpaidDeduction)}</td>
                      <td>
                        <b>{money(p.net)}</b>
                      </td>
                      <td>
                        <button className="btn ghost sm" onClick={() => downloadPdf(p, say)}>
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={5}>
                      <b>Total net</b>
                    </td>
                    <td colSpan={2}>
                      <b>{money(all.reduce((sum, p) => sum + p.net, 0))}</b>
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </div>
      )}
      <div className="card scroll">
        <h2>My payslips</h2>
        {mine.length === 0 ? (
          <Empty>No payslips yet. They appear here after payroll is run.</Empty>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Month</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net pay</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {mine.map((p) => (
                <tr key={p._id}>
                  <td>{p.month}</td>
                  <td>{money(p.gross)}</td>
                  <td>{money(p.deductions + p.unpaidDeduction)}</td>
                  <td>
                    <b>{money(p.net)}</b>
                  </td>
                  <td>
                    <button className="btn ghost sm" onClick={() => downloadPdf(p, say)}>
                      Download PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Toast t={toast} />
    </>
  );
}
