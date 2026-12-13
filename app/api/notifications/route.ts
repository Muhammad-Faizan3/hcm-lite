import { json, route } from '@/lib/api';
import { requireUser } from '@/lib/auth';
import { Notification } from '@/lib/models';

export const GET = route(async (req) => {
  const user = await requireUser(req);
  const items = await Notification.find({ user: user._id }).sort({ createdAt: -1 }).limit(50);
  const unread = await Notification.countDocuments({ user: user._id, read: false });
  return json({ items, unread });
});
