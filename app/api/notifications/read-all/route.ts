import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Notification } from '@/lib/models';

export const PUT = route(async (req) => {
  const user = await requireUser(req);
  await Notification.updateMany({ user: user._id, read: false }, { read: true });
  return json({ ok: true });
});
