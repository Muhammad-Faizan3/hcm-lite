import type { FilterQuery } from 'mongoose';
import { json, readJson, route } from '@/lib/api';
import { canManageAssets, requireUser } from '@/lib/auth';
import { assetStats, normalizeAsset } from '@/lib/assets';
import { httpError, logAudit } from '@/lib/helpers';
import { Asset, AssetAssignment, type IAsset } from '@/lib/models';
import { escapeRegex } from '@/lib/utils';

const POPULATE = [{ path: 'currentHolder', select: 'name empId department designation' }];

export const GET = route(async (req) => {
  const actor = await requireUser(req);
  const manage = canManageAssets(actor.role);

  const params = req.nextUrl.searchParams;
  const q: FilterQuery<IAsset> = manage ? {} : { currentHolder: actor._id };
  const status = params.get('status');
  if (status && status !== 'all') q.status = status;
  const category = params.get('category');
  if (category && category !== 'all') q.category = category;
  const search = params.get('q');
  if (search) {
    const pattern = new RegExp(escapeRegex(search), 'i');
    q.$or = ['tag', 'name', 'brand', 'model', 'serial', 'location'].map((field) => ({ [field]: pattern }));
  }

  const assets = await Asset.find(q).populate(POPULATE).sort({ tag: 1 }).limit(500);
  const assignments = await AssetAssignment.find(manage ? {} : { employee: actor._id })
    .populate('asset', 'tag name')
    .populate('employee', 'name empId department')
    .sort({ assignedAt: -1 })
    .limit(300);

  return json({
    items: assets,
    summary: assetStats(assets, assignments),
    assignments,
    canManage: manage,
  });
});

export const POST = route(async (req) => {
  const actor = await requireUser(req);
  if (!canManageAssets(actor.role)) throw httpError(403, 'You cannot manage assets');

  const body = await readJson<Record<string, unknown>>(req);
  const payload = normalizeAsset(body);
  const asset = await Asset.create({ ...payload, createdBy: actor._id });
  await logAudit(actor, 'create', 'asset', `${asset.tag} · ${asset.name}`);

  const populated = await Asset.findById(asset._id).populate(POPULATE);
  return json(populated!.toObject(), 201);
});
