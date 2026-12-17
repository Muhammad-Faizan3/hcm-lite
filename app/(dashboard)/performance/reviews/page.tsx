'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Empty, Field, Modal, Stat, Toast, useToast } from '@/components/ui';
import { useAuth } from '@/components/AuthProvider';
import api, { errMsg } from '@/lib/client/api';
import type {
  CyclesData,
  PerformanceReviewRecord,
  ReviewCycleRecord,
  ReviewStage,
  ReviewsData,
} from '@/lib/client/types';
import {
  CYCLE_TYPE_LABELS,
  REVIEW_STAGE_LABELS,
  canManagePerformanceRole,
  canReviewPerformanceRole,
} from '@/lib/client/types';

type ReviewPart = 'self' | 'manager';

interface EntryForm {
  rating: string;
  strengths: string;
  improvements: string;
  comments: string;
}

const refId = (value?: { _id?: string } | string | null): string => {
  if (!value) return '';
  return typeof value === 'string' ? value : value._id || '';
};

const personName = (value?: { name?: string } | string | null): string =>
  value && typeof value === 'object' ? value.name || '—' : '—';

export default function PerformanceReviewsPage() {
  const { user } = useAuth();
  const [data, setData] = useState<ReviewsData>({
    items: [],
    summary: { total: 0, pendingSelf: 0, pendingManager: 0, completed: 0, averageRating: null },
  });
  const [cycles, setCycles] = useState<ReviewCycleRecord[]>([]);
  const [cycleFilter, setCycleFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState('all');
  const [launchOpen, setLaunchOpen] = useState(false);
  const [launchCycle, setLaunchCycle] = useState('');
  const [launchBusy, setLaunchBusy] = useState(false);
  const [reviewForm, setReviewForm] = useState<{ review: PerformanceReviewRecord; part: ReviewPart } | null>(
    null,
  );
  const [entry, setEntry] = useState<EntryForm>({
    rating: '4',
    strengths: '',
    improvements: '',
    comments: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();

  const canManage = user ? canManagePerformanceRole(user.role) : false;
  const canReview = user ? canReviewPerformanceRole(user.role) : false;

  const load = useCallback(async () => {
    try {
      const response = await api.get<ReviewsData>('/performance/reviews', {
        params: { cycle: cycleFilter, status: stageFilter },
      });
      setData(response.data);
    } catch (loadError) {
      say(errMsg(loadError), 'err');
    }
  }, [cycleFilter, stageFilter, say]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    api
      .get<CyclesData>('/performance/cycles')
      .then((response) => {
        setCycles(response.data.items);
        const active = response.data.items.find((cycle) => cycle.status === 'active');
        if (active) setLaunchCycle(active._id);
      })
      .catch(() => undefined);
  }, []);

  const openReview = (review: PerformanceReviewRecord, part: ReviewPart) => {
    const source = part === 'self' ? review.selfReview : review.managerReview;
    setEntry({
      rating: String(source?.rating ?? 4),
      strengths: source?.strengths || '',
      improvements: source?.improvements || '',
      comments: source?.comments || '',
    });
    setError('');
    setReviewForm({ review, part });
  };

  const saveReview = async (event: FormEvent) => {
    event.preventDefault();
    if (!reviewForm) return;
    setError('');
    setBusy(true);
    try {
      await api.put(`/performance/reviews/${reviewForm.review._id}`, {
        part: reviewForm.part,
        entry: {
          rating: Number(entry.rating),
          strengths: entry.strengths,
          improvements: entry.improvements,
          comments: entry.comments,
        },
      });
      say(reviewForm.part === 'self' ? 'Self review submitted' : 'Manager review submitted');
      setReviewForm(null);
      await load();
    } catch (saveError) {
      setError(errMsg(saveError));
    } finally {
      setBusy(false);
    }
  };

  const launch = async (event: FormEvent) => {
    event.preventDefault();
    setLaunchBusy(true);
    try {
      const response = await api.post<{ created: number; skipped: number }>('/performance/reviews', {
        cycle: launchCycle,
      });
      say(
        `${response.data.created} review${response.data.created === 1 ? '' : 's'} created` +
          (response.data.skipped ? `, ${response.data.skipped} already existed` : ''),
      );
      setLaunchOpen(false);
      await load();
    } catch (launchError) {
      say(errMsg(launchError), 'err');
    } finally {
      setLaunchBusy(false);
    }
  };

  const activeCycles = cycles.filter((cycle) => cycle.status === 'active');

  return (
    <>
      <div className="row">
        <div>
          <h1>Performance reviews</h1>
          <p className="sub" style={{ margin: 0 }}>
            Self assessments, manager reviews and appraisal history.
          </p>
        </div>
        <div className="sp" />
        {canReview && activeCycles.length > 0 && (
          <button className="btn" onClick={() => setLaunchOpen(true)}>
            Launch reviews
          </button>
        )}
      </div>

      <div className="perf-tabs">
        <Link className="btn ghost sm" href="/performance">
          Goals
        </Link>
        {canManage && (
          <Link className="btn ghost sm" href="/performance/cycles">
            Review cycles
          </Link>
        )}
      </div>

      <div className="grid">
        <Stat label="Reviews" value={data.summary.total} />
        <Stat label="Self review pending" value={data.summary.pendingSelf} tone="warn" />
        <Stat label="Manager review pending" value={data.summary.pendingManager} tone="warn" />
        <Stat label="Completed" value={data.summary.completed} tone="ok" />
        <Stat
          label="Average rating"
          value={data.summary.averageRating === null ? '—' : `${data.summary.averageRating} / 5`}
        />
      </div>

      <div className="row">
        <label className="inline-filter">
          Cycle
          <select value={cycleFilter} onChange={(event) => setCycleFilter(event.target.value)}>
            <option value="all">All cycles</option>
            {cycles.map((cycle) => (
              <option key={cycle._id} value={cycle._id}>
                {cycle.name}
              </option>
            ))}
          </select>
        </label>
        <label className="inline-filter">
          Stage
          <select value={stageFilter} onChange={(event) => setStageFilter(event.target.value)}>
            <option value="all">All stages</option>
            {(Object.keys(REVIEW_STAGE_LABELS) as ReviewStage[]).map((key) => (
              <option key={key} value={key}>
                {REVIEW_STAGE_LABELS[key]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="card">
        {data.items.length === 0 ? (
          <Empty>
            {canReview
              ? 'No reviews match your filters. Launch a review cycle to get started.'
              : 'No review has been created for you yet. HR will open the cycle when it starts.'}
          </Empty>
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Cycle</th>
                  <th>Stage</th>
                  <th>Self</th>
                  <th>Manager</th>
                  <th>Overall</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((review) => {
                  const isSelf = review.employee._id === user?._id;
                  const closed = review.cycle.status === 'closed';
                  const reviewerId = refId(review.reviewer);
                  const managerId = refId(review.employee.manager);
                  const isManager =
                    canManage ||
                    (canReview &&
                      (reviewerId === user?._id || (managerId && managerId === user?._id)));
                  return (
                    <tr key={review._id}>
                      <td>
                        <b>{review.employee.name}</b>
                        {review.employee.designation && (
                          <>
                            <br />
                            <small>{review.employee.designation}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {review.cycle.name}
                        <br />
                        <small>{CYCLE_TYPE_LABELS[review.cycle.type]}</small>
                      </td>
                      <td>
                        <span className={`badge b-${review.stage}`}>
                          {REVIEW_STAGE_LABELS[review.stage]}
                        </span>
                      </td>
                      <td>
                        {review.selfReview?.rating ? (
                          <>
                            <span className="rating">★ {review.selfReview.rating}</span>
                            <br />
                            <span className="rating-sub">
                              {review.selfReview.submittedAt ? 'Submitted' : 'Draft'}
                            </span>
                          </>
                        ) : (
                          <small>Pending</small>
                        )}
                      </td>
                      <td>
                        {review.managerReview?.rating ? (
                          <>
                            <span className="rating">★ {review.managerReview.rating}</span>
                            <br />
                            <span className="rating-sub">{personName(review.reviewer)}</span>
                          </>
                        ) : (
                          <small>{personName(review.reviewer)}</small>
                        )}
                      </td>
                      <td>
                        {typeof review.rating === 'number' ? (
                          <span className="rating">{review.rating} / 5</span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        {isSelf && !closed && !review.managerReview?.submittedAt && (
                          <button className="btn ghost sm" onClick={() => openReview(review, 'self')}>
                            {review.selfReview?.submittedAt ? 'Edit self review' : 'Self review'}
                          </button>
                        )}{' '}
                        {isManager && !closed && (
                          <button className="btn ghost sm" onClick={() => openReview(review, 'manager')}>
                            {review.managerReview?.submittedAt ? 'Edit manager review' : 'Manager review'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {launchOpen && (
        <Modal title="Launch reviews" onClose={() => setLaunchOpen(false)}>
          <form onSubmit={launch}>
            <Field label="Active cycle">
              <select
                required
                value={launchCycle}
                onChange={(event) => setLaunchCycle(event.target.value)}
              >
                {activeCycles.map((cycle) => (
                  <option key={cycle._id} value={cycle._id}>
                    {cycle.name}
                  </option>
                ))}
              </select>
            </Field>
            <p className="perf-note">
              {canManage
                ? 'Creates one review per active employee. Employees who already have a review in this cycle are skipped.'
                : 'Creates one review per direct report. Existing reviews are skipped.'}
            </p>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setLaunchOpen(false)}>
                Cancel
              </button>
              <button className="btn" disabled={launchBusy || !launchCycle}>
                {launchBusy ? 'Launching…' : 'Launch reviews'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {reviewForm && (
        <Modal
          title={`${reviewForm.part === 'self' ? 'Self' : 'Manager'} review · ${reviewForm.review.employee.name}`}
          onClose={() => setReviewForm(null)}
        >
          <form onSubmit={saveReview}>
            <Alert msg={error} />
            <p className="perf-note" style={{ marginTop: 0 }}>
              {reviewForm.review.cycle.name} · {CYCLE_TYPE_LABELS[reviewForm.review.cycle.type]}
            </p>
            <Field label="Rating (1–5)">
              <select
                value={entry.rating}
                onChange={(event) => setEntry({ ...entry, rating: event.target.value })}
              >
                {[1, 2, 3, 4, 5].map((value) => (
                  <option key={value} value={value}>
                    {value} — {['Needs improvement', 'Developing', 'Meets expectations', 'Exceeds', 'Outstanding'][value - 1]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Strengths / what went well">
              <textarea
                rows={3}
                value={entry.strengths}
                onChange={(event) => setEntry({ ...entry, strengths: event.target.value })}
              />
            </Field>
            <Field label="Development areas">
              <textarea
                rows={3}
                value={entry.improvements}
                onChange={(event) => setEntry({ ...entry, improvements: event.target.value })}
              />
            </Field>
            <Field label="Overall comments">
              <textarea
                rows={3}
                value={entry.comments}
                onChange={(event) => setEntry({ ...entry, comments: event.target.value })}
              />
            </Field>
            <div className="row" style={{ justifyContent: 'flex-end', marginBottom: 0 }}>
              <button type="button" className="btn ghost" onClick={() => setReviewForm(null)}>
                Cancel
              </button>
              <button className="btn" disabled={busy}>
                {busy ? 'Saving…' : 'Submit review'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <Toast t={toast} />
    </>
  );
}
