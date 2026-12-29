import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProjectProgress,
  computeProjectTotals,
  computeScopeProgress,
  computeSectionProgress,
  formatItemQuantityDisplay,
  formatItemTotalDisplay,
  resolveItemNotes,
} from './progress';
import { buildDefaultScopes } from './catalog';
import { BoqItem, UNPRICED_NOTE } from '../types/domain';

function makeItem(overrides: Partial<BoqItem>): BoqItem {
  return {
    id: overrides.id ?? 'item-1',
    scopeId: overrides.scopeId ?? 'new_build',
    sectionId: overrides.sectionId ?? 'earthworks',
    code: overrides.code ?? 'EW-01',
    location: overrides.location ?? 'المبنى الرئيسي',
    description: overrides.description ?? 'حفر عام',
    measurementType: overrides.measurementType ?? 'volume',
    unit: overrides.unit ?? 'm3',
    status: overrides.status ?? 'measured',
    quantity: overrides.quantity !== undefined ? overrides.quantity : 100,
    formulaText: overrides.formulaText ?? '10 * 10 * 1',
    unitRate: overrides.unitRate !== undefined ? overrides.unitRate : 50,
    rateBreakdown: null,
    notes: overrides.notes ?? '',
    assumptionNote: overrides.assumptionNote ?? '',
    manualOverride: overrides.manualOverride ?? false,
    updatedAt: overrides.updatedAt ?? '2026-12-25T00:00:00.000Z',
  };
}

describe('computeSectionProgress & computeProjectProgress (multi-scope v2)', () => {
  it('excludes unpriced from completed count and excludes not_applicable from denominator', () => {
    const items: BoqItem[] = [
      makeItem({ id: '1', status: 'measured' }),
      makeItem({ id: '2', status: 'assumed', assumptionNote: 'افتراض عمق 1.5م' }),
      makeItem({ id: '3', status: 'unpriced', quantity: null, unitRate: null }),
      makeItem({ id: '4', status: 'not_started', quantity: null, unitRate: null }),
      makeItem({ id: '5', status: 'not_applicable' }),
    ];

    const res = computeSectionProgress(items, true);
    assert.equal(res.measured, 1);
    assert.equal(res.assumed, 1);
    assert.equal(res.unpriced, 1);
    assert.equal(res.notStarted, 1);
    assert.equal(res.notApplicable, 1);
    assert.equal(res.activeTotal, 4);
    assert.equal(res.completedCount, 2);
    assert.equal(res.percentComplete, 50);
  });

  it('excludes deactivated scope items from progress and totals without deleting them', () => {
    const scopes = buildDefaultScopes(['new_build', 'extension'], 'villas');
    const items: BoqItem[] = [
      makeItem({ id: 'nb-1', scopeId: 'new_build', sectionId: 'earthworks', quantity: 10, unitRate: 100 }),
      makeItem({ id: 'ex-1', scopeId: 'extension', sectionId: 'ext_inspection_strengthening', quantity: 1, unitRate: 2500 }),
    ];

    // Both active
    const totalsBoth = computeProjectTotals({ items, scopes, vatEnabled: false, vatRate: 5 });
    assert.equal(totalsBoth.byScope.length, 2);
    assert.equal(totalsBoth.subtotal, 3500);
    assert.equal(totalsBoth.vatAmount, 0);
    assert.equal(totalsBoth.grandTotal, 3500);

    // Deactivate extension
    scopes.extension.active = false;
    const progressAfter = computeProjectProgress(scopes, items);
    assert.equal(progressAfter.activeTotal, 1);
    assert.equal(progressAfter.completedCount, 1);
    assert.equal(progressAfter.percentComplete, 100);

    const extProgress = computeScopeProgress(scopes.extension, items);
    assert.equal(extProgress.activeTotal, 0);

    const totalsAfter = computeProjectTotals({ items, scopes, vatEnabled: true, vatRate: 5 });
    assert.equal(totalsAfter.byScope.length, 1);
    assert.equal(totalsAfter.subtotal, 1000);
    assert.equal(totalsAfter.vatAmount, 50);
    assert.equal(totalsAfter.grandTotal, 1050);
    // Original item array still preserves extension item
    assert.equal(items.length, 2);
  });
});

describe('unpriced formatting & mandatory note', () => {
  it('never displays 0.00 for unpriced items and forces UNPRICED_NOTE', () => {
    const item = makeItem({ status: 'unpriced', quantity: 0, unitRate: 0, notes: '' });
    assert.equal(formatItemQuantityDisplay(item), 'غير مسعّر');
    assert.equal(formatItemTotalDisplay(item), 'غير مسعّر');
    assert.equal(resolveItemNotes(item), UNPRICED_NOTE);
  });

  it('computes per-scope subtotals while excluding unpriced and not_applicable', () => {
    const scopes = buildDefaultScopes(['new_build', 'completion'], 'commercial');
    const items: BoqItem[] = [
      makeItem({ id: '1', scopeId: 'new_build', sectionId: 'earthworks', quantity: 20, unitRate: 30 }), // 600
      makeItem({ id: '2', scopeId: 'new_build', sectionId: 'earthworks', status: 'unpriced', quantity: null, unitRate: null }),
      makeItem({ id: '3', scopeId: 'completion', sectionId: 'cmp_repairs_treatment', quantity: 5, unitRate: 200 }), // 1000
      makeItem({ id: '4', scopeId: 'completion', sectionId: 'cmp_repairs_treatment', status: 'not_applicable', quantity: 50, unitRate: 100 }),
    ];

    const totals = computeProjectTotals({ items, scopes, vatEnabled: false, vatRate: 5 });
    const nb = totals.byScope.find((s) => s.scopeId === 'new_build');
    const cmp = totals.byScope.find((s) => s.scopeId === 'completion');
    assert.equal(nb?.subtotal, 600);
    assert.equal(nb?.unpricedItemsCount, 1);
    assert.equal(cmp?.subtotal, 1000);
    assert.equal(cmp?.notApplicableCount, 1);
    assert.equal(totals.grandTotal, 1600);
  });
});
