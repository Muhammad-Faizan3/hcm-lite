'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import { useAuth } from '@/components/AuthProvider';
import api, { errMsg } from '@/lib/client/api';
import type {
  PersonLite,
  TrainingCategory,
  TrainingEnrollmentRecord,
  TrainingEnrollmentsData,
  TrainingMode,
  TrainingProgramRecord,
  TrainingProgramStatus,
  TrainingProgramsData,
} from '@/lib/client/types';
import {
  TRAINING_CATEGORY_LABELS,
  TRAINING_ENROLLMENT_STATUS_LABELS,
  TRAINING_MODE_LABELS,
  TRAINING_PROGRAM_STATUS_LABELS,
  canManageTrainingRole,
} from '@/lib/client/types';

interface ProgramForm {
  _id?: string;
  title: string;
  category: TrainingCategory;
  trainer: string;
  mode: TrainingMode;
  locationOrLink: string;
  startDate: string;
  endDate: string;
  capacity: string;
  status: TrainingProgramStatus;
  description: string;
}

const blank: ProgramForm = {
  title: '',
  category: 'technical',
  trainer: '',
  mode: 'onsite',
  locationOrLink: '',
  startDate: '',
  endDate: '',
  capacity: '',
  status: 'draft',
  description: '',
};

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};
const nameOf = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

export default function TrainingPage() {
  const { user } = useAuth();
  const [data, setData] = useState<TrainingProgramsData>({
    items: [],
    summary: { programs: 0, published: 0, completed: 0, draft: 0, enrollments: 0, completedEnrollments: 0 },
    canManage: false,
  });
  const [mine, setMine] = useState<TrainingEnrollmentsData>({
    items: [],
    summary: { total: 0, nominated: 0, enrolled: 0, completed: 0, dropped: 0 },
  });
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [form, setForm] = useState<ProgramForm | null>(null);
  const [nominate, setNominate] = useState<{ program: TrainingProgramRecord; employee: string } | null>(null);
  const [viewProgram, setViewProgram] = useState<(TrainingProgramRecord & { enrollments?: TrainingEnrollmentRecord[]; stats?: any }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, say] = useToast();

  const canManage = user ? canManageTrainingRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const [programs, enrollments] = await Promise.all([
        api.get<TrainingProgramsData>('/training/programs'),
        api.get<TrainingEnrollmentsData>('/training/enrollments'),
      ]);
      setData(programs.data);
      setMine(enrollments.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [say]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!canManage) return;
    api.get<PersonLite[]>('/users/directory').then((res) => setPeople(res.data)).catch(() => undefined);
  }, [canManage]);

  const openCreate = () => { setError(''); setForm({ ...blank }); };
  const openEdit = (p: TrainingProgramRecord) => {
    setError('');
    setForm({
      _id: p._id,
      title: p.title,
      category: p.category,
      trainer: p.trainer || '',
      mode: p.mode,
      locationOrLink: p.locationOrLink || '',
      startDate: p.startDate || '',
      endDate: p.endDate || '',
      capacity: p.capacity?.toString() || '',
      status: p.status,
      description: p.description || '',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        ...form,
        capacity: form.capacity === '' ? undefined : Number(form.capacity),
      };
      if (form._id) await api.put(`/training/programs/${form._id}`, payload);
      else await api.post('/training/programs', payload);
      say(form._id ? 'Training program updated' : 'Training program created');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const removeProgram = async (program: TrainingProgramRecord) => {
    if (!window.confirm(`Delete "${program.title}"?`)) return;
    try {
      await api.delete(`/training/programs/${program._id}`);
      say('Training program deleted');
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const setStatus = async (program: TrainingProgramRecord, status: TrainingProgramStatus) => {
    try {
      await api.put(`/training/programs/${program._id}`, { status });
      say(`Program marked ${TRAINING_PROGRAM_STATUS_LABELS[status].toLowerCase()}`);
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const selfEnroll = async (program: TrainingProgramRecord) => {
    try {
      await api.post('/training/enrollments', { program: program._id });
      say(`Enrolled in ${program.title}`);
      await load();
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const submitNomination = async (event: FormEvent) => {
    event.preventDefault();
    if (!nominate) return;
    setBusy(true);
    try {
      await api.post('/training/enrollments', { program: nominate.program._id, employee: nominate.employee, status: 'nominated' });
      say('Employee nominated');
      setNominate(null);
      await load();
      if (viewProgram?._id === nominate.program._id) await openProgram(nominate.program);
    } catch (e) { say(errMsg(e), 'err'); }
    finally { setBusy(false); }
  };

  const updateEnrollment = async (enrollment: TrainingEnrollmentRecord, status: string) => {
    try {
      await api.put(`/training/enrollments/${enrollment._id}`, { status });
      say(`Enrollment marked ${status}`);
      await load();
      if (viewProgram) {
        const program = data.items.find((p) => p._id === refId(enrollment.program)) || viewProgram;
        await openProgram(program as TrainingProgramRecord);
      }
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const removeEnrollment = async (enrollment: TrainingEnrollmentRecord) => {
    if (!window.confirm('Remove this enrollment?')) return;
    try {
      await api.delete(`/training/enrollments/${enrollment._id}`);
      say('Enrollment removed');
      await load();
      if (viewProgram) await openProgram(viewProgram);
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const openProgram = async (program: TrainingProgramRecord) => {
    try {
      const res = await api.get<TrainingProgramRecord & { enrollments?: TrainingEnrollmentRecord[]; stats?: any }>(`/training/programs/${program._id}`);
      setViewProgram(res.data);
    } catch (e) { say(errMsg(e), 'err'); }
  };

  const myByProgram = new Map(mine.items.map((row) => [refId(row.program), row]));

  return (
    <>
      <div className="row">
        <div>
          <h1>Training</h1>
          <p className="sub" style={{ margin: 0 }}>Training programs, nominations and completion tracking.</p>
        </div>
        <div className="sp" />
        {canManage && <button className="btn" onClick={openCreate}>New program</button>}
      </div>

      <div className="grid">
        <Stat label="Programs" value={data.summary.programs} />
        <Stat label="Published" value={data.summary.published} tone="ok" />
        <Stat label="Enrollments" value={data.summary.enrollments} />
        <Stat label="Completed" value={data.summary.completedEnrollments} tone="ok" />
        <Stat label="My trainings" value={mine.summary.total} hint={`${mine.summary.completed} completed`} />
      </div>

      <section className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Programs</h2>
        </div>
        {data.items.length === 0 ? (
          <Empty>No training programs yet.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Program</th>
                  <th>Schedule</th>
                  <th>Mode</th>
                  <th>Seats</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((program) => {
                  const my = myByProgram.get(program._id);
                  return (
                    <tr key={program._id}>
                      <td className="goal-cell">
                        <b>{program.title}</b>
                        <small>{TRAINING_CATEGORY_LABELS[program.category]}{program.trainer ? ` · ${program.trainer}` : ''}</small>
                      </td>
                      <td>{program.startDate || '—'}{program.endDate ? ` → ${program.endDate}` : ''}</td>
                      <td>{TRAINING_MODE_LABELS[program.mode]}</td>
                      <td>{typeof program.capacity === 'number' ? `${program.enrollmentCount || 0} / ${program.capacity}` : `${program.enrollmentCount || 0}`}</td>
                      <td>
                        <span className={`badge b-${program.status}`}>{TRAINING_PROGRAM_STATUS_LABELS[program.status]}</span>
                        {my && <> <span className={`badge b-${my.status}`}>{TRAINING_ENROLLMENT_STATUS_LABELS[my.status]}</span></>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <button className="btn ghost sm" onClick={() => openProgram(program)}>View</button>{' '}
                        {!canManage && program.status === 'published' && !my && (program.seatsLeft === null || (program.seatsLeft ?? 0) > 0) && (
                          <button className="btn ghost sm" onClick={() => selfEnroll(program)}>Enroll</button>
                        )}{' '}
                        {canManage && <button className="btn ghost sm" onClick={() => openEdit(program)}>Edit</button>}{' '}
                        {canManage && program.status === 'draft' && <button className="btn ghost sm" onClick={() => setStatus(program, 'published')}>Publish</button>}{' '}
                        {canManage && program.status === 'published' && <button className="btn ghost sm" onClick={() => setStatus(program, 'completed')}>Complete</button>}{' '}
                        {canManage && (program.status === 'draft' || program.status === 'published') && <button className="btn ghost sm" onClick={() => setStatus(program, 'cancelled')}>Cancel</button>}{' '}
                        {canManage && <button className="btn ghost sm" onClick={() => removeProgram(program)}>Delete</button>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="row" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>{canManage ? 'Recent enrollments' : 'My enrollments'}</h2>
        </div>
        {mine.items.length === 0 ? (
          <Empty>{canManage ? 'No enrollments yet.' : 'You are not enrolled in any training yet.'}</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Program</th>
                  <th>Status</th>
                  <th>Completed</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {mine.items.map((row) => (
                  <tr key={row._id}>
                    <td>{nameOf(row.employee as any)}</td>
                    <td>{typeof row.program === 'object' ? row.program.title : '—'}</td>
                    <td><span className={`badge b-${row.status}`}>{TRAINING_ENROLLMENT_STATUS_LABELS[row.status]}</span></td>
                    <td>{row.completedAt ? new Date(row.completedAt).toLocaleDateString() : '—'}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {canManage && row.status !== 'completed' && row.status !== 'dropped' && (
                        <button className="btn ghost sm" onClick={() => updateEnrollment(row, 'completed')}>Mark completed</button>
                      )}{' '}
                      {canManage && row.status !== 'dropped' && row.status !== 'completed' && (
                        <button className="btn ghost sm" onClick={() => updateEnrollment(row, 'dropped')}>Drop</button>
                      )}{' '}
                      {!canManage && row.status !== 'completed' && (
                        <button className="btn ghost sm" onClick={() => removeEnrollment(row)}>Withdraw</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal title={form._id ? 'Edit training program' : 'New training program'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Title"><input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
              <Field label="Category">
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TrainingCategory })}>
                  {(Object.keys(TRAINING_CATEGORY_LABELS) as TrainingCategory[]).map((key) => <option key={key} value={key}>{TRAINING_CATEGORY_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="Trainer"><input value={form.trainer} onChange={(e) => setForm({ ...form, trainer: e.target.value })} /></Field>
              <Field label="Mode">
                <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as TrainingMode })}>
                  {(Object.keys(TRAINING_MODE_LABELS) as TrainingMode[]).map((key) => <option key={key} value={key}>{TRAINING_MODE_LABELS[key]}</option>)}
                </select>
              </Field>
              <Field label="Start date"><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></Field>
              <Field label="End date"><input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></Field>
              <Field label="Capacity"><input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></Field>
              <Field label="Status">
                <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as TrainingProgramStatus })}>
                  {(Object.keys(TRAINING_PROGRAM_STATUS_LABELS) as TrainingProgramStatus[]).map((key) => <option key={key} value={key}>{TRAINING_PROGRAM_STATUS_LABELS[key]}</option>)}
                </select>
              </Field>
            </div>
            <Field label="Location / link"><input value={form.locationOrLink} onChange={(e) => setForm({ ...form, locationOrLink: e.target.value })} /></Field>
            <Field label="Description"><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>Cancel</button>
              <button className="btn" disabled={busy}>{busy ? 'Saving…' : form._id ? 'Save changes' : 'Create program'}</button>
            </div>
          </form>
        </Modal>
      )}

      {nominate && (
        <Modal title={`Nominate employee · ${nominate.program.title}`} onClose={() => setNominate(null)}>
          <form onSubmit={submitNomination}>
            <Field label="Employee">
              <select value={nominate.employee} onChange={(e) => setNominate({ ...nominate, employee: e.target.value })} required>
                <option value="">Select employee</option>
                {people.map((person) => <option key={person._id} value={person._id}>{person.name}{person.department ? ` — ${person.department}` : ''}</option>)}
              </select>
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setNominate(null)}>Cancel</button>
              <button className="btn" disabled={busy || !nominate.employee}>{busy ? 'Saving…' : 'Nominate'}</button>
            </div>
          </form>
        </Modal>
      )}

      {viewProgram && (
        <Modal title={viewProgram.title} onClose={() => setViewProgram(null)}>
          <p className="sub" style={{ marginTop: 0 }}>
            {TRAINING_CATEGORY_LABELS[viewProgram.category]} · {TRAINING_MODE_LABELS[viewProgram.mode]} · <span className={`badge b-${viewProgram.status}`}>{TRAINING_PROGRAM_STATUS_LABELS[viewProgram.status]}</span>
          </p>
          {viewProgram.description && <p>{viewProgram.description}</p>}
          <dl className="kv">
            <dt>Trainer</dt><dd>{viewProgram.trainer || '—'}</dd>
            <dt>Schedule</dt><dd>{viewProgram.startDate || '—'}{viewProgram.endDate ? ` → ${viewProgram.endDate}` : ''}</dd>
            <dt>Location / link</dt><dd>{viewProgram.locationOrLink || '—'}</dd>
            <dt>Seats</dt><dd>{typeof viewProgram.capacity === 'number' ? `${viewProgram.enrollmentCount || 0} / ${viewProgram.capacity}` : `${viewProgram.enrollmentCount || 0} (no limit)`}</dd>
          </dl>
          {canManage && viewProgram.status !== 'cancelled' && (
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn sm" onClick={() => setNominate({ program: viewProgram, employee: '' })}>Nominate employee</button>
            </div>
          )}
          <h3 style={{ marginTop: 16 }}>Enrollments</h3>
          {!viewProgram.enrollments?.length ? <Empty>No enrollments.</Empty> : (
            <div className="scroll">
              <table>
                <thead><tr><th>Employee</th><th>Status</th><th /><th /></tr></thead>
                <tbody>
                  {viewProgram.enrollments.map((row) => (
                    <tr key={row._id}>
                      <td>{nameOf(row.employee as any)}</td>
                      <td><span className={`badge b-${row.status}`}>{TRAINING_ENROLLMENT_STATUS_LABELS[row.status]}</span></td>
                      <td>{row.completedAt ? new Date(row.completedAt).toLocaleDateString() : '—'}</td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {canManage && row.status !== 'completed' && row.status !== 'dropped' && (
                          <button className="btn ghost sm" onClick={() => updateEnrollment(row, 'completed')}>Complete</button>
                        )}{' '}
                        {canManage && row.status !== 'dropped' && row.status !== 'completed' && (
                          <button className="btn ghost sm" onClick={() => updateEnrollment(row, 'dropped')}>Drop</button>
                        )}{' '}
                        {canManage && <button className="btn ghost sm" onClick={() => removeEnrollment(row)}>Remove</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
