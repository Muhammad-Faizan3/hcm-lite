import { json, route } from '@/lib/api';
import { isHrRole, requireUser } from '@/lib/auth';
import { documentExpiry } from '@/lib/documents';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { EmployeeDocument, Notification } from '@/lib/models';

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!isHrRole(actor.role)) throw httpError(403, 'You cannot send document reminders');

  const documents = await EmployeeDocument.find({ expiryDate: { $exists: true, $ne: null } })
    .populate('user', 'name');

  let sent = 0;
  let skipped = 0;
  for (const document of documents) {
    const { expiryStatus, daysLeft } = documentExpiry(document);
    if (expiryStatus !== 'expiring' && expiryStatus !== 'expired') continue;

    const employee = document.user as unknown as { _id: unknown; name?: string };
    if (!employee?._id) continue;
    const message =
      expiryStatus === 'expired'
        ? `Expired document: ${document.kind} (${document.name})`
        : `Document expiring in ${daysLeft} days: ${document.kind} (${document.name})`;

    const alreadySent = await Notification.exists({ user: employee._id, message, read: false });
    if (alreadySent) {
      skipped++;
      continue;
    }
    await notify(employee._id as string, message, '/documents/expiry');
    sent++;
  }

  await logAudit(actor, 'REMINDER', 'Employee document', `Expiry reminders: ${sent} sent, ${skipped} skipped`);
  return json({ sent, skipped });
});
