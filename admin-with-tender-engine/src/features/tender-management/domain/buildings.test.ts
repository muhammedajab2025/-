import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FLOOR_SCOPE_STATUS_OPTIONS,
  FLOOR_TYPE_OPTIONS,
  GENERAL_SITE_BUILDING_ID,
  calculateBuildingTotalAreaSqm,
  calculateProjectTotalAreaSqm,
  calculateSingleBuildingAreaSqm,
  copyBuildingStructure,
  createDefaultBuilding,
  deriveAggregateBasementDecision,
  expandProjectUnits,
  getBuildingDisplayLabel,
  getBuildingsToDropOnCountChange,
  getFloorsToDropOnCountChange,
  hydrateBuildingsFromProject,
  isSeparateUnitsEligible,
  reconcileBuildingFloors,
  resizeBuildingsList,
  shouldShowBuildingTabs,
  shouldShowRoofDecisionsForBuilding,
} from './buildings';
import { buildDefaultScopeDescriptions } from './catalog';

describe('buildings domain module', () => {
  it('supports all 7 approved floor types and 3 multi-scope floor statuses', () => {
    assert.deepEqual(
      FLOOR_TYPE_OPTIONS.map((o) => o.value),
      [
        'basement',
        'ground',
        'mezzanine',
        'upper_parking',
        'first',
        'typical',
        'penthouse',
      ]
    );
    assert.deepEqual(
      FLOOR_SCOPE_STATUS_OPTIONS.map((o) => o.value),
      ['existing', 'new', 'work_on_existing']
    );
  });

  it('reconciles basement and above-ground floors without losing existing data', () => {
    const b = createDefaultBuilding(0);
    b.floors[0].areaSqm = '300';
    b.floors[0].name = 'الأرضي المعدل';
    b.floors[0].isCustomName = true;

    const withBasement = reconcileBuildingFloors(b.floors, 'yes', 2, 3);
    assert.equal(withBasement.filter((f) => f.floorType === 'basement').length, 2);
    assert.equal(withBasement.filter((f) => f.floorType !== 'basement').length, 3);
    const ground = withBasement.find((f) => f.isCustomName);
    assert.equal(ground?.areaSqm, '300');
    assert.equal(ground?.name, 'الأرضي المعدل');

    // Hiding basement preserves existing basement floors in data
    const hidden = reconcileBuildingFloors(withBasement, 'no', 2, 3);
    assert.equal(hidden.filter((f) => f.floorType === 'basement').length, 2);
  });

  it('detects floors and buildings containing data before decreasing counts', () => {
    const b = createDefaultBuilding(0);
    b.basement = 'yes';
    b.basementFloorsCount = 1;
    b.aboveGroundFloorsCount = 3;
    b.floors = reconcileBuildingFloors(b.floors, 'yes', 1, 3);

    assert.equal(getFloorsToDropOnCountChange(b, 1, 2).hasData, false);
    b.floors[b.floors.length - 1].areaSqm = '250';
    assert.equal(getFloorsToDropOnCountChange(b, 1, 2).hasData, true);

    const b2 = createDefaultBuilding(1);
    b2.clearHeightM = '9';
    assert.equal(getBuildingsToDropOnCountChange([b, b2], 1).hasData, true);
    assert.equal(getBuildingsToDropOnCountChange([b, createDefaultBuilding(1)], 1).hasData, false);
  });

  it('multiplies identicalCount × repeatCount internally when summing areas', () => {
    const b = createDefaultBuilding(0);
    b.identicalCount = 4;
    b.aboveGroundFloorsCount = 3;
    b.floors = reconcileBuildingFloors(b.floors, 'no', 0, 3);
    b.floors[0].areaSqm = '200'; // ground × 1
    b.floors[1].areaSqm = '180'; // first × 1
    b.floors[2].areaSqm = '150'; // typical × 3
    b.floors[2].repeatCount = 3;

    assert.equal(calculateSingleBuildingAreaSqm(b), 200 + 180 + 450);
    assert.equal(calculateBuildingTotalAreaSqm(b), (200 + 180 + 450) * 4);
    assert.equal(calculateProjectTotalAreaSqm([b]), 3320);
  });

  it('copies building structure cleanly while preserving target id, name, and identicalCount', () => {
    const src = createDefaultBuilding(0);
    src.clearHeightM = '10';
    src.structureType = 'steel';
    src.roofType = 'metal_panels';
    src.basement = 'yes';
    src.basementFloorsCount = 1;
    src.aboveGroundFloorsCount = 2;
    src.floors = reconcileBuildingFloors(src.floors, 'yes', 1, 2);
    src.floors[0].areaSqm = '400';
    src.roof.parapet = 'yes';

    const dst = createDefaultBuilding(1);
    dst.name = 'المستودع الثاني';
    dst.identicalCount = 3;

    const copied = copyBuildingStructure(src, dst);
    assert.equal(copied.id, dst.id);
    assert.equal(copied.name, 'المستودع الثاني');
    assert.equal(copied.identicalCount, 3);
    assert.equal(copied.clearHeightM, '10');
    assert.equal(copied.roofType, 'metal_panels');
    assert.equal(copied.floors.length, 3);
    assert.notEqual(copied.floors[0].id, src.floors[0].id);
    assert.equal(copied.floors[0].areaSqm, '400');
  });

  it('evaluates separateUnits eligibility and expands units properly', () => {
    const single = [createDefaultBuilding(0)];
    assert.equal(isSeparateUnitsEligible(single), false);

    const repeated = [{ ...createDefaultBuilding(0), name: 'فيلا', identicalCount: 3 }];
    assert.equal(isSeparateUnitsEligible(repeated), true);
    assert.equal(expandProjectUnits(repeated).length, 3);
    assert.deepEqual(
      expandProjectUnits(repeated).map((u) => u.label),
      ['فيلا — 1', 'فيلا — 2', 'فيلا — 3']
    );

    const multi = resizeBuildingsList([createDefaultBuilding(0)], 2);
    assert.equal(isSeparateUnitsEligible(multi), true);
    assert.equal(expandProjectUnits(multi).length, 2);
  });

  it('hides roof decisions on fitout-only or metal_panels roofs', () => {
    const b = createDefaultBuilding(0);
    assert.equal(shouldShowRoofDecisionsForBuilding(b, ['new_build']), true);
    assert.equal(shouldShowRoofDecisionsForBuilding(b, ['fitout']), false);
    assert.equal(shouldShowRoofDecisionsForBuilding(b, ['fitout', 'maintenance']), true);

    b.roofType = 'metal_panels';
    assert.equal(shouldShowRoofDecisionsForBuilding(b, ['new_build']), false);
    assert.equal(shouldShowRoofDecisionsForBuilding(b, ['maintenance']), false);
  });

  it('hydrates legacy projects cleanly and aggregates basement decision', () => {
    const descs = buildDefaultScopeDescriptions();
    descs.new_build.buildingsCount = '2';
    descs.new_build.hasBasement = 'yes';
    const hydrated = hydrateBuildingsFromProject({
      buildings: undefined,
      scopeDescriptions: descs,
      questionAnswers: {},
    });
    assert.equal(hydrated.length, 2);
    assert.equal(hydrated[0].basement, 'yes');
    assert.equal(deriveAggregateBasementDecision(hydrated), 'yes');
    assert.equal(shouldShowBuildingTabs({ buildings: hydrated }), true);
    assert.equal(getBuildingDisplayLabel({ buildings: hydrated }, GENERAL_SITE_BUILDING_ID), 'الموقع العام');
    assert.equal(getBuildingDisplayLabel({ buildings: hydrated }, hydrated[1].id), hydrated[1].name);
  });
});
