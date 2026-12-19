import { describe, expect, it } from 'vitest';
import {
  assertAssetStatusTransition,
  assertCanAssign,
  assetStats,
  normalizeAsset,
  normalizeAssign,
  normalizeReturn,
  statusAfterReturn,
} from '@/lib/assets';

const badRequest = expect.objectContaining({ status: 400 });

describe('asset validation', () => {
  it('requires a tag and name, and normalizes fields', () => {
    expect(() => normalizeAsset({})).toThrow(badRequest);
    const asset = normalizeAsset({
      tag: '  lap 001 ',
      name: '  MacBook Pro  ',
      category: 'LAPTOP',
      condition: 'EXCELLENT',
      status: 'AVAILABLE',
      brand: '  Apple ',
      purchaseDate: '2026-01-15',
      purchaseCost: '1200.50',
      notes: '  spare  ',
    });
    expect(asset.tag).toBe('LAP-001');
    expect(asset.name).toBe('MacBook Pro');
    expect(asset.category).toBe('laptop');
    expect(asset.condition).toBe('excellent');
    expect(asset.status).toBe('available');
    expect(asset.brand).toBe('Apple');
    expect(asset.purchaseDate).toBe('2026-01-15');
    expect(asset.purchaseCost).toBe(1200.5);
    expect(asset.notes).toBe('spare');
  });

  it('supports partial updates without inventing missing fields', () => {
    const patch = normalizeAsset({ location: ' IT Store ', status: 'maintenance' }, true);
    expect(patch).toEqual({ location: 'IT Store', status: 'maintenance' });
    expect(normalizeAsset({}, true)).toEqual({});
  });

  it('rejects bad categories, statuses, conditions, dates and costs', () => {
    expect(() => normalizeAsset({ tag: 'X', name: 'X', category: 'spaceship' })).toThrow(badRequest);
    expect(() => normalizeAsset({ tag: 'X', name: 'X', status: 'lost' })).toThrow(badRequest);
    expect(() => normalizeAsset({ tag: 'X', name: 'X', condition: 'mint' })).toThrow(badRequest);
    expect(() => normalizeAsset({ tag: 'X', name: 'X', purchaseDate: '15-01-2026' })).toThrow(badRequest);
    expect(() => normalizeAsset({ tag: 'X', name: 'X', purchaseCost: -1 })).toThrow(badRequest);
  });
});

describe('asset status rules', () => {
  it('blocks status changes while assigned or after retirement', () => {
    expect(() => assertAssetStatusTransition('available', 'maintenance')).not.toThrow();
    expect(() => assertAssetStatusTransition('maintenance', 'available')).not.toThrow();
    expect(() => assertAssetStatusTransition('assigned', 'available')).toThrow(badRequest);
    expect(() => assertAssetStatusTransition('retired', 'available')).toThrow(badRequest);
    expect(() => assertAssetStatusTransition('available', 'available')).not.toThrow();
  });

  it('sends damaged returns to maintenance and good returns to available', () => {
    expect(statusAfterReturn('good')).toBe('available');
    expect(statusAfterReturn('excellent')).toBe('available');
    expect(statusAfterReturn('fair')).toBe('available');
    expect(statusAfterReturn('poor')).toBe('maintenance');
    expect(statusAfterReturn('broken')).toBe('maintenance');
  });

  it('only allows assignment of an asset that is free and usable', () => {
    expect(() => assertCanAssign({ status: 'available' }, null)).not.toThrow();
    expect(() => assertCanAssign({ status: 'available' }, {})).toThrow(badRequest);
    expect(() => assertCanAssign({ status: 'assigned' }, null)).toThrow(badRequest);
    expect(() => assertCanAssign({ status: 'maintenance' }, null)).toThrow(badRequest);
    expect(() => assertCanAssign({ status: 'retired' }, null)).toThrow(badRequest);
  });
});

describe('assignment input and stats', () => {
  it('validates assignment and return payloads', () => {
    expect(() => normalizeAssign({})).toThrow(badRequest);
    const assign = normalizeAssign({
      asset: '64a1b2c3d4e5f6a7b8c9d0e1',
      employee: '64a1b2c3d4e5f6a7b8c9d0e2',
      conditionOnAssign: 'FAIR',
      notes: '  handover  ',
    });
    expect(assign.conditionOnAssign).toBe('fair');
    expect(assign.notes).toBe('handover');
    expect(normalizeReturn({}).conditionOnReturn).toBe('good');
    expect(() => normalizeReturn({ conditionOnReturn: 'mint' })).toThrow(badRequest);
  });

  it('counts assets by status and active assignments', () => {
    const summary = assetStats(
      [
        { status: 'available' },
        { status: 'available' },
        { status: 'assigned' },
        { status: 'maintenance' },
        { status: 'retired' },
      ],
      [{ returnedAt: undefined }, {}, { returnedAt: new Date() }],
    );
    expect(summary).toEqual({
      total: 5,
      available: 2,
      assigned: 1,
      maintenance: 1,
      retired: 1,
      activeAssignments: 2,
    });
  });
});
