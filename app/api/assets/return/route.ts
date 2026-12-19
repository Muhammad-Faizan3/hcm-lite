import { json, readJson, route } from '@/lib/api';
import { canManageAssets, requireUser } from '@/lib/auth';
import { normalizeReturn, statusAfterReturn } from '@/lib/assets';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Asset, AssetAssignment, User } from '@/lib/models';

const POPULATE = [{ path: 'currentHolder', select: 'name empId department designation' }];

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageAssets(actor.role)) throw httpError(403, 'You cannot manage assets');

  const body = await readJson<Record<string, unknown>>(req);
  const assetId = String(body.asset ?? '').trim();
  if (!assetId) throw httpError(400, 'Asset is required');

  const asset = await Asset.findById(assetId);
  if (!asset) throw httpError(404, 'Asset not found');
  const assignment = await AssetAssignment.findOne({ asset: asset._id, returnedAt: { $exists: false } })
    .populate('employee', 'name');
  if (!assignment) throw httpError(404, 'No active assignment found for this asset');

  const data = normalizeReturn(body);
  assignment.returnedAt = new Date();
  assignment.returnedBy = actor._id;
  assignment.conditionOnReturn = data.conditionOnReturn;
  assignment.notes = data.notes || assignment.notes;
  await assignment.save();

  asset.status = statusAfterReturn(data.conditionOnReturn);
  asset.condition = data.conditionOnReturn;
  asset.currentHolder = undefined;
  asset.assignedAt = undefined;
  await asset.save();

  const employee = assignment.employee as { _id?: unknown; name?: string };
  await logAudit(actor, 'return', 'asset', `${asset.tag} <- ${employee.name || 'Employee'}`);
  if (employee._id && String(employee._id) !== String(actor._id)) {
    const exists = await User.exists({ _id: employee._id, active: true });
    if (exists) await notify(employee._id as string, `Asset returned: ${asset.tag} · ${asset.name}`, '/assets');
  }

  const populated = await Asset.findById(asset._id).populate(POPULATE);
  return json({ asset: populated!.toObject(), assignment });
});
