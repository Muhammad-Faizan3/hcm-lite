import { json, route, type RouteContext } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { httpError, logAudit } from '@/lib/helpers';
import { Announcement } from '@/lib/models';

export const DELETE = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');
  const { id } = await ctx.params;

  const announcement = await Announcement.findByIdAndDelete(id);
  if (!announcement) throw httpError(404, 'Announcement not found');
  await logAudit(actor, 'DELETE', 'Announcement', announcement.title);
  return json({ ok: true });
});
