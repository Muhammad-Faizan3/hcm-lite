import { describe, expect, it } from 'vitest';
import {
  assertSalaryRange,
  assertStageTransition,
  defaultOnboardingTasks,
  isTerminalStage,
  normalizeCandidate,
  normalizeFeedback,
  normalizeInterview,
  normalizeOffer,
  normalizeOpening,
  onboardingProgress,
} from '@/lib/recruitment';

describe('job opening validation', () => {
  it('requires a title and trims text', () => {
    expect(() => normalizeOpening({})).toThrow(expect.objectContaining({ status: 400 }));
    const opening = normalizeOpening({
      title: '  Senior Engineer  ',
      department: ' Engineering ',
      openings: 2,
      salaryMin: 100000,
      salaryMax: 200000,
      status: 'open',
    });
    expect(opening.title).toBe('Senior Engineer');
    expect(opening.department).toBe('Engineering');
    expect(opening.openings).toBe(2);
    expect(opening.status).toBe('open');
  });

  it('rejects inverted salary ranges', () => {
    expect(() => normalizeOpening({ title: 'Engineer', salaryMin: 200, salaryMax: 100 })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => assertSalaryRange(100, 200)).not.toThrow();
  });

  it('rejects unknown statuses and out-of-range openings', () => {
    expect(() => normalizeOpening({ title: 'Engineer', status: 'live' })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => normalizeOpening({ title: 'Engineer', openings: 0 })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });

  it('supports partial updates without requiring a title', () => {
    const patch = normalizeOpening({ status: 'closed' }, true);
    expect(patch).toEqual({ status: 'closed' });
  });
});

describe('candidate validation', () => {
  it('normalizes names and lowercases emails', () => {
    const candidate = normalizeCandidate({ name: '  Ali Raza ', email: 'ALI@Example.COM ' });
    expect(candidate.name).toBe('Ali Raza');
    expect(candidate.email).toBe('ali@example.com');
  });

  it('rejects invalid emails and phone numbers', () => {
    expect(() => normalizeCandidate({ name: 'Ali', email: 'not-an-email' })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => normalizeCandidate({ name: 'Ali', email: 'a@b.co', phone: 'abc' })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });

  it('validates resume links and numeric fields', () => {
    expect(() =>
      normalizeCandidate({ name: 'Ali', email: 'a@b.co', resumeLink: 'ftp://resume.pdf' }),
    ).toThrow(expect.objectContaining({ status: 400 }));
    const candidate = normalizeCandidate({
      name: 'Ali',
      email: 'a@b.co',
      resumeLink: 'https://example.com/cv.pdf',
      experienceYears: 4,
      expectedSalary: 120000,
      rating: 5,
    });
    expect(candidate.experienceYears).toBe(4);
    expect(candidate.expectedSalary).toBe(120000);
    expect(candidate.rating).toBe(5);
  });
});

describe('candidate stage machine', () => {
  it('moves forward through the pipeline', () => {
    expect(() => assertStageTransition('applied', 'screening')).not.toThrow();
    expect(() => assertStageTransition('screening', 'interview')).not.toThrow();
    expect(() => assertStageTransition('interview', 'offer')).not.toThrow();
    expect(() => assertStageTransition('offer', 'rejected')).not.toThrow();
    expect(() => assertStageTransition('applied', 'withdrawn')).not.toThrow();
  });

  it('blocks backward moves and terminal transitions', () => {
    expect(() => assertStageTransition('offer', 'screening')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => assertStageTransition('hired', 'offer')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => assertStageTransition('rejected', 'interview')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });

  it('requires the dedicated hire action', () => {
    expect(() => assertStageTransition('offer', 'hired')).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });

  it('identifies terminal stages', () => {
    expect(isTerminalStage('hired')).toBe(true);
    expect(isTerminalStage('rejected')).toBe(true);
    expect(isTerminalStage('withdrawn')).toBe(true);
    expect(isTerminalStage('offer')).toBe(false);
  });
});

describe('offer and interview validation', () => {
  it('defaults offer amounts and validates the join date', () => {
    const offer = normalizeOffer({ designation: 'Engineer', basic: 100000 });
    expect(offer).toMatchObject({ designation: 'Engineer', basic: 100000, allowances: 0, status: 'draft' });
    expect(() => normalizeOffer({ joinDate: '2026-13-40' })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
  });

  it('requires a valid interview date and known mode', () => {
    expect(() => normalizeInterview({})).toThrow(expect.objectContaining({ status: 400 }));
    const interview = normalizeInterview({
      scheduledAt: '2026-06-01T10:00:00.000Z',
      round: 2,
      mode: 'video',
    });
    expect(interview.round).toBe(2);
    expect(interview.mode).toBe('video');
    expect(interview.scheduledAt).toBeInstanceOf(Date);
    expect(() =>
      normalizeInterview({ scheduledAt: '2026-06-01T10:00:00.000Z', mode: 'telepathy' }),
    ).toThrow(expect.objectContaining({ status: 400 }));
  });

  it('validates feedback ratings and recommendations', () => {
    const feedback = normalizeFeedback({ rating: 4, recommendation: 'proceed', strengths: 'Great' });
    expect(feedback).toMatchObject({ rating: 4, recommendation: 'proceed', strengths: 'Great' });
    expect(() => normalizeFeedback({ recommendation: 'maybe' })).toThrow(
      expect.objectContaining({ status: 400 }),
    );
    expect(() => normalizeFeedback({ rating: 9 })).toThrow(expect.objectContaining({ status: 400 }));
  });
});

describe('onboarding helpers', () => {
  it('creates the default checklist', () => {
    const tasks = defaultOnboardingTasks();
    expect(tasks.length).toBeGreaterThan(4);
    expect(tasks.every((task) => task.done === false)).toBe(true);
    expect(new Set(tasks.map((task) => task.key)).size).toBe(tasks.length);
  });

  it('calculates completion progress', () => {
    expect(onboardingProgress([])).toEqual({ total: 0, done: 0, percent: 0 });
    expect(onboardingProgress([{ done: true }, { done: false }, { done: true }, { done: false }])).toEqual({
      total: 4,
      done: 2,
      percent: 50,
    });
    expect(onboardingProgress([{ done: true }, { done: true }])).toEqual({
      total: 2,
      done: 2,
      percent: 100,
    });
  });
});
