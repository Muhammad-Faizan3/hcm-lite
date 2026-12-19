import { NextResponse } from 'next/server';
import { json, readJson, route, type RouteContext } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { assertEmployeeAccess, normalizeExpiryDate, toDocumentMeta } from '@/lib/documents';
import { httpError, logAudit } from '@/lib/helpers';
import { EmployeeDocument, User } from '@/lib/models';

export const runtime = 'nodejs';

type DocumentContext = RouteContext<{ id: string; docId: string }>;

export const GET = route<{ id: string; docId: string }>(async (req, ctx: DocumentContext) => {
  const actor = await requireUser(req);
  const { id, docId } = await ctx.params;
  assertEmployeeAccess(actor, id);

  const document = await EmployeeDocument.findOne({ _id: docId, user: id }).select('+data');
  if (!document) throw httpError(404, 'Document not found');

  const fallback = document.name.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '_');
  return new NextResponse(new Uint8Array(document.data), {
    headers: {
      'Content-Type': document.mimeType,
      'Content-Length': String(document.size),
      'Content-Disposition': `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(document.name)}`,
      'Cache-Control': 'private, no-store',
    },
  });
});

export const PUT = route<{ id: string; docId: string }>(async (req, ctx: DocumentContext) => {
  const actor = await requireUser(req);
  const { id, docId } = await ctx.params;
  assertEmployeeAccess(actor, id);

  const document = await EmployeeDocument.findOne({ _id: docId, user: id });
  if (!document) throw httpError(404, 'Document not found');

  const body = await readJson<Record<string, unknown>>(req);
  if (!Object.prototype.hasOwnProperty.call(body, 'expiryDate')) {
    throw httpError(400, 'Expiry date is required');
  }
  document.expiryDate = normalizeExpiryDate(body.expiryDate);
  await document.save();
  await logAudit(actor, 'UPDATE', 'Employee document', `${document.kind} ${document.name}: expiry ${document.expiryDate || 'cleared'}`);
  return json(toDocumentMeta(document));
});

export const DELETE = route<{ id: string; docId: string }>(async (req, ctx: DocumentContext) => {
  const actor = await requireUser(req);
  const { id, docId } = await ctx.params;
  assertEmployeeAccess(actor, id);

  const owner = await User.findById(id).select('name');
  if (!owner) throw httpError(404, 'Employee not found');
  const document = await EmployeeDocument.findOneAndDelete({ _id: docId, user: id });
  if (!document) throw httpError(404, 'Document not found');

  await logAudit(actor, 'DELETE', 'Employee document', `${owner.name}: ${document.kind} ${document.name}`);
  return json({ ok: true });
});
