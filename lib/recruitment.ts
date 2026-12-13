import { httpError } from './helpers';
import {
  CANDIDATE_STAGES,
  EMPLOYMENT_TYPES,
  INTERVIEW_MODES,
  INTERVIEW_RECOMMENDATIONS,
  INTERVIEW_STATUSES,
  OFFER_STATUSES,
  OPENING_STATUSES,
  type CandidateStage,
  type ICandidateOffer,
  type IInterview,
  type IInterviewFeedback,
  type IJobOpening,
  type IOnboardingTask,
} from './models';
import { isYmd } from './utils';

const text = (value: unknown, max = 200): string => String(value ?? '').trim().slice(0, max);
const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  fallback?: T,
): T | undefined => {
  const raw = text(value, 40).toLowerCase();
  if (!raw) return fallback;
  if (!(allowed as readonly string[]).includes(raw)) {
    throw httpError(400, `${label} must be one of: ${allowed.join(', ')}`);
  }
  return raw as T;
};

const integer = (value: unknown, min: number, max: number, label: string, fallback?: number): number => {
  if (value === '' || value === null || value === undefined) {
    if (fallback !== undefined) return fallback;
    throw httpError(400, `${label} is required`);
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw httpError(400, `${label} must be a whole number between ${min} and ${max}`);
  }
  return n;
};

const amount = (value: unknown, max: number, label: string, fallback?: number): number => {
  if (value === '' || value === null || value === undefined) {
    if (fallback !== undefined) return fallback;
    throw httpError(400, `${label} is required`);
  }
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) {
    throw httpError(400, `${label} must be between 0 and ${max.toLocaleString('en-US')}`);
  }
  return Math.round(n);
};

export function normalizeEmail(value: unknown): string {
  const email = text(value, 160).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw httpError(400, 'Enter a valid email address');
  }
  return email;
}

export function normalizePhone(value: unknown): string {
  const phone = text(value, 30);
  if (phone && !/^[0-9+()\-\s]{7,25}$/.test(phone)) {
    throw httpError(400, 'Phone number must be a valid number');
  }
  return phone;
}

export function assertSalaryRange(min?: number, max?: number): void {
  if (min !== undefined && max !== undefined && min > max) {
    throw httpError(400, 'Minimum salary cannot be greater than maximum salary');
  }
}

/** Validate a job opening. Pass `partial` when applying an update. */
export function normalizeOpening(
  body: Record<string, unknown>,
  partial = false,
): Partial<IJobOpening> {
  const out: Partial<IJobOpening> = {};

  if (!partial || has(body, 'title')) {
    const title = text(body.title, 120);
    if (!title) throw httpError(400, 'Job title is required');
    out.title = title;
  }
  if (!partial || has(body, 'department')) out.department = text(body.department, 120) || undefined;
  if (!partial || has(body, 'designation')) out.designation = text(body.designation, 120) || undefined;
  if (!partial || has(body, 'location')) out.location = text(body.location, 120) || undefined;
  if (!partial || has(body, 'description')) out.description = text(body.description, 4000) || undefined;
  if (!partial || has(body, 'requirements')) out.requirements = text(body.requirements, 4000) || undefined;
  if (!partial || has(body, 'employmentType')) {
    out.employmentType = oneOf(body.employmentType, EMPLOYMENT_TYPES, 'Employment type', 'permanent');
  }
  if (!partial || has(body, 'openings')) {
    out.openings = integer(body.openings, 1, 100, 'Openings', 1);
  }
  if (!partial || has(body, 'salaryMin')) {
    out.salaryMin = text(body.salaryMin) ? amount(body.salaryMin, 1_000_000_000, 'Minimum salary') : undefined;
  }
  if (!partial || has(body, 'salaryMax')) {
    out.salaryMax = text(body.salaryMax) ? amount(body.salaryMax, 1_000_000_000, 'Maximum salary') : undefined;
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, OPENING_STATUSES, 'Opening status', 'draft');
  }
  if (!partial || has(body, 'hiringManager')) {
    const manager = text(body.hiringManager, 40);
    out.hiringManager = (manager || undefined) as IJobOpening['hiringManager'];
  }

  assertSalaryRange(out.salaryMin, out.salaryMax);
  return out;
}

export interface CandidatePayload {
  name?: string;
  email?: string;
  phone?: string;
  source?: string;
  currentCompany?: string;
  currentDesignation?: string;
  experienceYears?: number;
  expectedSalary?: number;
  noticePeriod?: string;
  resumeLink?: string;
  rating?: number;
  notes?: string;
}

/** Validate candidate details. Stage changes are handled separately. */
export function normalizeCandidate(
  body: Record<string, unknown>,
  partial = false,
): Partial<CandidatePayload> {
  const out: Partial<CandidatePayload> = {};

  if (!partial || has(body, 'name')) {
    const name = text(body.name, 120);
    if (!name) throw httpError(400, 'Candidate name is required');
    out.name = name;
  }
  if (!partial || has(body, 'email')) out.email = normalizeEmail(body.email);
  if (!partial || has(body, 'phone')) out.phone = normalizePhone(body.phone);
  if (!partial || has(body, 'source')) out.source = text(body.source, 80) || undefined;
  if (!partial || has(body, 'currentCompany')) {
    out.currentCompany = text(body.currentCompany, 120) || undefined;
  }
  if (!partial || has(body, 'currentDesignation')) {
    out.currentDesignation = text(body.currentDesignation, 120) || undefined;
  }
  if (!partial || has(body, 'noticePeriod')) {
    out.noticePeriod = text(body.noticePeriod, 80) || undefined;
  }
  if (!partial || has(body, 'resumeLink')) {
    const link = text(body.resumeLink, 500);
    if (link && !/^https?:\/\/\S+$/i.test(link)) {
      throw httpError(400, 'Resume link must start with http:// or https://');
    }
    out.resumeLink = link || undefined;
  }
  if (!partial || has(body, 'experienceYears')) {
    out.experienceYears = integer(body.experienceYears, 0, 60, 'Experience', 0);
  }
  if (!partial || has(body, 'expectedSalary')) {
    out.expectedSalary = text(body.expectedSalary)
      ? amount(body.expectedSalary, 1_000_000_000, 'Expected salary')
      : 0;
  }
  if (!partial || has(body, 'rating')) {
    out.rating = amount(body.rating, 5, 'Rating', 0);
  }
  if (!partial || has(body, 'notes')) out.notes = text(body.notes, 4000) || undefined;

  return out;
}

export function normalizeOffer(
  body: Record<string, unknown>,
  partial = false,
): ICandidateOffer | undefined {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return undefined;
  const out: ICandidateOffer = { basic: 0, allowances: 0, deductions: 0, status: 'draft' };

  if (!partial || has(body, 'designation')) out.designation = text(body.designation, 120) || undefined;
  if (!partial || has(body, 'basic')) out.basic = amount(body.basic, 1_000_000_000, 'Basic salary', 0);
  if (!partial || has(body, 'allowances')) {
    out.allowances = amount(body.allowances, 1_000_000_000, 'Allowances', 0);
  }
  if (!partial || has(body, 'deductions')) {
    out.deductions = amount(body.deductions, 1_000_000_000, 'Deductions', 0);
  }
  if (!partial || has(body, 'joinDate')) {
    const joinDate = text(body.joinDate, 10);
    if (joinDate && !isYmd(joinDate)) throw httpError(400, 'Joining date must be a valid date');
    out.joinDate = joinDate || undefined;
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, OFFER_STATUSES, 'Offer status', 'draft') as ICandidateOffer['status'];
  }
  if (!partial || has(body, 'notes')) out.notes = text(body.notes, 2000) || undefined;

  return out;
}

const FORWARD_STAGES: CandidateStage[] = ['applied', 'screening', 'interview', 'offer', 'hired'];

export const isTerminalStage = (stage: CandidateStage): boolean =>
  stage === 'hired' || stage === 'rejected' || stage === 'withdrawn';

/** Enforce a forward-only pipeline; hiring happens through the dedicated action. */
export function assertStageTransition(from: CandidateStage, to: CandidateStage): void {
  if (!(CANDIDATE_STAGES as readonly string[]).includes(to)) {
    throw httpError(400, 'Invalid candidate stage');
  }
  if (isTerminalStage(from)) {
    throw httpError(400, `A ${from} candidate cannot be moved to another stage`);
  }
  if (to === 'hired') {
    throw httpError(400, 'Use the hire action to convert a candidate into an employee');
  }
  if (isTerminalStage(to)) return;
  if (FORWARD_STAGES.indexOf(to) < FORWARD_STAGES.indexOf(from)) {
    throw httpError(400, 'Candidates cannot move backwards through the pipeline');
  }
}

export function normalizeFeedback(body: unknown): IInterviewFeedback | undefined {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) return undefined;
  const record = body as Record<string, unknown>;
  const out: IInterviewFeedback = {};
  if (has(record, 'rating')) {
    out.rating = text(record.rating) ? amount(record.rating, 5, 'Interview rating') : undefined;
  }
  if (has(record, 'strengths')) out.strengths = text(record.strengths, 2000) || undefined;
  if (has(record, 'concerns')) out.concerns = text(record.concerns, 2000) || undefined;
  if (has(record, 'notes')) out.notes = text(record.notes, 2000) || undefined;
  if (has(record, 'recommendation')) {
    out.recommendation = oneOf(
      record.recommendation,
      INTERVIEW_RECOMMENDATIONS,
      'Recommendation',
    ) as IInterviewFeedback['recommendation'];
  }
  return out;
}

/** Validate an interview. Pass `partial` when applying an update. */
export function normalizeInterview(
  body: Record<string, unknown>,
  partial = false,
): Partial<IInterview> {
  const out: Partial<IInterview> = {};

  if (!partial || has(body, 'round')) out.round = integer(body.round, 1, 10, 'Interview round', 1);
  if (!partial || has(body, 'scheduledAt')) {
    const raw = text(body.scheduledAt, 40);
    const date = new Date(raw);
    if (!raw || Number.isNaN(date.getTime())) {
      throw httpError(400, 'Interview date and time is required');
    }
    out.scheduledAt = date;
  }
  if (!partial || has(body, 'mode')) {
    out.mode = oneOf(body.mode, INTERVIEW_MODES, 'Interview mode', 'onsite') as IInterview['mode'];
  }
  if (!partial || has(body, 'interviewer')) {
    const interviewer = text(body.interviewer, 40);
    out.interviewer = (interviewer || undefined) as IInterview['interviewer'];
  }
  if (!partial || has(body, 'locationOrLink')) {
    out.locationOrLink = text(body.locationOrLink, 400) || undefined;
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, INTERVIEW_STATUSES, 'Interview status', 'scheduled') as IInterview['status'];
  }
  if (has(body, 'feedback')) out.feedback = normalizeFeedback(body.feedback);

  return out;
}

export const ONBOARDING_TASKS = [
  { key: 'documents', label: 'Collect CNIC, photograph and educational certificates' },
  { key: 'contract', label: 'Sign the employment contract / offer letter' },
  { key: 'bank', label: 'Record bank details for payroll' },
  { key: 'emergency', label: 'Collect emergency contact details' },
  { key: 'assets', label: 'Assign laptop, email and access cards' },
  { key: 'orientation', label: 'Schedule HR policy and team orientation' },
  { key: 'payroll', label: 'Add to payroll and confirm salary structure' },
] as const;

export function defaultOnboardingTasks(): IOnboardingTask[] {
  return ONBOARDING_TASKS.map((task) => ({ key: task.key, label: task.label, done: false }));
}

export function onboardingProgress(tasks: Array<{ done: boolean }>): {
  total: number;
  done: number;
  percent: number;
} {
  const total = tasks.length;
  const done = tasks.filter((task) => task.done).length;
  return { total, done, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}
