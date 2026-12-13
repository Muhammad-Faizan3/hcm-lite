import type { FilterQuery } from 'mongoose';
import { json, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { AuditLog, type IAuditLog } from '@/lib/models';
import { escapeRegex } from '@/lib/utils';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin');

  const search = req.nextUrl.searchParams.get('q');
  const q: FilterQuery<IAuditLog> = search
    ? {
        $or: ['actorName', 'action', 'entity', 'details'].map((field) => ({
          [field]: new RegExp(escapeRegex(String(search)), 'i'),
        })),
      }
    : {};
  return json(await AuditLog.find(q).sort({ createdAt: -1 }).limit(200));
});
