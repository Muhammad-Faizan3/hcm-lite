import { httpError } from './helpers';
import {
  ASSET_CATEGORIES,
  ASSET_CONDITIONS,
  ASSET_STATUSES,
  type AssetCategory,
  type AssetCondition,
  type AssetStatus,
  type IAsset,
} from './models';
import { isYmd } from './utils';

const text = (value: unknown, max = 200): string => String(value ?? '').trim().slice(0, max);
const has = (body: Record<string, unknown>, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(body, key);

const oneOf = <T extends string>(
  value: unknown,
  allowed: readonly T[],
  label: string,
  fallback?: T,
): T | undefined => {
  const raw = text(value, 40).toLowerCase();
  if (!raw) return fallback;
  if (!(allowed as readonly string[]).includes(raw)) {
    throw httpError(400, `${label} must be one of: ${allowed.join(', ')}`);
  }
  return raw as T;
};

const positiveId = (value: unknown, label: string): string => {
  const id = text(value, 120);
  if (!id) throw httpError(400, `${label} is required`);
  return id;
};

/** Validate an asset. Pass `partial` when applying an update. */
export function normalizeAsset(body: Record<string, unknown>, partial = false): Partial<IAsset> {
  const out: Partial<IAsset> = {};

  if (!partial || has(body, 'tag')) {
    const tag = text(body.tag, 60).toUpperCase().replace(/\s+/g, '-');
    if (!tag) throw httpError(400, 'Asset tag is required');
    out.tag = tag;
  }
  if (!partial || has(body, 'name')) {
    const name = text(body.name, 160);
    if (!name) throw httpError(400, 'Asset name is required');
    out.name = name;
  }
  if (!partial || has(body, 'category')) {
    out.category = oneOf(body.category, ASSET_CATEGORIES, 'Asset category', 'other') as AssetCategory;
  }
  if (!partial || has(body, 'brand')) out.brand = text(body.brand, 100) || undefined;
  if (!partial || has(body, 'model')) out.model = text(body.model, 100) || undefined;
  if (!partial || has(body, 'serial')) out.serial = text(body.serial, 120) || undefined;
  if (!partial || has(body, 'vendor')) out.vendor = text(body.vendor, 120) || undefined;
  if (!partial || has(body, 'location')) out.location = text(body.location, 160) || undefined;
  if (!partial || has(body, 'notes')) out.notes = text(body.notes, 2000) || undefined;
  if (!partial || has(body, 'purchaseDate')) {
    const date = text(body.purchaseDate, 10);
    if (date && !isYmd(date)) throw httpError(400, 'Purchase date must be a valid date');
    out.purchaseDate = date || undefined;
  }
  if (!partial || has(body, 'purchaseCost')) {
    if (body.purchaseCost === '' || body.purchaseCost === null || body.purchaseCost === undefined) {
      out.purchaseCost = undefined;
    } else {
      const cost = Number(body.purchaseCost);
      if (!Number.isFinite(cost) || cost < 0) {
        throw httpError(400, 'Purchase cost cannot be negative');
      }
      out.purchaseCost = Math.round(cost * 100) / 100;
    }
  }
  if (!partial || has(body, 'status')) {
    out.status = oneOf(body.status, ASSET_STATUSES, 'Asset status', 'available') as AssetStatus;
  }
  if (!partial || has(body, 'condition')) {
    out.condition = oneOf(body.condition, ASSET_CONDITIONS, 'Asset condition', 'good') as AssetCondition;
  }
  return out;
}

export function assertAssetStatusTransition(from: AssetStatus, to: AssetStatus): void {
  if (from === to) return;
  if (from === 'assigned') {
    throw httpError(400, 'Return the assigned asset before changing its status');
  }
  if (from === 'retired') {
    throw httpError(400, 'A retired asset cannot be reactivated');
  }
}

export function normalizeAssign(body: Record<string, unknown>): {
  asset: string;
  employee: string;
  conditionOnAssign: AssetCondition;
  notes?: string;
} {
  return {
    asset: positiveId(body.asset, 'Asset'),
    employee: positiveId(body.employee, 'Employee'),
    conditionOnAssign: oneOf(
      body.conditionOnAssign,
      ASSET_CONDITIONS,
      'Condition',
      'good',
    ) as AssetCondition,
    notes: text(body.notes, 2000) || undefined,
  };
}

export function normalizeReturn(body: Record<string, unknown>): {
  conditionOnReturn: AssetCondition;
  notes?: string;
} {
  return {
    conditionOnReturn: oneOf(
      body.conditionOnReturn,
      ASSET_CONDITIONS,
      'Condition',
      'good',
    ) as AssetCondition,
    notes: text(body.notes, 2000) || undefined,
  };
}

export function statusAfterReturn(condition: AssetCondition): AssetStatus {
  return condition === 'poor' || condition === 'broken' ? 'maintenance' : 'available';
}

export interface AssetStats {
  total: number;
  available: number;
  assigned: number;
  maintenance: number;
  retired: number;
  activeAssignments: number;
}

export function assetStats(
  assets: Array<{ status: AssetStatus }>,
  assignments: Array<{ returnedAt?: Date | null }> = [],
): AssetStats {
  return {
    total: assets.length,
    available: assets.filter((asset) => asset.status === 'available').length,
    assigned: assets.filter((asset) => asset.status === 'assigned').length,
    maintenance: assets.filter((asset) => asset.status === 'maintenance').length,
    retired: assets.filter((asset) => asset.status === 'retired').length,
    activeAssignments: assignments.filter((assignment) => !assignment.returnedAt).length,
  };
}

export function assertCanAssign(asset: Pick<IAsset, 'status'>, active: unknown | null): void {
  if (active) throw httpError(400, 'This asset is already assigned');
  if (asset.status === 'assigned') throw httpError(400, 'This asset is already assigned');
  if (asset.status === 'retired') throw httpError(400, 'A retired asset cannot be assigned');
  if (asset.status === 'maintenance') throw httpError(400, 'An asset under maintenance cannot be assigned');
}
