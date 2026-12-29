import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_PROJECT_TREES,
  getAllItemsForProjectTree,
  getSectionDefinitionForProject,
  getSectionsForProject,
  getVisibleSubsectionsForSection,
  isProjectCompound,
  isSubsectionVisible,
  isTreeItemVisible,
} from './index';
import type { TreeVisibilityProjectSlice } from './visibility';
import { getAllowedUnitsForMeasurement, buildDefaultScopeDescriptions } from '../catalog';
import type { ProjectBuilding } from '../../types/domain';

function makeBuilding(id: string, identicalCount = 1, basement: 'yes' | 'no' | 'unknown' | 'unanswered' = 'unanswered'): ProjectBuilding {
  return {
    id,
    name: `فيلا ${id}`,
    identicalCount,
    clearHeightM: '',
    structureType: '',
    roofType: '',
    basement,
    basementFloorsCount: basement === 'yes' ? 1 : 0,
    aboveGroundFloorsCount: 2,
    floors: [],
    roof: {
      parapet: 'unanswered',
      roofWaterproofingTiling: 'unanswered',
      roofCanopy: 'unanswered',
    },
  };
}

function makeSlice(overrides: Partial<TreeVisibilityProjectSlice> = {}): TreeVisibilityProjectSlice {
  return {
    buildings: [makeBuilding('1', 1)],
    questionAnswers: {},
    scopeDescriptions: buildDefaultScopeDescriptions(),
    separateUnits: 'unanswered',
    unitDecisions: {},
    ...overrides,
  };
}

describe('new_build + villas independent 357-item catalog', () => {
  it('stores every single item as its own independent .ts file (357 files)', () => {
    const dir = path.resolve(import.meta.dirname, '../items/new_build__villas');
    const files = fs.readdirSync(dir).filter((f) => /^\d{2}_\d{2}_\d{2}\.ts$/.test(f));
    assert.equal(files.length, 357);
  });

  it('has exact total count, exact per-section counts, zero duplicates, valid codes and units', () => {
    const items = getAllItemsForProjectTree('new_build', 'villas');
    const sections = getSectionsForProject('new_build', 'villas');
    assert.equal(items.length, 357);
    assert.equal(sections.length, 11);

    const expectedCounts: Record<number, number> = {
      1: 91,
      2: 50,
      3: 49,
      4: 20,
      5: 8,
      6: 30,
      7: 19,
      8: 29,
      9: 23,
      10: 27,
      11: 11,
    };

    const seenIds = new Set<string>();
    const seenCodes = new Set<string>();
    const countBySecOrder: Record<number, number> = {};

    for (const item of items) {
      assert.match(item.code, /^\d{2}\.\d{2}\.\d{2}$/, `Invalid code format: ${item.code}`);
      assert.equal(seenIds.has(item.id), false, `Duplicate item id: ${item.id}`);
      assert.equal(seenCodes.has(item.code), false, `Duplicate item code: ${item.code}`);
      seenIds.add(item.id);
      seenCodes.add(item.code);

      assert.ok(item.title.trim().length > 0, `Empty title for ${item.code}`);
      const expectedHasCalc = item.code === '01.01.01';
      assert.equal(
        item.hasCalculator,
        expectedHasCalc,
        `Unexpected hasCalculator state on ${item.code}`
      );

      const allowedUnits = getAllowedUnitsForMeasurement(item.measurementType);
      assert.ok(
        allowedUnits.includes(item.unit),
        `Unit ${item.unit} invalid for measurementType ${item.measurementType} on ${item.code}`
      );

      const secOrder = Number(item.code.split('.')[0]);
      countBySecOrder[secOrder] = (countBySecOrder[secOrder] ?? 0) + 1;
    }

    assert.deepEqual(countBySecOrder, expectedCounts);
  });

  it('keeps all other 19 scope+projectType trees untouched with 0 items', () => {
    const others = ALL_PROJECT_TREES.filter(
      (t) => !(t.scopeId === 'new_build' && t.projectType === 'villas')
    );
    assert.equal(others.length, 19);
    for (const tree of others) {
      assert.equal(tree.items?.length ?? 0, 0, `${tree.scopeId}:${tree.projectType} must have 0 items`);
    }
  });

  it('hides EXACTLY the approved items on "no" and keeps unknown/unanswered visible', () => {
    const items = getAllItemsForProjectTree('new_build', 'villas');
    const hiddenCodesFor = (slice: TreeVisibilityProjectSlice) =>
      items.filter((i) => !isTreeItemVisible(i, slice)).map((i) => i.code).sort();

    // Baseline single villa (unanswered) hides ONLY compound facilities (10.10.01-05)
    assert.deepEqual(hiddenCodesFor(makeSlice()), [
      '10.10.01',
      '10.10.02',
      '10.10.03',
      '10.10.04',
      '10.10.05',
    ]);

    // Unknown answers NEVER hide anything
    const compoundAllUnknown = makeSlice({
      buildings: [makeBuilding('1', 2, 'unknown')],
      questionAnswers: {
        elevator: 'unknown',
        pool: 'unknown',
        ground_tank: 'unknown',
        basement: 'unknown',
        demolition: 'unknown',
        boundary_wall: 'unknown',
      },
    });
    assert.deepEqual(hiddenCodesFor(compoundAllUnknown), []);

    // Compound + elevator=no
    assert.deepEqual(
      hiddenCodesFor(makeSlice({ buildings: [makeBuilding('1', 2)], questionAnswers: { elevator: 'no' } })),
      ['02.08.03', '03.02.05', '03.03.07', '09.01.01']
    );

    // Compound + pool=no
    assert.deepEqual(
      hiddenCodesFor(makeSlice({ buildings: [makeBuilding('1', 2)], questionAnswers: { pool: 'no' } })),
      ['02.08.01', '04.05.01', '04.05.02', '09.02.01', '09.02.02', '09.02.03']
    );

    // Compound + ground_tank=no (keeps overhead tanks 09.05.02 & covers 09.05.03!)
    assert.deepEqual(
      hiddenCodesFor(makeSlice({ buildings: [makeBuilding('1', 2)], questionAnswers: { ground_tank: 'no' } })),
      ['02.08.02', '09.05.01']
    );

    // Compound + basement=no
    assert.deepEqual(
      hiddenCodesFor(
        makeSlice({
          buildings: [makeBuilding('1', 2, 'no')],
          questionAnswers: { basement: 'no' },
        })
      ),
      ['02.04.02', '02.07.03', '03.01.09', '03.04.02', '04.02.01', '04.02.02', '04.02.03']
    );

    // Compound + demolition=no (MUST keep 01.05.11 تنظيف الموقع وإزالة النباتات!)
    const demoHidden = hiddenCodesFor(
      makeSlice({ buildings: [makeBuilding('1', 2)], questionAnswers: { demolition: 'no' } })
    );
    assert.equal(demoHidden.includes('01.05.11'), false);
    assert.equal(demoHidden.length, 12);
    assert.deepEqual(demoHidden, [
      '01.05.01',
      '01.05.02',
      '01.05.03',
      '01.05.04',
      '01.05.05',
      '01.05.06',
      '01.05.07',
      '01.05.08',
      '01.05.09',
      '01.05.10',
      '01.05.12',
      '01.05.13',
    ]);

    // Compound + boundary_wall=no (keeps 10.01.02 & 10.01.03!)
    assert.deepEqual(
      hiddenCodesFor(makeSlice({ buildings: [makeBuilding('1', 2)], questionAnswers: { boundary_wall: 'no' } })),
      ['02.08.04', '10.01.01']
    );
  });

  it('shows 10.10 مرافق المجمع ONLY on compounds (>1 building or identicalCount > 1)', () => {
    const ext = getSectionDefinitionForProject('new_build', 'villas', 'external_works')!;
    const compoundSub = ext.subsections.find((s) => s.id === 'compound_facilities')!;
    assert.ok(compoundSub);
    assert.equal(compoundSub.title, 'مرافق المجمع');
    assert.equal(compoundSub.itemIds.length, 5);

    const singleVilla = makeSlice({ buildings: [makeBuilding('1', 1)] });
    assert.equal(isProjectCompound(singleVilla), false);
    assert.equal(isSubsectionVisible(compoundSub, singleVilla), false);
    assert.equal(getVisibleSubsectionsForSection(ext, singleVilla).length, 9);

    const multiBuildings = makeSlice({ buildings: [makeBuilding('1', 1), makeBuilding('2', 1)] });
    assert.equal(isProjectCompound(multiBuildings), true);
    assert.equal(isSubsectionVisible(compoundSub, multiBuildings), true);
    assert.equal(getVisibleSubsectionsForSection(ext, multiBuildings).length, 10);

    const identicalCopies = makeSlice({ buildings: [makeBuilding('1', 3)] });
    assert.equal(isProjectCompound(identicalCopies), true);
    assert.equal(isSubsectionVisible(compoundSub, identicalCopies), true);
    assert.equal(getVisibleSubsectionsForSection(ext, identicalCopies).length, 10);
  });

  it('hides subsection 04.02 on basement=no, 04.05 on pool=no, 09.01 on elevator=no, 09.02 on pool=no', () => {
    const wp = getSectionDefinitionForProject('new_build', 'villas', 'waterproofing')!;
    const sp = getSectionDefinitionForProject('new_build', 'villas', 'special_equipment')!;

    const baseOff = makeSlice({
      buildings: [makeBuilding('1', 1, 'no')],
      questionAnswers: { basement: 'no', pool: 'no', elevator: 'no' },
    });
    assert.equal(getVisibleSubsectionsForSection(wp, baseOff).some((s) => s.id === 'basement_wall_waterproofing'), false);
    assert.equal(getVisibleSubsectionsForSection(wp, baseOff).some((s) => s.id === 'pool_water_feature_waterproofing'), false);
    assert.equal(getVisibleSubsectionsForSection(sp, baseOff).some((s) => s.id === 'elevators'), false);
    assert.equal(getVisibleSubsectionsForSection(sp, baseOff).some((s) => s.id === 'swimming_pools'), false);
  });
});
