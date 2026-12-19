'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/AuthProvider';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg } from '@/lib/client/api';
import type {
  PersonLite,
  RosterData,
  ShiftAssignmentRecord,
  ShiftRecord,
  ShiftsData,
} from '@/lib/client/types';
import { WEEKDAY_LABELS, canManageShiftsRole } from '@/lib/client/types';

interface ShiftForm {
  _id?: string;
  name: string;
  code: string;
  start: string;
  end: string;
  graceMinutes: string;
  weeklyOff: string;
  description: string;
  active: boolean;
}

interface AssignForm {
  employee: string;
  shift: string;
  effectiveFrom: string;
  effectiveTo: string;
  notes: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
const ymdLocal = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const parseYmd = (value: string) => new Date(`${value}T00:00:00`);
const shiftDays = (value: string, amount: number) => {
  const date = parseYmd(value);
  date.setDate(date.getDate() + amount);
  return ymdLocal(date);
};
const dayLabel = (value: string) => {
  const date = parseYmd(value);
  return `${WEEKDAY_LABELS[date.getDay()]} ${date.getDate()}`;
};
const dateLabel = (value?: string) => (value ? parseYmd(value).toLocaleDateString() : '—');
const refId = (value?: { _id?: string } | string | null): string =>
  typeof value === 'object' && value ? value._id || '' : typeof value === 'string' ? value : '';
const nameOf = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

const emptyShift: ShiftForm = {
  name: '', code: '', start: '09:00', end: '17:00', graceMinutes: '15',
  weeklyOff: '0', description: '', active: true,
};
const emptyAssign = (): AssignForm => ({
  employee: '', shift: '', effectiveFrom: ymdLocal(new Date()), effectiveTo: '', notes: '',
});

export default function ShiftsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ShiftsData>({
    items: [], assignments: [],
    stats: { shifts: 0, activeShifts: 0, assignments: 0, activeAssignments: 0 },
    canManage: false,
  });
  const [roster, setRoster] = useState<RosterData>({
    from: '', to: '', days: [], rows: [], departments: [], canManage: false,
  });
  const [anchor, setAnchor] = useState(() => ymdLocal(new Date()));
  const [department, setDepartment] = useState('all');
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [form, setForm] = useState<ShiftForm | null>(null);
  const [assignForm, setAssignForm] = useState<AssignForm | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const canManage = user ? canManageShiftsRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const response = await api.get<ShiftsData>('/shifts');
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [say]);

  const loadRoster = useCallback(async () => {
    try {
      const params = new URLSearchParams({ from: anchor });
      if (department !== 'all') params.set('department', department);
      const response = await api.get<RosterData>(`/shifts/roster?${params.toString()}`);
      setRoster(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [anchor, department, say]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadRoster(); }, [loadRoster]);
  useEffect(() => {
    if (!canManage) return;
    api.get<PersonLite[]>('/users/directory').then((res) => setPeople(res.data)).catch(() => undefined);
  }, [canManage]);

  const openShift = (shift?: ShiftRecord) => {
    setError('');
    setForm(shift ? {
      _id: shift._id, name: shift.name, code: shift.code, start: shift.start, end: shift.end,
      graceMinutes: String(shift.graceMinutes), weeklyOff: String(shift.weeklyOff),
      description: shift.description || '', active: shift.active,
    } : { ...emptyShift });
  };

  const saveShift = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError(''); setBusy(true);
    try {
      const payload = { ...form, graceMinutes: Number(form.graceMinutes), weeklyOff: Number(form.weeklyOff) };
      if (form._id) await api.put(`/shifts/${form._id}`, payload);
      else await api.post('/shifts', payload);
      say(form._id ? 'Shift updated' : 'Shift created');
      setForm(null);
      await Promise.all([load(), loadRoster()]);
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally { setBusy(false); }
  };

  const removeShift = async (shift: ShiftRecord) => {
    if (!window.confirm(`Delete shift ${shift.code}?`)) return;
    try {
      await api.delete(`/shifts/${shift._id}`);
      say('Shift deleted');
      await Promise.all([load(), loadRoster()]);
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const saveAssignment = async (event: FormEvent) => {
    event.preventDefault();
    if (!assignForm) return;
    setError(''); setBusy(true);
    try {
      await api.post('/shifts/assignments', {
        ...assignForm,
        effectiveTo: assignForm.effectiveTo || null,
      });
      say('Shift assigned');
      setAssignForm(null);
      await Promise.all([load(), loadRoster()]);
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally { setBusy(false); }
  };

  const removeAssignment = async (assignment: ShiftAssignmentRecord) => {
    if (!window.confirm('Remove this shift assignment?')) return;
    try {
      await api.delete(`/shifts/assignments/${assignment._id}`);
      say('Assignment removed');
      await Promise.all([load(), loadRoster()]);
    } catch (e) { say(errMsg(e), 'err'); }
  };

  return (
    <>
      <div className="row">
        <div>
          <h1>Shifts &amp; roster</h1>
          <p className="sub" style={{ margin: 0 }}>
            {canManage ? 'Manage shifts, assignments and the weekly roster.' : 'Your shift schedule.'}
          </p>
        </div>
        <div className="sp" />
        {canManage && <button className="btn ghost" onClick={() => openShift()}>New shift</button>}{' '}
        {canManage && <button className="btn" onClick={() => { setError(''); setAssignForm(emptyAssign()); }}>Assign shift</button>}
      </div>

      <div className="grid">
        <Stat label="Shifts" value={data.stats.shifts} />
        <Stat label="Active shifts" value={data.stats.activeShifts} tone="ok" />
        <Stat label="Assignments" value={data.stats.assignments} />
        <Stat label="Active assignments" value={data.stats.activeAssignments} tone="warn" />
      </div>

      <section className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Weekly roster</h2>
          <div className="sp" />
          <button className="btn ghost sm" onClick={() => setAnchor(shiftDays(anchor, -7))}>← Previous</button>
          <button className="btn ghost sm" onClick={() => setAnchor(ymdLocal(new Date()))}>This week</button>
          <button className="btn ghost sm" onClick={() => setAnchor(shiftDays(anchor, 7))}>Next →</button>
          {canManage && (
            <select value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="all">All departments</option>
              {roster.departments.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          )}
        </div>
        {roster.rows.length === 0 ? (
          <Empty>No schedule to show for this week.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  {roster.days.map((day) => <th key={day}>{dayLabel(day)}</th>)}
                </tr>
              </thead>
              <tbody>
                {roster.rows.map((row) => (
                  <tr key={row.employee._id}>
                    <td className="goal-cell">
                      <b>{row.employee.name}</b>
                      <small>{row.employee.department || '—'}</small>
                    </td>
                    {row.cells.map((cell, index) => (
                      <td key={roster.days[index]}>
                        {!cell ? <span className="sub">—</span> : (
                          <>
                            <span className="badge b-assigned">{cell.code}</span>{' '}
                            {cell.off && <span className="badge b-maintenance">Off</span>}
                            <small>{cell.start}–{cell.end}</small>
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Shifts</h2>
        {data.items.length === 0 ? <Empty>No shifts configured.</Empty> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Code</th><th>Name</th><th>Timing</th><th>Weekly off</th><th>Status</th><th /></tr></thead>
              <tbody>
                {data.items.map((shift) => (
                  <tr key={shift._id}>
                    <td><b>{shift.code}</b></td>
                    <td className="goal-cell"><b>{shift.name}</b><small>{shift.description || '—'}</small></td>
                    <td>{shift.start}–{shift.end} <small>(grace {shift.graceMinutes}m)</small></td>
                    <td>{WEEKDAY_LABELS[shift.weeklyOff]}</td>
                    <td><span className={`badge ${shift.active ? 'b-available' : 'b-retired'}`}>{shift.active ? 'Active' : 'Inactive'}</span></td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {canManage && <button className="btn ghost sm" onClick={() => openShift(shift)}>Edit</button>}{' '}
                      {canManage && <button className="btn ghost sm" onClick={() => removeShift(shift)}>Delete</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Assignments</h2>
        {data.assignments.length === 0 ? <Empty>No shift assignments yet.</Empty> : (
          <div className="scroll">
            <table>
              <thead><tr><th>Employee</th><th>Shift</th><th>From</th><th>To</th><th>Notes</th><th /></tr></thead>
              <tbody>
                {data.assignments.map((assignment) => (
                  <tr key={assignment._id}>
                    <td>{nameOf(assignment.employee)}</td>
                    <td>{typeof assignment.shift === 'object' ? `${assignment.shift.code} · ${assignment.shift.name}` : '—'}</td>
                    <td>{dateLabel(assignment.effectiveFrom)}</td>
                    <td>{assignment.effectiveTo ? dateLabel(assignment.effectiveTo) : 'Ongoing'}</td>
                    <td>{assignment.notes || '—'}</td>
                    <td>
                      {canManage && <button className="btn ghost sm" onClick={() => removeAssignment(assignment)}>Remove</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal title={form._id ? 'Edit shift' : 'New shift'} onClose={() => setForm(null)}>
          <form onSubmit={saveShift}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Name"><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
              <Field label="Code"><input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} /></Field>
              <Field label="Start"><input type="time" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} /></Field>
              <Field label="End"><input type="time" required value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} /></Field>
              <Field label="Grace minutes"><input type="number" min="0" max="240" value={form.graceMinutes} onChange={(e) => setForm({ ...form, graceMinutes: e.target.value })} /></Field>
              <Field label="Weekly off">
                <select value={form.weeklyOff} onChange={(e) => setForm({ ...form, weeklyOff: e.target.value })}>
                  {WEEKDAY_LABELS.map((label, index) => <option key={label} value={index}>{label}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Description"><textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <label className="row" style={{ alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
              Active
            </label>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save shift'}</button>
            </div>
          </form>
        </Modal>
      )}

      {assignForm && (
        <Modal title="Assign shift" onClose={() => setAssignForm(null)}>
          <form onSubmit={saveAssignment}>
            <Alert msg={error} />
            <Field label="Employee">
              <select required value={assignForm.employee} onChange={(e) => setAssignForm({ ...assignForm, employee: e.target.value })}>
                <option value="">Select employee</option>
                {people.map((person) => <option key={person._id} value={person._id}>{person.name}{person.department ? ` — ${person.department}` : ''}</option>)}
              </select>
            </Field>
            <Field label="Shift">
              <select required value={assignForm.shift} onChange={(e) => setAssignForm({ ...assignForm, shift: e.target.value })}>
                <option value="">Select shift</option>
                {data.items.filter((shift) => shift.active).map((shift) => <option key={shift._id} value={shift._id}>{shift.code} · {shift.name} ({shift.start}–{shift.end})</option>)}
              </select>
            </Field>
            <div className="fgrid">
              <Field label="Effective from"><input type="date" required value={assignForm.effectiveFrom} onChange={(e) => setAssignForm({ ...assignForm, effectiveFrom: e.target.value })} /></Field>
              <Field label="Effective to (optional)"><input type="date" value={assignForm.effectiveTo} onChange={(e) => setAssignForm({ ...assignForm, effectiveTo: e.target.value })} /></Field>
            </div>
            <Field label="Notes"><textarea rows={2} value={assignForm.notes} onChange={(e) => setAssignForm({ ...assignForm, notes: e.target.value })} /></Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setAssignForm(null)}>Cancel</button>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Assign shift'}</button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
