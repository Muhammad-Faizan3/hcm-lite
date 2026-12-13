'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Badge, Empty, Field, Modal, Toast, useToast } from '@/components/ui';
import api, { dt, errMsg, money } from '@/lib/client/api';
import type {
  CandidateRecord,
  CandidateStage,
  InterviewRecord,
  OpeningDetailData,
  OpeningStatus,
} from '@/lib/client/types';
import {
  CANDIDATE_STAGE_LABELS,
  INTERVIEW_STATUS_LABELS,
  OPENING_STATUS_LABELS,
} from '@/lib/client/types';

const BOARD: CandidateStage[] = ['applied', 'screening', 'interview', 'offer', 'hired'];
const CLOSED: CandidateStage[] = ['rejected', 'withdrawn'];

interface CandidateForm {
  name: string;
  email: string;
  phone: string;
  source: string;
  currentCompany: string;
  currentDesignation: string;
  experienceYears: string;
  expectedSalary: string;
  noticePeriod: string;
  resumeLink: string;
  notes: string;
}

const blank: CandidateForm = {
  name: '',
  email: '',
  phone: '',
  source: '',
  currentCompany: '',
  currentDesignation: '',
  experienceYears: '',
  expectedSalary: '',
  noticePeriod: '',
  resumeLink: '',
  notes: '',
};

const personName = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

export default function OpeningPipelinePage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const [data, setData] = useState<OpeningDetailData | null>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<CandidateForm | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const response = await api.get<OpeningDetailData>(`/recruitment/openings/${id}`);
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    } finally {
      setLoading(false);
    }
  }, [id, say]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveCandidate = async (event: FormEvent) => {
    event.preventDefault();
    if (!form || !id) return;
    setError('');
    setBusy(true);
    try {
      await api.post('/recruitment/candidates', {
        opening: id,
        name: form.name,
        email: form.email,
        phone: form.phone,
        source: form.source,
        currentCompany: form.currentCompany,
        currentDesignation: form.currentDesignation,
        experienceYears: form.experienceYears,
        expectedSalary: form.expectedSalary,
        noticePeriod: form.noticePeriod,
        resumeLink: form.resumeLink,
        notes: form.notes,
      });
      say('Candidate added');
      setForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const setOpeningStatus = async (status: OpeningStatus) => {
    if (!id) return;
    try {
      await api.put(`/recruitment/openings/${id}`, { status });
      say(`Opening marked ${OPENING_STATUS_LABELS[status].toLowerCase()}`);
      await load();
    } catch (statusError) {
      say(errMsg(statusError), 'err');
    }
  };

  if (loading) return <div className="empty">Loading…</div>;
  if (!data) return <Empty>Job opening not found.</Empty>;

  const { opening, candidates, interviews } = data;
  const byStage = (stage: CandidateStage): CandidateRecord[] =>
    candidates.filter((candidate) => candidate.stage === stage);

  return (
    <>
      <div className="row">
        <div>
          <Link href="/recruitment" className="back-link">
            ← Recruitment
          </Link>
          <h1 style={{ marginBottom: 2 }}>{opening.title}</h1>
          <p className="sub" style={{ margin: 0 }}>
            {[opening.department, opening.designation, opening.location].filter(Boolean).join(' · ') || 'No details'} ·{' '}
            {opening.openings} position{opening.openings === 1 ? '' : 's'}
          </p>
        </div>
        <div className="sp" />
        <select
          value={opening.status}
          aria-label="Opening status"
          onChange={(event) => setOpeningStatus(event.target.value as OpeningStatus)}
        >
          {(Object.keys(OPENING_STATUS_LABELS) as OpeningStatus[]).map((key) => (
            <option key={key} value={key}>
              {OPENING_STATUS_LABELS[key]}
            </option>
          ))}
        </select>
        <button className="btn" onClick={() => setForm({ ...blank })}>
          Add candidate
        </button>
      </div>

      <div className="grid">
        <div className="stat">
          <div className="stat-v">{candidates.length}</div>
          <div className="stat-l">Candidates</div>
        </div>
        <div className="stat">
          <div className="stat-v">{byStage('interview').length}</div>
          <div className="stat-l">In interview</div>
        </div>
        <div className="stat">
          <div className="stat-v">{byStage('offer').length}</div>
          <div className="stat-l">Offers</div>
        </div>
        <div className="stat ok">
          <div className="stat-v">{byStage('hired').length}</div>
          <div className="stat-l">
            Hired of {opening.openings} · {personName(opening.hiringManager)}
          </div>
        </div>
      </div>

      {(opening.description || opening.requirements) && (
        <section className="card">
          <div className="two">
            {opening.description && (
              <div>
                <h2>Description</h2>
                <p className="pre">{opening.description}</p>
              </div>
            )}
            {opening.requirements && (
              <div>
                <h2>Requirements</h2>
                <p className="pre">{opening.requirements}</p>
              </div>
            )}
          </div>
          {(opening.salaryMin || opening.salaryMax) && (
            <p className="sub" style={{ margin: 0 }}>
              Salary range: {money(opening.salaryMin || 0)} – {money(opening.salaryMax || 0)}
            </p>
          )}
        </section>
      )}

      <section className="card">
        <h2>Pipeline</h2>
        <div className="kanban">
          {BOARD.map((stage) => (
            <div className="kan-col" key={stage}>
              <div className={`kan-head s-${stage}`}>
                <span>{CANDIDATE_STAGE_LABELS[stage]}</span>
                <b>{byStage(stage).length}</b>
              </div>
              <div className="kan-body">
                {byStage(stage).length === 0 ? (
                  <small className="kan-empty">No candidates</small>
                ) : (
                  byStage(stage).map((candidate) => (
                    <Link
                      className="kan-card"
                      key={candidate._id}
                      href={`/recruitment/${opening._id}/candidates/${candidate._id}`}
                    >
                      <b>{candidate.name}</b>
                      <small>
                        {candidate.currentDesignation || candidate.currentCompany || candidate.email}
                      </small>
                      <span className="kan-meta">
                        {candidate.expectedSalary ? money(candidate.expectedSalary) : '—'}
                        {candidate.rating ? ` · ★ ${candidate.rating}` : ''}
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          ))}
          <div className="kan-col closed">
            <div className="kan-head s-closed">
              <span>Closed</span>
              <b>{CLOSED.reduce((sum, stage) => sum + byStage(stage).length, 0)}</b>
            </div>
            <div className="kan-body">
              {CLOSED.flatMap((stage) => byStage(stage)).map((candidate) => (
                <Link
                  className="kan-card"
                  key={candidate._id}
                  href={`/recruitment/${opening._id}/candidates/${candidate._id}`}
                >
                  <b>{candidate.name}</b>
                  <span className="kan-meta">
                    <Badge v={candidate.stage} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Interviews</h2>
          <div className="sp" />
          <small>{interviews.length} scheduled</small>
        </div>
        {interviews.length === 0 ? (
          <Empty>No interviews scheduled yet.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Candidate</th>
                  <th>Round</th>
                  <th>When</th>
                  <th>Interviewer</th>
                  <th>Mode</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {interviews.map((interview: InterviewRecord) => (
                  <tr key={interview._id}>
                    <td>{personName(interview.candidate)}</td>
                    <td>{interview.round}</td>
                    <td>{dt(interview.scheduledAt)}</td>
                    <td>{personName(interview.interviewer)}</td>
                    <td>{interview.mode}</td>
                    <td>
                      <Badge v={interview.status} /> {INTERVIEW_STATUS_LABELS[interview.status]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {form && (
        <Modal title={`Add candidate · ${opening.title}`} onClose={() => setForm(null)}>
          <form onSubmit={saveCandidate}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Full name">
                <input
                  required
                  value={form.name}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </Field>
              <Field label="Email">
                <input
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </Field>
              <Field label="Phone">
                <input
                  value={form.phone}
                  onChange={(event) => setForm({ ...form, phone: event.target.value })}
                />
              </Field>
              <Field label="Source">
                <input
                  placeholder="LinkedIn, referral, portal…"
                  value={form.source}
                  onChange={(event) => setForm({ ...form, source: event.target.value })}
                />
              </Field>
              <Field label="Current company">
                <input
                  value={form.currentCompany}
                  onChange={(event) => setForm({ ...form, currentCompany: event.target.value })}
                />
              </Field>
              <Field label="Current designation">
                <input
                  value={form.currentDesignation}
                  onChange={(event) => setForm({ ...form, currentDesignation: event.target.value })}
                />
              </Field>
              <Field label="Experience (years)">
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={form.experienceYears}
                  onChange={(event) => setForm({ ...form, experienceYears: event.target.value })}
                />
              </Field>
              <Field label="Expected salary">
                <input
                  type="number"
                  min="0"
                  value={form.expectedSalary}
                  onChange={(event) => setForm({ ...form, expectedSalary: event.target.value })}
                />
              </Field>
              <Field label="Notice period">
                <input
                  value={form.noticePeriod}
                  onChange={(event) => setForm({ ...form, noticePeriod: event.target.value })}
                />
              </Field>
              <Field label="Resume link">
                <input
                  type="url"
                  placeholder="https://…"
                  value={form.resumeLink}
                  onChange={(event) => setForm({ ...form, resumeLink: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Notes">
              <textarea
                rows={3}
                value={form.notes}
                onChange={(event) => setForm({ ...form, notes: event.target.value })}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setForm(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Adding…' : 'Add candidate'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
