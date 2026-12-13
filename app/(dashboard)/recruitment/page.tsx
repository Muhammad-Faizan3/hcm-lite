'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import api, { errMsg, money } from '@/lib/client/api';
import type {
  JobOpeningRecord,
  OpeningStatus,
  OpeningsData,
  PersonLite,
} from '@/lib/client/types';
import { OPENING_STATUS_LABELS } from '@/lib/client/types';

interface OpeningForm {
  _id?: string;
  title: string;
  department: string;
  designation: string;
  location: string;
  employmentType: string;
  openings: string;
  salaryMin: string;
  salaryMax: string;
  hiringManager: string;
  status: OpeningStatus;
  description: string;
  requirements: string;
}

const blank: OpeningForm = {
  title: '',
  department: '',
  designation: '',
  location: '',
  employmentType: 'permanent',
  openings: '1',
  salaryMin: '',
  salaryMax: '',
  hiringManager: '',
  status: 'draft',
  description: '',
  requirements: '',
};

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};

export default function RecruitmentPage() {
  const [data, setData] = useState<OpeningsData>({
    items: [],
    summary: { openOpenings: 0, candidates: 0, inInterview: 0, offers: 0, hired: 0 },
  });
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<OpeningForm | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    try {
      const response = await api.get<OpeningsData>('/recruitment/openings', {
        params: { status, q: query || undefined },
      });
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [status, query, say]);

  useEffect(() => {
    const id = setTimeout(() => void load(), 200);
    return () => clearTimeout(id);
  }, [load]);

  useEffect(() => {
    api
      .get<PersonLite[]>('/users/directory')
      .then((response) => setPeople(response.data))
      .catch(() => undefined);
  }, []);

  const openCreate = () => {
    setError('');
    setForm({ ...blank });
  };

  const openEdit = (row: JobOpeningRecord) => {
    setError('');
    setForm({
      _id: row._id,
      title: row.title,
      department: row.department || '',
      designation: row.designation || '',
      location: row.location || '',
      employmentType: row.employmentType || 'permanent',
      openings: String(row.openings || 1),
      salaryMin: row.salaryMin ? String(row.salaryMin) : '',
      salaryMax: row.salaryMax ? String(row.salaryMax) : '',
      hiringManager: refId(row.hiringManager),
      status: row.status,
      description: row.description || '',
      requirements: row.requirements || '',
    });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!form) return;
    setError('');
    setBusy(true);
    try {
      const payload = {
        title: form.title,
        department: form.department,
        designation: form.designation,
        location: form.location,
        employmentType: form.employmentType,
        openings: Number(form.openings) || 1,
        salaryMin: form.salaryMin,
        salaryMax: form.salaryMax,
        hiringManager: form.hiringManager || undefined,
        status: form.status,
        description: form.description,
        requirements: form.requirements,
      };
      if (form._id) await api.put(`/recruitment/openings/${form._id}`, payload);
      else await api.post('/recruitment/openings', payload);
      say(form._id ? 'Job opening updated' : 'Job opening created');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const setStatusFor = async (row: JobOpeningRecord, next: OpeningStatus) => {
    try {
      await api.put(`/recruitment/openings/${row._id}`, { status: next });
      say(`Opening marked ${OPENING_STATUS_LABELS[next].toLowerCase()}`);
      await load();
    } catch (statusError) {
      say(errMsg(statusError), 'err');
    }
  };

  const remove = async (row: JobOpeningRecord) => {
    if (!window.confirm(`Delete the ${row.title} opening?`)) return;
    try {
      await api.delete(`/recruitment/openings/${row._id}`);
      say('Job opening deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  return (
    <>
      <div className="row">
        <div>
          <h1>Recruitment</h1>
          <p className="sub" style={{ margin: 0 }}>
            Publish job openings and move candidates through the hiring pipeline.
          </p>
        </div>
        <div className="sp" />
        <button className="btn" onClick={openCreate}>
          New job opening
        </button>
      </div>

      <div className="grid">
        <Stat label="Open openings" value={data.summary.openOpenings} />
        <Stat label="Candidates" value={data.summary.candidates} />
        <Stat label="In interview" value={data.summary.inInterview} tone="warn" />
        <Stat label="Offers out" value={data.summary.offers} />
        <Stat label="Hired" value={data.summary.hired} tone="ok" />
      </div>

      <div className="row">
        <label className="inline-filter">
          Status
          <select value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {(Object.keys(OPENING_STATUS_LABELS) as OpeningStatus[]).map((key) => (
              <option key={key} value={key}>
                {OPENING_STATUS_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-filter" style={{ flex: 1 }}>
          Search
          <input
            placeholder="Title, department, location…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </div>

      <section className="card">
        {data.items.length === 0 ? (
          <Empty>No job openings match your filters.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Department</th>
                  <th>Salary range</th>
                  <th>Pipeline</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row._id}>
                    <td>
                      <Link href={`/recruitment/${row._id}`}>
                        <b>{row.title}</b>
                      </Link>
                      <br />
                      <small>
                        {[row.designation, row.location].filter(Boolean).join(' · ') || '—'} · {row.openings}{' '}
                        position{row.openings === 1 ? '' : 's'}
                      </small>
                    </td>
                    <td>{row.department || '—'}</td>
                    <td>
                      {row.salaryMin || row.salaryMax
                        ? `${money(row.salaryMin || 0)} – ${money(row.salaryMax || 0)}`
                        : '—'}
                    </td>
                    <td>
                      {row.candidateCount || 0} candidate{row.candidateCount === 1 ? '' : 's'}
                      {(row.hiredCount || 0) > 0 && (
                        <>
                          <br />
                          <small>{row.hiredCount} hired</small>
                        </>
                      )}
                    </td>
                    <td>
                      <select
                        value={row.status}
                        aria-label={`Status for ${row.title}`}
                        onChange={(event) => setStatusFor(row, event.target.value as OpeningStatus)}
                      >
                        {(Object.keys(OPENING_STATUS_LABELS) as OpeningStatus[]).map((key) => (
                          <option key={key} value={key}>
                            {OPENING_STATUS_LABELS[key]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <Link className="btn ghost sm" href={`/recruitment/${row._id}`}>
                        Pipeline
                      </Link>{' '}
                      <button className="btn ghost sm" onClick={() => openEdit(row)}>
                        Edit
                      </button>{' '}
                      <button className="btn ghost sm" onClick={() => remove(row)}>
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
        <Modal title={form._id ? 'Edit job opening' : 'New job opening'} onClose={() => setForm(null)}>
          <form onSubmit={save}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Job title">
                <input
                  required
                  value={form.title}
                  onChange={(event) => setForm({ ...form, title: event.target.value })}
                />
              </Field>
              <Field label="Department">
                <input
                  value={form.department}
                  onChange={(event) => setForm({ ...form, department: event.target.value })}
                />
              </Field>
              <Field label="Designation">
                <input
                  value={form.designation}
                  onChange={(event) => setForm({ ...form, designation: event.target.value })}
                />
              </Field>
              <Field label="Location">
                <input
                  value={form.location}
                  onChange={(event) => setForm({ ...form, location: event.target.value })}
                />
              </Field>
              <Field label="Employment type">
                <select
                  value={form.employmentType}
                  onChange={(event) => setForm({ ...form, employmentType: event.target.value })}
                >
                  <option value="permanent">Permanent</option>
                  <option value="contract">Contract</option>
                  <option value="temporary">Temporary</option>
                  <option value="internship">Internship</option>
                </select>
              </Field>
              <Field label="Openings">
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={form.openings}
                  onChange={(event) => setForm({ ...form, openings: event.target.value })}
                />
              </Field>
              <Field label="Minimum salary">
                <input
                  type="number"
                  min="0"
                  value={form.salaryMin}
                  onChange={(event) => setForm({ ...form, salaryMin: event.target.value })}
                />
              </Field>
              <Field label="Maximum salary">
                <input
                  type="number"
                  min="0"
                  value={form.salaryMax}
                  onChange={(event) => setForm({ ...form, salaryMax: event.target.value })}
                />
              </Field>
              <Field label="Hiring manager">
                <select
                  value={form.hiringManager}
                  onChange={(event) => setForm({ ...form, hiringManager: event.target.value })}
                >
                  <option value="">Not assigned</option>
                  {people.map((person) => (
                    <option key={person._id} value={person._id}>
                      {person.name}
                      {person.designation ? ` — ${person.designation}` : ''}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Status">
                <select
                  value={form.status}
                  onChange={(event) => setForm({ ...form, status: event.target.value as OpeningStatus })}
                >
                  {(Object.keys(OPENING_STATUS_LABELS) as OpeningStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {OPENING_STATUS_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Description">
              <textarea
                rows={4}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </Field>
            <Field label="Requirements">
              <textarea
                rows={4}
                value={form.requirements}
                onChange={(event) => setForm({ ...form, requirements: event.target.value })}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : form._id ? 'Save changes' : 'Create opening'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
