import { json, route } from '@/lib/api';
import { isHrRole, requireUser } from '@/lib/auth';
import { DOCUMENT_ALERT_DAYS, documentExpiry, expirySummary } from '@/lib/documents';
import { EmployeeDocument, type DocumentKind, type DocumentExpiryStatus } from '@/lib/models';

const USER_FIELDS = 'name empId department designation';

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const canManage = isHrRole(actor.role);
  const query = canManage
    ? { expiryDate: { $exists: true, $ne: null } }
    : { user: actor._id, expiryDate: { $exists: true, $ne: null } };

  const documents = await EmployeeDocument.find(query)
    .populate('user', USER_FIELDS)
    .sort({ expiryDate: 1 })
    .limit(500);

  const items = documents.map((document) => {
    const employee = document.user as unknown as {
      _id: unknown;
      name: string;
      empId?: string;
      department?: string;
      designation?: string;
    };
    return {
      _id: String(document._id),
      name: document.name,
      kind: document.kind as DocumentKind,
      employee: {
        _id: String(employee._id),
        name: employee.name,
        empId: employee.empId,
        department: employee.department,
        designation: employee.designation,
      },
      ...documentExpiry(document),
    };
  });

  const summary = expirySummary(items as Array<{ expiryStatus: DocumentExpiryStatus }>);

  const params = req.nextUrl.searchParams;
  const status = params.get('status');
  const search = params.get('q')?.trim().toLowerCase();
  const filtered = items.filter((item) => {
    if (status && status !== 'all' && item.expiryStatus !== status) return false;
    if (!search) return true;
    return `${item.employee.name} ${item.employee.empId || ''} ${item.name} ${item.kind}`
      .toLowerCase()
      .includes(search);
  });

  return json({ items: filtered, summary, alertDays: DOCUMENT_ALERT_DAYS, canManage });
});
