import type { AuthUser } from './auth';
import { httpError } from './helpers';
import { DOCUMENT_KINDS, type DocumentKind, type EmployeeDocumentMeta } from './models';

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024;
export const DOCUMENT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;

export function assertEmployeeAccess(actor: AuthUser, employeeId: string): void {
  if (actor.role === 'admin' || actor.role === 'hr' || String(actor._id) === employeeId) return;
  throw httpError(403, 'You can only access your own documents');
}

export function isDocumentKind(value: string): value is DocumentKind {
  return (DOCUMENT_KINDS as readonly string[]).includes(value);
}

export function toDocumentMeta(document: {
  _id: unknown;
  kind: DocumentKind;
  name: string;
  mimeType: string;
  size: number;
  createdAt: Date;
}): EmployeeDocumentMeta {
  return {
    _id: String(document._id),
    kind: document.kind,
    name: document.name,
    mimeType: document.mimeType,
    size: document.size,
    createdAt: document.createdAt,
  };
}
