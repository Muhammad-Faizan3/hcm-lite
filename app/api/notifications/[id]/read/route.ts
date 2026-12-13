import { json, route, type RouteContext } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Notification } from '@/lib/models';

export const PUT = route<{ id: string }>(async (req, ctx: RouteContext<{ id: string }>) => {
  const user = await requireUser(req);
  const { id } = await ctx.params;
  await Notification.updateOne({ _id: id, user: user._id }, { read: true });
  return json({ ok: true });
});
