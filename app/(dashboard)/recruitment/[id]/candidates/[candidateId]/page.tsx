'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Badge, Empty, Field, Modal, Toast, useToast } from '@/components/ui';
import api, { dt, errMsg, money } from '@/lib/client/api';
import type {
  CandidateDetailData,
  CandidateRecord,
  CandidateStage,
  InterviewMode,
  InterviewRecommendation,
  InterviewRecord,
  InterviewStatus,
  OfferStatus,
  PersonLite,
} from '@/lib/client/types';
import {
  CANDIDATE_STAGE_LABELS,
  INTERVIEW_MODE_LABELS,
  INTERVIEW_RECOMMENDATION_LABELS,
  INTERVIEW_STATUS_LABELS,
  OFFER_STATUS_LABELS,
} from '@/lib/client/types';

const STEPS: CandidateStage[] = ['applied', 'screening', 'interview', 'offer'];

interface EditForm {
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
  rating: string;
  notes: string;
}

interface OfferForm {
  designation: string;
  basic: string;
  allowances: string;
  deductions: string;
  joinDate: string;
  status: OfferStatus;
  notes: string;
}

interface InterviewForm {
  _id?: string;
  round: string;
  scheduledAt: string;
  mode: InterviewMode;
  interviewer: string;
  locationOrLink: string;
  status: InterviewStatus;
  rating: string;
  strengths: string;
  concerns: string;
  recommendation: InterviewRecommendation | '';
  notes: string;
}

interface HireForm {
  joinDate: string;
  department: string;
  designation: string;
  basic: string;
  allowances: string;
  deductions: string;
  manager: string;
  password: string;
}

interface HireResponse {
  employee: { _id: string; name: string; empId?: string; email?: string };
  tempPassword?: string;
  opening: { status: string; filled: number; openings: number };
}

const toLocalInput = (value?: string): string => {
  const date = value ? new Date(value) : new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes(),
  )}`;
};

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};

const personName = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

export default function CandidatePage() {
  const params = useParams<{ id: string; candidateId: string }>();
  const id = params?.candidateId;
  const [data, setData] = useState<CandidateDetailData | null>(null);
  const [people, setPeople] = useState<PersonLite[]>([]);
  const [loading, setLoading] = useState(true);
  const [edit, setEdit] = useState<EditForm | null>(null);
  const [offer, setOffer] = useState<OfferForm | null>(null);
  const [interview, setInterview] = useState<InterviewForm | null>(null);
  const [hire, setHire] = useState<HireForm | null>(null);
  const [hired, setHired] = useState<HireResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const response = await api.get<CandidateDetailData>(`/recruitment/candidates/${id}`);
      setData(response.data);
      const record = response.data.candidate;
      setOffer({
        designation: record.offer?.designation || record.currentDesignation || '',
        basic: record.offer?.basic ? String(record.offer.basic) : '',
        allowances: record.offer ? String(record.offer.allowances) : '',
        deductions: record.offer ? String(record.offer.deductions) : '',
        joinDate: record.offer?.joinDate || '',
        status: record.offer?.status || 'draft',
        notes: record.offer?.notes || '',
      });
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    } finally {
      setLoading(false);
    }
  }, [id, say]);

  useEffect(() => {
    void load();
    api
      .get<PersonLite[]>('/users/directory')
      .then((response) => setPeople(response.data))
      .catch(() => undefined);
  }, [load]);

  const applyCandidate = (updated: CandidateRecord) => {
    setData((current) => (current ? { ...current, candidate: updated } : current));
  };

  const saveDetails = async (event: FormEvent) => {
    event.preventDefault();
    if (!edit || !id) return;
    setError('');
    setBusy(true);
    try {
      const response = await api.put<CandidateRecord>(`/recruitment/candidates/${id}`, {
        name: edit.name,
        email: edit.email,
        phone: edit.phone,
        source: edit.source,
        currentCompany: edit.currentCompany,
        currentDesignation: edit.currentDesignation,
        experienceYears: edit.experienceYears,
        expectedSalary: edit.expectedSalary,
        noticePeriod: edit.noticePeriod,
        resumeLink: edit.resumeLink,
        rating: edit.rating,
        notes: edit.notes,
      });
      applyCandidate(response.data);
      say('Candidate updated');
      setEdit(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const saveOffer = async (event: FormEvent) => {
    event.preventDefault();
    if (!offer || !id) return;
    setError('');
    setBusy(true);
    try {
      const response = await api.put<CandidateRecord>(`/recruitment/candidates/${id}`, {
        offer: {
          designation: offer.designation,
          basic: offer.basic,
          allowances: offer.allowances,
          deductions: offer.deductions,
          joinDate: offer.joinDate,
          status: offer.status,
          notes: offer.notes,
        },
      });
      applyCandidate(response.data);
      say('Offer saved');
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const moveStage = async (stage: CandidateStage) => {
    if (!id || !data) return;
    let rejectionReason: string | undefined;
    if (stage === 'rejected') {
      rejectionReason = window.prompt('Why was this candidate rejected?') || '';
      if (!rejectionReason.trim()) return;
    }
    try {
      const response = await api.put<CandidateRecord>(`/recruitment/candidates/${id}`, {
        stage,
        rejectionReason,
      });
      applyCandidate(response.data);
      say(`Candidate moved to ${CANDIDATE_STAGE_LABELS[stage].toLowerCase()}`);
      await load();
    } catch (stageError) {
      say(errMsg(stageError), 'err');
    }
  };

  const saveInterview = async (event: FormEvent) => {
    event.preventDefault();
    if (!interview || !id) return;
    setError('');
    setBusy(true);
    const payload = {
      round: interview.round,
      scheduledAt: new Date(interview.scheduledAt).toISOString(),
      mode: interview.mode,
      interviewer: interview.interviewer || undefined,
      locationOrLink: interview.locationOrLink,
      status: interview.status,
      feedback: {
        rating: interview.rating,
        strengths: interview.strengths,
        concerns: interview.concerns,
        recommendation: interview.recommendation || undefined,
        notes: interview.notes,
      },
    };
    try {
      if (interview._id) await api.put(`/recruitment/interviews/${interview._id}`, payload);
      else await api.post(`/recruitment/candidates/${id}/interviews`, payload);
      say(interview._id ? 'Interview updated' : 'Interview scheduled');
      setInterview(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const removeInterview = async (row: InterviewRecord) => {
    if (!window.confirm('Delete this interview?')) return;
    try {
      await api.delete(`/recruitment/interviews/${row._id}`);
      say('Interview deleted');
      await load();
    } catch (deleteError) {
      say(errMsg(deleteError), 'err');
    }
  };

  const submitHire = async (event: FormEvent) => {
    event.preventDefault();
    if (!hire || !id) return;
    setError('');
    setBusy(true);
    try {
      const response = await api.post<HireResponse>(`/recruitment/candidates/${id}/hire`, {
        joinDate: hire.joinDate || undefined,
        department: hire.department,
        designation: hire.designation,
        salary: {
          basic: hire.basic,
          allowances: hire.allowances,
          deductions: hire.deductions,
        },
        manager: hire.manager || undefined,
        password: hire.password || undefined,
      });
      setHired(response.data);
      setHire(null);
      say('Candidate hired and employee account created');
      await load();
    } catch (hireError) {
      setError(errMsg(hireError));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="empty">Loading…</div>;
  if (!data) return <Empty>Candidate not found.</Empty>;

  const { candidate, interviews } = data;
  const openingRef =
    candidate.opening && typeof candidate.opening === 'object'
      ? candidate.opening
      : {
          _id: String(candidate.opening),
          title: 'Job opening',
          department: undefined,
          designation: undefined,
          status: undefined,
          openings: 0,
          salaryMin: undefined,
          salaryMax: undefined,
          hiringManager: undefined,
        };
  const currentIndex = STEPS.indexOf(candidate.stage);
  const nextStage = currentIndex >= 0 && currentIndex < STEPS.length - 1 ? STEPS[currentIndex + 1] : null;
  const hiredRef = typeof candidate.hiredUser === 'object' ? candidate.hiredUser : null;

  return (
    <>
      <div className="row">
        <div>
          <Link href={`/recruitment/${id}`} className="back-link">
            ← {openingRef.title || 'Pipeline'}
          </Link>
          <h1 style={{ marginBottom: 2 }}>
            {candidate.name} <Badge v={candidate.stage} />
          </h1>
          <p className="sub" style={{ margin: 0 }}>
            {candidate.email}
            {candidate.phone ? ` · ${candidate.phone}` : ''}
            {candidate.currentCompany ? ` · ${candidate.currentCompany}` : ''}
          </p>
        </div>
        <div className="sp" />
        <button
          className="btn ghost"
          onClick={() => {
            setError('');
            setEdit({
              name: candidate.name,
              email: candidate.email,
              phone: candidate.phone || '',
              source: candidate.source || '',
              currentCompany: candidate.currentCompany || '',
              currentDesignation: candidate.currentDesignation || '',
              experienceYears: candidate.experienceYears ? String(candidate.experienceYears) : '',
              expectedSalary: candidate.expectedSalary ? String(candidate.expectedSalary) : '',
              noticePeriod: candidate.noticePeriod || '',
              resumeLink: candidate.resumeLink || '',
              rating: candidate.rating ? String(candidate.rating) : '',
              notes: candidate.notes || '',
            });
          }}
        >
          Edit details
        </button>
        {candidate.stage !== 'hired' && candidate.stage !== 'rejected' && candidate.stage !== 'withdrawn' && (
          <>
            {nextStage && (
              <button className="btn" onClick={() => moveStage(nextStage)}>
                Move to {CANDIDATE_STAGE_LABELS[nextStage]}
              </button>
            )}
            <button className="btn ghost" onClick={() => moveStage('rejected')}>
              Reject
            </button>
            <button className="btn ghost" onClick={() => moveStage('withdrawn')}>
              Withdraw
            </button>
          </>
        )}
      </div>

      {hired && (
        <Alert
          kind="ok"
          msg={`Hired as ${hired.employee.name}${hired.employee.empId ? ` (${hired.employee.empId})` : ''}.${
            hired.tempPassword ? ` Temporary password: ${hired.tempPassword}` : ''
          } Continue the onboarding checklist from the Onboarding page.`}
        />
      )}

      <div className="grid">
        <div className="stat">
          <div className="stat-v">{candidate.experienceYears || 0}</div>
          <div className="stat-l">Years experience</div>
        </div>
        <div className="stat">
          <div className="stat-v">{candidate.expectedSalary ? money(candidate.expectedSalary) : '—'}</div>
          <div className="stat-l">Expected salary</div>
        </div>
        <div className="stat">
          <div className="stat-v">{candidate.rating || '—'}</div>
          <div className="stat-l">Rating</div>
        </div>
        <div className="stat">
          <div className="stat-v">{interviews.length}</div>
          <div className="stat-l">Interviews</div>
        </div>
      </div>

      <div className="two">
        <section className="card">
          <h2>Candidate profile</h2>
          <dl className="kv">
            <dt>Source</dt>
            <dd>{candidate.source || '—'}</dd>
            <dt>Current role</dt>
            <dd>{candidate.currentDesignation || '—'}</dd>
            <dt>Current company</dt>
            <dd>{candidate.currentCompany || '—'}</dd>
            <dt>Notice period</dt>
            <dd>{candidate.noticePeriod || '—'}</dd>
            <dt>Resume</dt>
            <dd>
              {candidate.resumeLink ? (
                <a href={candidate.resumeLink} target="_blank" rel="noreferrer">
                  Open link
                </a>
              ) : (
                '—'
              )}
            </dd>
            <dt>Applied</dt>
            <dd>{dt(candidate.createdAt)}</dd>
            {candidate.rejectionReason && (
              <>
                <dt>Rejection reason</dt>
                <dd>{candidate.rejectionReason}</dd>
              </>
            )}
            {hiredRef && (
              <>
                <dt>Employee</dt>
                <dd>
                  <Link href={`/employees/${hiredRef._id}`}>
                    {hiredRef.name}
                    {hiredRef.empId ? ` (${hiredRef.empId})` : ''}
                  </Link>
                </dd>
              </>
            )}
          </dl>
          {candidate.notes && <p className="pre">{candidate.notes}</p>}
        </section>

        <section className="card">
          <h2>Stage history</h2>
          {!candidate.stageHistory?.length ? (
            <Empty>No stage changes yet.</Empty>
          ) : (
            <ul className="timeline">
              {[...candidate.stageHistory].reverse().map((event, index) => (
                <li key={`${event.stage}-${index}`}>
                  <b>{CANDIDATE_STAGE_LABELS[event.stage]}</b>
                  <small>
                    {dt(event.createdAt)}
                    {event.actorName ? ` · ${event.actorName}` : ''}
                    {event.note ? ` · ${event.note}` : ''}
                  </small>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Offer</h2>
          <div className="sp" />
          {candidate.stage === 'offer' && !hiredRef && (
            <button
              className="btn"
              onClick={() => {
                setError('');
                setHire({
                  joinDate: candidate.offer?.joinDate || '',
                  department: openingRef.department || '',
                  designation: candidate.offer?.designation || openingRef.designation || '',
                  basic: candidate.offer?.basic ? String(candidate.offer.basic) : '',
                  allowances: String(candidate.offer?.allowances || 0),
                  deductions: String(candidate.offer?.deductions || 0),
                  manager: '',
                  password: '',
                });
              }}
            >
              Hire candidate
            </button>
          )}
        </div>
        <form onSubmit={saveOffer}>
          <Alert msg={error} />
          <div className="fgrid">
            <Field label="Offered designation">
              <input
                value={offer?.designation || ''}
                onChange={(event) => offer && setOffer({ ...offer, designation: event.target.value })}
              />
            </Field>
            <Field label="Offer status">
              <select
                value={offer?.status || 'draft'}
                onChange={(event) => offer && setOffer({ ...offer, status: event.target.value as OfferStatus })}
              >
                {(Object.keys(OFFER_STATUS_LABELS) as OfferStatus[]).map((key) => (
                  <option key={key} value={key}>
                    {OFFER_STATUS_LABELS[key]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Basic salary">
              <input
                type="number"
                min="0"
                value={offer?.basic || ''}
                onChange={(event) => offer && setOffer({ ...offer, basic: event.target.value })}
              />
            </Field>
            <Field label="Allowances">
              <input
                type="number"
                min="0"
                value={offer?.allowances || ''}
                onChange={(event) => offer && setOffer({ ...offer, allowances: event.target.value })}
              />
            </Field>
            <Field label="Deductions">
              <input
                type="number"
                min="0"
                value={offer?.deductions || ''}
                onChange={(event) => offer && setOffer({ ...offer, deductions: event.target.value })}
              />
            </Field>
            <Field label="Planned joining date">
              <input
                type="date"
                value={offer?.joinDate || ''}
                onChange={(event) => offer && setOffer({ ...offer, joinDate: event.target.value })}
              />
            </Field>
          </div>
          <Field label="Offer notes">
            <textarea
              rows={2}
              value={offer?.notes || ''}
              onChange={(event) => offer && setOffer({ ...offer, notes: event.target.value })}
            />
          </Field>
          <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
            <button className="btn" disabled={busy || !offer}>
              {busy ? 'Saving…' : 'Save offer'}
            </button>
          </div>
        </form>
      </section>

      <section className="card">
        <div className="row">
          <h2 style={{ margin: 0 }}>Interviews</h2>
          <div className="sp" />
          <button
            className="btn sm"
            onClick={() => {
              setError('');
              setInterview({
                round: String(interviews.length + 1),
                scheduledAt: toLocalInput(),
                mode: 'onsite',
                interviewer: '',
                locationOrLink: '',
                status: 'scheduled',
                rating: '',
                strengths: '',
                concerns: '',
                recommendation: '',
                notes: '',
              });
            }}
          >
            Schedule interview
          </button>
        </div>
        {interviews.length === 0 ? (
          <Empty>No interviews scheduled.</Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Round</th>
                  <th>When</th>
                  <th>Interviewer</th>
                  <th>Status</th>
                  <th>Feedback</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {interviews.map((row) => (
                  <tr key={row._id}>
                    <td>{row.round}</td>
                    <td>
                      {dt(row.scheduledAt)}
                      <br />
                      <small>
                        {INTERVIEW_MODE_LABELS[row.mode]}
                        {row.locationOrLink ? ` · ${row.locationOrLink}` : ''}
                      </small>
                    </td>
                    <td>{personName(row.interviewer)}</td>
                    <td>{INTERVIEW_STATUS_LABELS[row.status]}</td>
                    <td>
                      {row.feedback?.rating ? `★ ${row.feedback.rating}` : '—'}
                      {row.feedback?.recommendation && (
                        <>
                          <br />
                          <small>{INTERVIEW_RECOMMENDATION_LABELS[row.feedback.recommendation]}</small>
                        </>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <button
                        className="btn ghost sm"
                        onClick={() => {
                          setError('');
                          setInterview({
                            _id: row._id,
                            round: String(row.round),
                            scheduledAt: toLocalInput(row.scheduledAt),
                            mode: row.mode,
                            interviewer: refId(row.interviewer),
                            locationOrLink: row.locationOrLink || '',
                            status: row.status,
                            rating: row.feedback?.rating ? String(row.feedback.rating) : '',
                            strengths: row.feedback?.strengths || '',
                            concerns: row.feedback?.concerns || '',
                            recommendation: row.feedback?.recommendation || '',
                            notes: row.feedback?.notes || '',
                          });
                        }}
                      >
                        Update
                      </button>{' '}
                      <button className="btn ghost sm" onClick={() => removeInterview(row)}>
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

      {edit && (
        <Modal title="Edit candidate" onClose={() => setEdit(null)}>
          <form onSubmit={saveDetails}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Full name">
                <input
                  required
                  value={edit.name}
                  onChange={(event) => setEdit({ ...edit, name: event.target.value })}
                />
              </Field>
              <Field label="Email">
                <input
                  required
                  type="email"
                  value={edit.email}
                  onChange={(event) => setEdit({ ...edit, email: event.target.value })}
                />
              </Field>
              <Field label="Phone">
                <input value={edit.phone} onChange={(event) => setEdit({ ...edit, phone: event.target.value })} />
              </Field>
              <Field label="Source">
                <input value={edit.source} onChange={(event) => setEdit({ ...edit, source: event.target.value })} />
              </Field>
              <Field label="Current company">
                <input
                  value={edit.currentCompany}
                  onChange={(event) => setEdit({ ...edit, currentCompany: event.target.value })}
                />
              </Field>
              <Field label="Current designation">
                <input
                  value={edit.currentDesignation}
                  onChange={(event) => setEdit({ ...edit, currentDesignation: event.target.value })}
                />
              </Field>
              <Field label="Experience (years)">
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={edit.experienceYears}
                  onChange={(event) => setEdit({ ...edit, experienceYears: event.target.value })}
                />
              </Field>
              <Field label="Expected salary">
                <input
                  type="number"
                  min="0"
                  value={edit.expectedSalary}
                  onChange={(event) => setEdit({ ...edit, expectedSalary: event.target.value })}
                />
              </Field>
              <Field label="Notice period">
                <input
                  value={edit.noticePeriod}
                  onChange={(event) => setEdit({ ...edit, noticePeriod: event.target.value })}
                />
              </Field>
              <Field label="Rating (0–5)">
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={edit.rating}
                  onChange={(event) => setEdit({ ...edit, rating: event.target.value })}
                />
              </Field>
            </div>
            <Field label="Resume link">
              <input
                type="url"
                value={edit.resumeLink}
                onChange={(event) => setEdit({ ...edit, resumeLink: event.target.value })}
              />
            </Field>
            <Field label="Notes">
              <textarea
                rows={3}
                value={edit.notes}
                onChange={(event) => setEdit({ ...edit, notes: event.target.value })}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setEdit(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : 'Save candidate'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {interview && (
        <Modal
          title={interview._id ? 'Update interview' : 'Schedule interview'}
          onClose={() => setInterview(null)}
        >
          <form onSubmit={saveInterview}>
            <Alert msg={error} />
            <div className="fgrid">
              <Field label="Round">
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={interview.round}
                  onChange={(event) => setInterview({ ...interview, round: event.target.value })}
                />
              </Field>
              <Field label="Date and time">
                <input
                  required
                  type="datetime-local"
                  value={interview.scheduledAt}
                  onChange={(event) => setInterview({ ...interview, scheduledAt: event.target.value })}
                />
              </Field>
              <Field label="Mode">
                <select
                  value={interview.mode}
                  onChange={(event) =>
                    setInterview({ ...interview, mode: event.target.value as InterviewMode })
                  }
                >
                  {(Object.keys(INTERVIEW_MODE_LABELS) as InterviewMode[]).map((key) => (
                    <option key={key} value={key}>
                      {INTERVIEW_MODE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Interviewer">
                <select
                  value={interview.interviewer}
                  onChange={(event) => setInterview({ ...interview, interviewer: event.target.value })}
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
              <Field label="Location or meeting link">
                <input
                  value={interview.locationOrLink}
                  onChange={(event) => setInterview({ ...interview, locationOrLink: event.target.value })}
                />
              </Field>
              <Field label="Status">
                <select
                  value={interview.status}
                  onChange={(event) =>
                    setInterview({ ...interview, status: event.target.value as InterviewStatus })
                  }
                >
                  {(Object.keys(INTERVIEW_STATUS_LABELS) as InterviewStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {INTERVIEW_STATUS_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <h3 style={{ margin: '6px 0 10px' }}>Feedback</h3>
            <div className="fgrid">
              <Field label="Rating (0–5)">
                <input
                  type="number"
                  min="0"
                  max="5"
                  value={interview.rating}
                  onChange={(event) => setInterview({ ...interview, rating: event.target.value })}
                />
              </Field>
              <Field label="Recommendation">
                <select
                  value={interview.recommendation}
                  onChange={(event) =>
                    setInterview({
                      ...interview,
                      recommendation: event.target.value as InterviewRecommendation | '',
                    })
                  }
                >
                  <option value="">No recommendation</option>
                  {(Object.keys(INTERVIEW_RECOMMENDATION_LABELS) as InterviewRecommendation[]).map((key) => (
                    <option key={key} value={key}>
                      {INTERVIEW_RECOMMENDATION_LABELS[key]}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Strengths">
              <textarea
                rows={2}
                value={interview.strengths}
                onChange={(event) => setInterview({ ...interview, strengths: event.target.value })}
              />
            </Field>
            <Field label="Concerns">
              <textarea
                rows={2}
                value={interview.concerns}
                onChange={(event) => setInterview({ ...interview, concerns: event.target.value })}
              />
            </Field>
            <Field label="Notes">
              <textarea
                rows={2}
                value={interview.notes}
                onChange={(event) => setInterview({ ...interview, notes: event.target.value })}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setInterview(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : interview._id ? 'Save interview' : 'Schedule interview'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {hire && (
        <Modal title={`Hire ${candidate.name}`} onClose={() => setHire(null)}>
          <form onSubmit={submitHire}>
            <Alert msg={error} />
            <p className="sub">
              This creates an employee account, assigns the default onboarding checklist and closes the opening when
              all positions are filled.
            </p>
            <div className="fgrid">
              <Field label="Joining date">
                <input
                  type="date"
                  value={hire.joinDate}
                  onChange={(event) => setHire({ ...hire, joinDate: event.target.value })}
                />
              </Field>
              <Field label="Department">
                <input
                  value={hire.department}
                  onChange={(event) => setHire({ ...hire, department: event.target.value })}
                />
              </Field>
              <Field label="Designation">
                <input
                  value={hire.designation}
                  onChange={(event) => setHire({ ...hire, designation: event.target.value })}
                />
              </Field>
              <Field label="Reporting manager">
                <select
                  value={hire.manager}
                  onChange={(event) => setHire({ ...hire, manager: event.target.value })}
                >
                  <option value={refId(openingRef.hiringManager)}>
                    {openingRef.hiringManager ? personName(openingRef.hiringManager) : 'No manager'}
                  </option>
                  {people
                    .filter((person) => person._id !== refId(openingRef.hiringManager))
                    .map((person) => (
                      <option key={person._id} value={person._id}>
                        {person.name}
                        {person.designation ? ` — ${person.designation}` : ''}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Basic salary">
                <input
                  required
                  type="number"
                  min="0"
                  value={hire.basic}
                  onChange={(event) => setHire({ ...hire, basic: event.target.value })}
                />
              </Field>
              <Field label="Allowances">
                <input
                  type="number"
                  min="0"
                  value={hire.allowances}
                  onChange={(event) => setHire({ ...hire, allowances: event.target.value })}
                />
              </Field>
              <Field label="Deductions">
                <input
                  type="number"
                  min="0"
                  value={hire.deductions}
                  onChange={(event) => setHire({ ...hire, deductions: event.target.value })}
                />
              </Field>
              <Field label="Initial password (optional)">
                <input
                  type="password"
                  minLength={8}
                  placeholder="Leave blank to generate one"
                  value={hire.password}
                  onChange={(event) => setHire({ ...hire, password: event.target.value })}
                />
              </Field>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setHire(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Hiring…' : 'Confirm hire'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
