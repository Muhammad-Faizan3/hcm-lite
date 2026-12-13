import { json, readJson, route } from '@/lib/api';
import { requireRole, requireUser } from '@/lib/auth';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Announcement, User } from '@/lib/models';

interface AnnouncementBody {
  title?: string;
  body?: string;
}

export const GET = route(async (req) => {
  await requireUser(req);
  const rows = await Announcement.find().populate('author', 'name').sort({ createdAt: -1 }).limit(50);
  return json(rows);
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  requireRole(actor, 'admin', 'hr');
  const { title, body } = await readJson<AnnouncementBody>(req);
  if (!title || !body) throw httpError(400, 'Title and message are required');

  const announcement = await Announcement.create({ title, body, author: actor._id });
  const users = await User.find({ active: true }).select('_id');
  await Promise.all(
    users
      .filter((u) => String(u._id) !== String(actor._id))
      .map((u) => notify(u._id, `New announcement: ${title}`, '/announcements')),
  );
  await logAudit(actor, 'CREATE', 'Announcement', title);
  return json(announcement, 201);
});
