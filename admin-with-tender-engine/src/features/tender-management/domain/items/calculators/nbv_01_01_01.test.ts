import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  RESOURCE_ID_CRANE,
  RESOURCE_ID_FACILITY_BASE,
  RESOURCE_ID_LARGE_TRUCK,
  RESOURCE_ID_SITE_LEVELING,
  RESOURCE_ID_SMALL_TRUCK,
  RESOURCE_ID_WORKER,
  buildDefaultMarketPriceCatalog,
  cloneCatalogSnapshot,
  computeSellingPrice,
  isPriceStale,
} from '../../priceCatalog';
import {
  buildEmptyMobilizationData,
  computeMobilizationQuantities,
  computeMobilizationRateAnalysis,
  repriceProjectMobilization,
  repriceUnfrozenProjects,
  serializeMobilizationRateAnalysis,
} from './nbv_01_01_01';
import { buildExportEnvelopeV2, validateImportPayload } from '../../validation';
import { buildPreviewProjects } from '../../previewProjects';
import type { FacilityLogRow, MarketPriceResource, TenderProject } from '../../../types/domain';

function makePricedCatalog(): MarketPriceResource[] {
  const now = new Date().toISOString();
  return buildDefaultMarketPriceCatalog().map((r) => {
    switch (r.id) {
      case RESOURCE_ID_LARGE_TRUCK:
        return { ...r, price: 500, updatedAt: now };
      case RESOURCE_ID_SMALL_TRUCK:
        return { ...r, price: 250, updatedAt: now };
      case RESOURCE_ID_CRANE:
        return { ...r, price: 200, minHours: 4, updatedAt: now };
      case RESOURCE_ID_SITE_LEVELING:
        return { ...r, price: 10, updatedAt: now };
      case RESOURCE_ID_FACILITY_BASE:
        return { ...r, price: 150, updatedAt: now };
      case RESOURCE_ID_WORKER:
        return { ...r, price: 120, updatedAt: now };
      default:
        return r;
    }
  });
}

describe('01.01.01 Mobilization reference calculator & market price catalog', () => {
  it('starts all 6 default market price catalog resources with null (unpriced)', () => {
    const starter = buildDefaultMarketPriceCatalog();
    assert.equal(starter.length, 6);
    for (const r of starter) {
      assert.equal(r.price, null, `${r.name} must start with price = null`);
      assert.equal(r.updatedAt, null, `${r.name} must start with updatedAt = null`);
    }
  });

  it('passes mandatory calculation test: Direct Cost = 5,840 and Selling Price (10%+5%+10%) = 7,300', () => {
    const catalog = makePricedCatalog();
    const facilitiesLog: FacilityLogRow[] = [
      {
        id: 'f1',
        equipment: 'مكتب موقع',
        usage: 'إدارة',
        count: '1',
        transportTypeId: RESOURCE_ID_LARGE_TRUCK,
        trips: '3',
        craneHours: '4',
      },
      {
        id: 'f2',
        equipment: 'مخزن صغير',
        usage: 'تخزين',
        count: '1',
        transportTypeId: RESOURCE_ID_SMALL_TRUCK,
        trips: '2',
        craneHours: '0',
      },
    ];
    const data = {
      ...buildEmptyMobilizationData(),
      levelingRows: [{ id: 'l1', place: 'ساحة المكاتب', length: '8', width: '5' }], // 40 m²
      baseRows: [{ id: 'b1', type: 'خرسانة مسبقة الصب', count: '8' }], // 8 bases
      assemblyRows: [{ id: 'a1', work: 'تركيب وتجميع', workers: '4', days: '3' }], // 12 man-days
      craneVisits: '1',
    };

    const result = computeMobilizationRateAnalysis({ facilitiesLog, data, catalog });
    assert.equal(result.hasMissingPrices, false);
    assert.equal(result.quantities.rawCraneHours, 4);
    assert.equal(result.quantities.billableCraneHours, 4);
    assert.equal(result.quantities.levelingAreaSqm, 40);
    assert.equal(result.quantities.basesCount, 8);
    assert.equal(result.quantities.assemblyManDays, 12);
    assert.equal(result.directCost, 5840);

    const sellingPrice = computeSellingPrice(result.directCost, {
      indirectPercent: 10,
      riskPercent: 5,
      profitPercent: 10,
    });
    assert.equal(sellingPrice, 7300);
  });

  it('enforces crane minimum hours rule: raw 0 => 0 even with visits; raw 2 with 1 visit (min 4) => 4', () => {
    const catalog = makePricedCatalog();
    const baseData = { ...buildEmptyMobilizationData(), craneVisits: '2' };

    // raw hours === 0 => billable MUST be 0
    const zeroCrane = computeMobilizationQuantities({
      facilitiesLog: [
        {
          id: 'f1',
          equipment: 'خزان',
          usage: '',
          count: '1',
          transportTypeId: RESOURCE_ID_LARGE_TRUCK,
          trips: '1',
          craneHours: '0',
        },
      ],
      data: baseData,
      catalog,
    });
    assert.equal(zeroCrane.rawCraneHours, 0);
    assert.equal(zeroCrane.billableCraneHours, 0);
    assert.equal(zeroCrane.craneMinApplied, false);

    // raw hours = 2, visits = 1, minHours = 4 => billable = 4
    const bumped = computeMobilizationQuantities({
      facilitiesLog: [
        {
          id: 'f1',
          equipment: 'مكتب',
          usage: '',
          count: '1',
          transportTypeId: RESOURCE_ID_LARGE_TRUCK,
          trips: '1',
          craneHours: '2',
        },
      ],
      data: { ...buildEmptyMobilizationData(), craneVisits: '1' },
      catalog,
    });
    assert.equal(bumped.rawCraneHours, 2);
    assert.equal(bumped.billableCraneHours, 4);
    assert.equal(bumped.craneMinApplied, true);
  });

  it('excludes crane hours on rows whose transport type has includesCrane = true', () => {
    const catalog = [
      ...makePricedCatalog(),
      {
        id: 'res_hiab',
        name: 'سطحة بكرين',
        unit: 'نقلة',
        kind: 'transport' as const,
        price: 700,
        supplier: '',
        updatedAt: new Date().toISOString(),
        includesCrane: true,
        isDefault: false,
      },
    ];
    const result = computeMobilizationQuantities({
      facilitiesLog: [
        {
          id: 'f1',
          equipment: 'مكتب',
          usage: '',
          count: '1',
          transportTypeId: 'res_hiab',
          trips: '2',
          craneHours: '6',
        },
      ],
      data: { ...buildEmptyMobilizationData(), craneVisits: '1' },
      catalog,
    });
    assert.equal(result.rawCraneHours, 0);
    assert.equal(result.billableCraneHours, 0);
  });

  it('treats missing prices as unpriced (null), NEVER as 0', () => {
    const catalog = buildDefaultMarketPriceCatalog(); // all prices null
    const facilitiesLog: FacilityLogRow[] = [
      {
        id: 'f1',
        equipment: 'مكتب',
        usage: '',
        count: '1',
        transportTypeId: RESOURCE_ID_LARGE_TRUCK,
        trips: '3',
        craneHours: '0',
      },
    ];
    const data = buildEmptyMobilizationData();
    const result = computeMobilizationRateAnalysis({ facilitiesLog, data, catalog });
    assert.equal(result.hasMissingPrices, true);
    assert.equal(result.missingPriceCount, 1);
    assert.equal(result.directCost, null);
    assert.equal(computeSellingPrice(result.directCost, { indirectPercent: 10, riskPercent: 5, profitPercent: 10 }), null);
  });

  it('supports project-specific price overrides and flags differsFromCatalog', () => {
    const catalog = makePricedCatalog();
    const data = {
      ...buildEmptyMobilizationData(),
      baseRows: [{ id: 'b1', type: 'قاعدة', count: '4' }],
      priceOverrides: { [RESOURCE_ID_FACILITY_BASE]: 200 },
    };
    const result = computeMobilizationRateAnalysis({ facilitiesLog: [], data, catalog });
    const line = result.lines.find((l) => l.resourceId === RESOURCE_ID_FACILITY_BASE);
    assert.ok(line);
    assert.equal(line.isOverride, true);
    assert.equal(line.differsFromCatalog, true);
    assert.equal(line.catalogPrice, 150);
    assert.equal(line.effectivePrice, 200);
    assert.equal(line.lineTotal, 800);
    assert.equal(result.directCost, 800);
  });

  it('updates unfrozen projects on catalog edit and leaves frozen projects untouched until unfrozen', () => {
    const initialCatalog = makePricedCatalog();
    const baseProj = buildPreviewProjects(2026)[0];
    const mobData = {
      ...buildEmptyMobilizationData(),
      baseRows: [{ id: 'b1', type: 'قاعدة', count: '10' }],
    };
    const mobItem = {
      id: 'item-mob-1',
      scopeId: 'new_build' as const,
      sectionId: 'site_prep_demolition',
      subsectionId: 'mobilization',
      buildingId: 'general_site',
      code: '01.01.01',
      location: 'الموقع العام',
      description: 'التعبئة وتجهيز الموقع',
      measurementType: 'lump_sum' as const,
      unit: 'ls' as const,
      status: 'measured' as const,
      quantity: 1,
      formulaText: '',
      unitRate: 1500,
      directCost: 1500,
      rateBreakdown: null,
      rateAnalysis: serializeMobilizationRateAnalysis(mobData),
      notes: '',
      assumptionNote: '',
      manualOverride: false,
      calculatorId: 'nbv_01_01_01',
      catalogItemId: 'nbv_01_01_01',
      updatedAt: new Date().toISOString(),
    };

    const unfrozenProject: TenderProject = {
      ...baseProj,
      id: 'p-live',
      items: [mobItem],
      markups: { indirectPercent: 10, riskPercent: 0, profitPercent: 10 }, // +20%
      priceFreeze: { frozen: false, frozenAt: null, snapshotCatalog: [] },
    };
    const frozenProject: TenderProject = {
      ...baseProj,
      id: 'p-frozen',
      items: [mobItem],
      markups: { indirectPercent: 10, riskPercent: 0, profitPercent: 10 }, // +20%
      priceFreeze: {
        frozen: true,
        frozenAt: new Date().toISOString(),
        snapshotCatalog: cloneCatalogSnapshot(initialCatalog),
      },
    };

    const updatedCatalog = initialCatalog.map((r) =>
      r.id === RESOURCE_ID_FACILITY_BASE ? { ...r, price: 200 } : r
    );

    const { projects: repriced, updatedProjects } = repriceUnfrozenProjects(
      [unfrozenProject, frozenProject],
      updatedCatalog
    );
    assert.equal(updatedProjects.length, 1);
    assert.equal(updatedProjects[0].id, 'p-live');

    const liveItem = repriced.find((p) => p.id === 'p-live')!.items[0];
    assert.equal(liveItem.directCost, 2000);
    assert.equal(liveItem.unitRate, 2400);

    const frozenItem = repriced.find((p) => p.id === 'p-frozen')!.items[0];
    assert.equal(frozenItem.directCost, 1500);
    assert.equal(frozenItem.unitRate, 1500);

    // Unfreezing re-syncs immediately to live catalog
    const nowUnfrozen = repriceProjectMobilization(
      { ...repriced.find((p) => p.id === 'p-frozen')!, priceFreeze: { frozen: false, frozenAt: null, snapshotCatalog: [] } },
      updatedCatalog,
      { ignoreFreeze: true }
    );
    assert.equal(nowUnfrozen.items[0].directCost, 2000);
    assert.equal(nowUnfrozen.items[0].unitRate, 2400);
  });

  it('excludes cards marked لا ينطبق without losing rows and never mixes units in summary', () => {
    const catalog = makePricedCatalog();
    const data = {
      ...buildEmptyMobilizationData(),
      levelingApplicable: false,
      levelingRows: [{ id: 'l1', place: 'مخفي', length: '10', width: '5' }],
      baseRows: [{ id: 'b1', type: 'قاعدة', count: '4' }],
      extraComponents: [{ id: 'e1', description: 'حاجز', unit: 'م.ط', quantity: '15' }],
    };
    const result = computeMobilizationRateAnalysis({ facilitiesLog: [], data, catalog });
    assert.equal(result.quantities.levelingAreaSqm, 0);
    assert.equal(data.levelingRows.length, 1); // preserved!
    assert.equal(result.directCost, 600);
    // Summary keeps separate entries per unit
    assert.equal(result.quantities.summaryByUnit.length, 2);
    assert.deepEqual(
      result.quantities.summaryByUnit.map((s) => ({ unit: s.unit, total: s.total })),
      [
        { unit: 'عدد', total: 4 },
        { unit: 'م.ط', total: 15 },
      ]
    );
  });

  it('flags prices older than 30 days as stale', () => {
    const now = Date.parse('2026-12-27T00:00:00.000Z');
    const oldDate = '2026-11-20T00:00:00.000Z'; // 37 days old
    const freshDate = '2026-12-20T00:00:00.000Z'; // 7 days old
    assert.equal(isPriceStale({ price: 100, updatedAt: oldDate }, now), true);
    assert.equal(isPriceStale({ price: 100, updatedAt: freshDate }, now), false);
    assert.equal(isPriceStale({ price: null, updatedAt: oldDate }, now), false);
  });

  it('round-trips marketPriceCatalog, facilitiesLog, markups, priceFreeze, directCost, and rateAnalysis in backup/import', () => {
    const catalog = makePricedCatalog();
    const baseProj = buildPreviewProjects(2026)[0];
    const mobData = {
      ...buildEmptyMobilizationData(),
      extraCosts: [{ id: 'c1', description: 'تصريح بلدية', amount: '350' }],
    };
    const project: TenderProject = {
      ...baseProj,
      facilitiesLog: [
        {
          id: 'f1',
          equipment: 'مكتب',
          usage: 'إدارة',
          count: '1',
          transportTypeId: RESOURCE_ID_LARGE_TRUCK,
          trips: '2',
          craneHours: '0',
        },
      ],
      facilitiesLogApplicable: true,
      markups: { indirectPercent: 10, riskPercent: 5, profitPercent: 10 },
      priceFreeze: { frozen: true, frozenAt: '2026-12-27T10:00:00.000Z', snapshotCatalog: catalog },
      items: [
        {
          id: 'mob-rt',
          scopeId: 'new_build',
          sectionId: 'site_prep_demolition',
          subsectionId: 'mobilization',
          buildingId: 'general_site',
          code: '01.01.01',
          location: '',
          description: 'التعبئة وتجهيز الموقع',
          measurementType: 'lump_sum',
          unit: 'ls',
          status: 'measured',
          quantity: 1,
          formulaText: '',
          unitRate: 1687.5,
          directCost: 1350,
          rateBreakdown: null,
          rateAnalysis: serializeMobilizationRateAnalysis(mobData),
          notes: '',
          assumptionNote: '',
          manualOverride: false,
          calculatorId: 'nbv_01_01_01',
          catalogItemId: 'nbv_01_01_01',
          updatedAt: '2026-12-27T10:00:00.000Z',
        },
      ],
    };

    const envelope = buildExportEnvelopeV2({
      companyProfile: null,
      sequenceCounters: {},
      projects: [project],
      photos: [],
      marketPriceCatalog: catalog,
    });
    const validated = validateImportPayload(JSON.stringify(envelope));
    assert.equal(validated.valid, true);
    assert.equal(validated.priceResourceCount, 6);
    assert.equal(validated.marketPriceCatalog?.[0].price, 500);
    assert.equal(validated.projects[0].facilitiesLog?.length, 1);
    assert.deepEqual(validated.projects[0].markups, {
      indirectPercent: 10,
      riskPercent: 5,
      profitPercent: 10,
    });
    assert.equal(validated.projects[0].priceFreeze?.frozen, true);
    assert.equal(validated.projects[0].items[0].directCost, 1350);
    assert.equal(validated.projects[0].items[0].unitRate, 1687.5);
  });
});
