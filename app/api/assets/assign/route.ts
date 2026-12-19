import { json, readJson, route } from '@/lib/api';
import { canManageAssets, requireUser } from '@/lib/auth';
import { assertCanAssign, normalizeAssign } from '@/lib/assets';
import { httpError, logAudit, notify } from '@/lib/helpers';
import { Asset, AssetAssignment, User } from '@/lib/models';

const POPULATE = [{ path: 'currentHolder', select: 'name empId department designation' }];

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageAssets(actor.role)) throw httpError(403, 'You cannot manage assets');

  const body = await readJson<Record<string, unknown>>(req);
  const data = normalizeAssign(body);

  const asset = await Asset.findById(data.asset);
  if (!asset) throw httpError(404, 'Asset not found');
  const active = await AssetAssignment.findOne({ asset: asset._id, returnedAt: { $exists: false } });
  assertCanAssign(asset, active);

  const employee = await User.findOne({ _id: data.employee, active: true }).select('name');
  if (!employee) throw httpError(404, 'Employee not found or inactive');

  const assignment = await AssetAssignment.create({
    asset: asset._id,
    employee: employee._id,
    assignedBy: actor._id,
    conditionOnAssign: data.conditionOnAssign,
    notes: data.notes,
  });
  asset.status = 'assigned';
  asset.condition = data.conditionOnAssign;
  asset.currentHolder = employee._id;
  asset.assignedAt = new Date();
  await asset.save();

  await logAudit(actor, 'assign', 'asset', `${asset.tag} -> ${employee.name}`);
  if (String(employee._id) !== String(actor._id)) {
    await notify(employee._id, `Asset assigned to you: ${asset.tag} · ${asset.name}`, '/assets');
  }

  const populated = await Asset.findById(asset._id).populate(POPULATE);
  return json({ asset: populated!.toObject(), assignment }, 201);
});
