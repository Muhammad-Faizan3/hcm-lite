import { json, readJson, route, type RouteContext } from '@/lib/api';
import { canManageAssets, requireUser } from '@/lib/auth';
import { assertAssetStatusTransition, normalizeAsset } from '@/lib/assets';
import { httpError, logAudit } from '@/lib/helpers';
import { Asset, AssetAssignment } from '@/lib/models';

type IdContext = RouteContext<{ id: string }>;

const POPULATE = [{ path: 'currentHolder', select: 'name empId department designation' }];
const HISTORY_POPULATE = [
  { path: 'employee', select: 'name empId department designation' },
  { path: 'assignedBy', select: 'name' },
  { path: 'returnedBy', select: 'name' },
];

export const GET = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  const manage = canManageAssets(actor.role);
  const { id } = await ctx.params;

  const asset = await Asset.findById(id).populate(POPULATE);
  if (!asset) throw httpError(404, 'Asset not found');
  if (!manage && String((asset.currentHolder as { _id?: unknown })?._id || asset.currentHolder || '') !== String(actor._id)) {
    throw httpError(403, 'You cannot view this asset');
  }

  const assignments = await AssetAssignment.find({ asset: asset._id })
    .populate(HISTORY_POPULATE)
    .sort({ assignedAt: -1 });
  return json({ ...asset.toObject(), assignments });
});

export const PUT = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageAssets(actor.role)) throw httpError(403, 'You cannot manage assets');
  const { id } = await ctx.params;

  const asset = await Asset.findById(id);
  if (!asset) throw httpError(404, 'Asset not found');

  const body = await readJson<Record<string, unknown>>(req);
  const patch = normalizeAsset(body, true);
  if (patch.status && patch.status !== asset.status) {
    assertAssetStatusTransition(asset.status, patch.status);
  }
  if (asset.currentHolder && patch.status && patch.status !== 'assigned') {
    throw httpError(400, 'Return this asset before changing its status');
  }

  Object.assign(asset, patch);
  await asset.save();
  await logAudit(actor, 'update', 'asset', `${asset.tag} · ${asset.name}`);

  const populated = await Asset.findById(asset._id).populate(POPULATE);
  return json(populated!.toObject());
});

export const DELETE = route<{ id: string }>(async (req, ctx: IdContext) => {
  const actor = await requireUser(req);
  if (!canManageAssets(actor.role)) throw httpError(403, 'You cannot manage assets');
  const { id } = await ctx.params;

  const asset = await Asset.findById(id);
  if (!asset) throw httpError(404, 'Asset not found');
  const active = await AssetAssignment.findOne({ asset: asset._id, returnedAt: { $exists: false } });
  if (active || asset.currentHolder) {
    throw httpError(400, 'Return this asset before deleting it');
  }

  await AssetAssignment.deleteMany({ asset: asset._id });
  await asset.deleteOne();
  await logAudit(actor, 'delete', 'asset', `${asset.tag} · ${asset.name}`);
  return json({ ok: true });
});
