import { json, route, type RouteContext } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import {
  DOCUMENT_MIME_TYPES,
  MAX_DOCUMENT_BYTES,
  assertEmployeeAccess,
  isDocumentKind,
  normalizeExpiryDate,
  toDocumentMeta,
} from '@/lib/documents';
import { httpError, logAudit } from '@/lib/helpers';
import { EmployeeDocument, User } from '@/lib/models';

export const runtime = 'nodejs';

type IdContext = RouteContext<{ id: string }>;

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;
  assertEmployeeAccess(actor, id);

  if (!(await User.exists({ _id: id }))) throw httpError(404, 'Employee not found');
  const documents = await EmployeeDocument.find({ user: id }).sort({ createdAt: -1 });
  return json(documents.map((document) => toDocumentMeta(document)));
});

export const POST = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const { id } = await ctx.params;
  assertEmployeeAccess(actor, id);

  const owner = await User.findById(id).select('name');
  if (!owner) throw httpError(404, 'Employee not found');

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw httpError(400, 'Upload a file using a multipart form');
  }

  const kind = String(form.get('kind') || '');
  if (!isDocumentKind(kind)) throw httpError(400, 'Choose a valid document type');
  const expiryDate = normalizeExpiryDate(form.get('expiryDate'));

  const file = form.get('file');
  if (!file || typeof file === 'string') throw httpError(400, 'Choose a file to upload');
  if (file.size === 0) throw httpError(400, 'The selected file is empty');
  if (file.size > MAX_DOCUMENT_BYTES) throw httpError(400, 'The file must be 5 MB or smaller');

  const mimeType = file.type || 'application/octet-stream';
  if (!(DOCUMENT_MIME_TYPES as readonly string[]).includes(mimeType)) {
    throw httpError(400, 'Only PDF, JPG, PNG or WebP files are allowed');
  }

  const name = file.name.replace(/[\\/\r\n"]/g, '_').trim().slice(0, 200) || 'document';
  const document = await EmployeeDocument.create({
    user: owner._id,
    kind,
    name,
    mimeType,
    size: file.size,
    data: Buffer.from(await file.arrayBuffer()),
    expiryDate,
    uploadedBy: actor._id,
  });

  await logAudit(actor, 'UPLOAD', 'Employee document', `${owner.name}: ${kind} ${name}`);
  return json(toDocumentMeta(document), 201);
});
