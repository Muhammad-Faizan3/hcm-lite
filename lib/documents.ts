import { isHrRole, type AuthUser } from './auth';
import { httpError } from './helpers';
import {
  DOCUMENT_KINDS,
  type DocumentExpiryStatus,
  type DocumentKind,
  type EmployeeDocumentMeta,
} from './models';
import { isYmd, parseYmd, ymd } from './utils';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

/** A document is flagged this many days before it expires. */
export const DOCUMENT_ALERT_DAYS = 30;

export function assertEmployeeAccess(actor: AuthUser, employeeId: string): void {
  if (isHrRole(actor.role) || String(actor._id) === employeeId) return;
  throw httpError(403, 'You can only access your own documents');
}

export function isDocumentKind(value: string): value is DocumentKind {
  return (DOCUMENT_KINDS as readonly string[]).includes(value);
}

export function normalizeExpiryDate(value: unknown): string | undefined {
  if (value === null || value === undefined || String(value).trim() === '') return undefined;
  const date = String(value).trim();
  if (!isYmd(date)) throw httpError(400, 'Expiry date must be a valid date');
  return date;
}

export interface ExpiryInfo {
  expiryDate?: string;
  daysLeft: number | null;
  expiryStatus: DocumentExpiryStatus;
}

/** Days remaining until expiry; negative means already expired. */
export function documentExpiry(
  document: { expiryDate?: string | null },
  now: Date = new Date(),
): ExpiryInfo {
  const expiryDate = document.expiryDate || undefined;
  if (!expiryDate) return { daysLeft: null, expiryStatus: 'none' };

  const today = parseYmd(ymd(now));
  const expiry = parseYmd(expiryDate);
  const daysLeft = Math.round((expiry.getTime() - today.getTime()) / 86_400_000);
  const expiryStatus: DocumentExpiryStatus =
    daysLeft < 0 ? 'expired' : daysLeft <= DOCUMENT_ALERT_DAYS ? 'expiring' : 'valid';
  return { expiryDate, daysLeft, expiryStatus };
}

export function toDocumentMeta(
  document: {
    _id: unknown;
    kind: DocumentKind;
    name: string;
    mimeType: string;
    size: number;
    expiryDate?: string | null;
    createdAt: Date;
  },
  now: Date = new Date(),
): EmployeeDocumentMeta {
  return {
    _id: String(document._id),
    kind: document.kind,
    name: document.name,
    mimeType: document.mimeType,
    size: document.size,
    createdAt: document.createdAt,
    ...documentExpiry(document, now),
  };
}

export interface ExpirySummary {
  tracked: number;
  valid: number;
  expiring: number;
  expired: number;
  alerts: number;
}

export function expirySummary(items: Array<{ expiryStatus: DocumentExpiryStatus }>): ExpirySummary {
  const valid = items.filter((item) => item.expiryStatus === 'valid').length;
  const expiring = items.filter((item) => item.expiryStatus === 'expiring').length;
  const expired = items.filter((item) => item.expiryStatus === 'expired').length;
  return { tracked: items.length, valid, expiring, expired, alerts: expiring + expired };
}
