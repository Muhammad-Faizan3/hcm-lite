import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_ALERT_DAYS,
  documentExpiry,
  expirySummary,
  normalizeExpiryDate,
  toDocumentMeta,
} from '@/lib/documents';

const badRequest = expect.objectContaining({ status: 400 });
const today = new Date(2026, 0, 15);

const doc = (expiryDate?: string) => ({
  _id: '64a1b2c3d4e5f6a7b8c9d0e1',
  kind: 'cnic' as const,
  name: 'CNIC.pdf',
  mimeType: 'application/pdf',
  size: 1024,
  expiryDate,
  createdAt: new Date(2025, 11, 1),
});

describe('document expiry validation', () => {
  it('accepts empty values and valid dates', () => {
    expect(normalizeExpiryDate(null)).toBeUndefined();
    expect(normalizeExpiryDate('')).toBeUndefined();
    expect(normalizeExpiryDate('  ')).toBeUndefined();
    expect(normalizeExpiryDate('2026-04-20')).toBe('2026-04-20');
  });

  it('rejects malformed dates', () => {
    expect(() => normalizeExpiryDate('20-04-2026')).toThrow(badRequest);
    expect(() => normalizeExpiryDate('2026-02-30')).toThrow(badRequest);
    expect(() => normalizeExpiryDate('tomorrow')).toThrow(badRequest);
  });
});

describe('document expiry status', () => {
  it('reports no expiry when no date is tracked', () => {
    expect(documentExpiry(doc(), today)).toEqual({ daysLeft: null, expiryStatus: 'none' });
  });

  it('classifies valid, expiring and expired documents', () => {
    expect(documentExpiry(doc('2026-12-31'), today)).toMatchObject({
      daysLeft: 350,
      expiryStatus: 'valid',
    });
    expect(documentExpiry(doc('2026-02-01'), today)).toMatchObject({
      daysLeft: 17,
      expiryStatus: 'expiring',
    });
    expect(documentExpiry(doc('2026-01-15'), today)).toMatchObject({
      daysLeft: 0,
      expiryStatus: 'expiring',
    });
    expect(documentExpiry(doc('2026-01-10'), today)).toMatchObject({
      daysLeft: -5,
      expiryStatus: 'expired',
    });
  });

  it('uses the 30-day alert window', () => {
    expect(DOCUMENT_ALERT_DAYS).toBe(30);
    expect(documentExpiry(doc('2026-02-14'), today).expiryStatus).toBe('expiring');
    expect(documentExpiry(doc('2026-02-15'), today).expiryStatus).toBe('valid');
  });

  it('includes expiry fields in document metadata', () => {
    const meta = toDocumentMeta(doc('2026-01-20'), today);
    expect(meta.expiryDate).toBe('2026-01-20');
    expect(meta.daysLeft).toBe(5);
    expect(meta.expiryStatus).toBe('expiring');
    expect(meta.name).toBe('CNIC.pdf');
  });
});

describe('expiry summary', () => {
  it('counts statuses and alertable documents', () => {
    const summary = expirySummary([
      { expiryStatus: 'valid' },
      { expiryStatus: 'valid' },
      { expiryStatus: 'expiring' },
      { expiryStatus: 'expired' },
    ]);
    expect(summary).toEqual({ tracked: 4, valid: 2, expiring: 1, expired: 1, alerts: 2 });
    expect(expirySummary([])).toEqual({ tracked: 0, valid: 0, expiring: 0, expired: 0, alerts: 0 });
  });
});
