import {
  AnswerState,
  BuildingFloor,
  BuildingRoofDecisions,
  FloorScopeStatus,
  FloorType,
  ProjectBuilding,
  RoofType,
  ScopeId,
  StructureType,
  TenderProject,
  UnitDecisionKey,
  UnitDecisions,
} from '../types/domain';

export const GENERAL_SITE_BUILDING_ID = 'general_site';

export const FLOOR_TYPE_OPTIONS: ReadonlyArray<{ value: FloorType; label: string }> = [
  { value: 'basement', label: 'قبو' },
  { value: 'ground', label: 'أرضي' },
  { value: 'mezzanine', label: 'ميزانين' },
  { value: 'upper_parking', label: 'مواقف علوية' },
  { value: 'first', label: 'أول' },
  { value: 'typical', label: 'متكرر' },
  { value: 'penthouse', label: 'ملحق سطح' },
];

export const FLOOR_SCOPE_STATUS_OPTIONS: ReadonlyArray<{
  value: Exclude<FloorScopeStatus, ''>;
  label: string;
}> = [
  { value: 'existing', label: 'قائم' },
  { value: 'new', label: 'جديد' },
  { value: 'work_on_existing', label: 'أعمال على القائم' },
];

export const STRUCTURE_TYPE_OPTIONS: ReadonlyArray<{
  value: Exclude<StructureType, ''>;
  label: string;
}> = [
  { value: 'concrete', label: 'خرساني' },
  { value: 'steel', label: 'معدني' },
  { value: 'mixed', label: 'مختلط' },
  { value: 'unknown', label: 'غير معروف' },
];

export const ROOF_TYPE_OPTIONS: ReadonlyArray<{
  value: Exclude<RoofType, ''>;
  label: string;
}> = [
  { value: 'concrete', label: 'خرساني' },
  { value: 'metal_panels', label: 'ألواح معدنية' },
  { value: 'mixed', label: 'مختلط' },
  { value: 'unknown', label: 'غير معروف' },
];

export const ROOF_DECISION_OPTIONS: ReadonlyArray<{
  key: keyof BuildingRoofDecisions;
  label: string;
}> = [
  { key: 'parapet', label: 'دروة السطح' },
  { key: 'roofWaterproofingTiling', label: 'عزل وتبليط السطح' },
  { key: 'roofCanopy', label: 'مظلة على السطح' },
];

export const UNIT_DECISION_OPTIONS: ReadonlyArray<{
  key: UnitDecisionKey;
  label: string;
}> = [
  { key: 'elevator', label: 'مصعد' },
  { key: 'pool', label: 'مسبح' },
  { key: 'ground_tank', label: 'خزان أرضي' },
];

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function defaultBuildingName(indexZeroBased: number): string {
  return `مبنى ${indexZeroBased + 1}`;
}

export function defaultFloorName(floorType: FloorType, seqOneBased: number): string {
  switch (floorType) {
    case 'basement':
      return `قبو ${seqOneBased}`;
    case 'ground':
      return 'أرضي';
    case 'mezzanine':
      return 'ميزانين';
    case 'upper_parking':
      return `مواقف علوية ${seqOneBased}`;
    case 'first':
      return 'أول';
    case 'typical':
      return `متكرر ${seqOneBased}`;
    case 'penthouse':
      return 'ملحق سطح';
  }
}

export function createDefaultRoofDecisions(): BuildingRoofDecisions {
  return {
    parapet: 'unanswered',
    roofWaterproofingTiling: 'unanswered',
    roofCanopy: 'unanswered',
  };
}

export function createDefaultUnitDecisions(): UnitDecisions {
  return {
    elevator: 'unanswered',
    pool: 'unanswered',
    ground_tank: 'unanswered',
  };
}

export function buildInitialFloors(
  basementCount: number,
  aboveGroundCount: number
): BuildingFloor[] {
  const safeBasement = Math.max(0, Math.floor(basementCount));
  const safeAbove = Math.max(0, Math.floor(aboveGroundCount));
  const floors: BuildingFloor[] = [];

  for (let i = 0; i < safeBasement; i++) {
    floors.push({
      id: makeId('flr'),
      order: i,
      floorType: 'basement',
      name: defaultFloorName('basement', i + 1),
      repeatCount: 1,
      areaSqm: '',
      scopeStatus: '',
      isCustomName: false,
    });
  }

  for (let i = 0; i < safeAbove; i++) {
    const floorType: FloorType = i === 0 ? 'ground' : i === 1 ? 'first' : 'typical';
    floors.push({
      id: makeId('flr'),
      order: safeBasement + i,
      floorType,
      name:
        floorType === 'ground'
          ? defaultFloorName('ground', 1)
          : floorType === 'first'
          ? defaultFloorName('first', 1)
          : defaultFloorName('typical', i - 1),
      repeatCount: 1,
      areaSqm: '',
      scopeStatus: '',
      isCustomName: false,
    });
  }

  return floors;
}

export function createDefaultBuilding(indexZeroBased: number): ProjectBuilding {
  return {
    id: makeId('bld'),
    name: defaultBuildingName(indexZeroBased),
    identicalCount: 1,
    clearHeightM: '',
    structureType: '',
    roofType: '',
    basement: 'unanswered',
    basementFloorsCount: 0,
    aboveGroundFloorsCount: 1,
    floors: buildInitialFloors(0, 1),
    roof: createDefaultRoofDecisions(),
  };
}

function isBasementFloor(floor: BuildingFloor): boolean {
  return floor.floorType === 'basement';
}

export function reconcileBuildingFloors(
  existingFloors: ReadonlyArray<BuildingFloor>,
  basement: AnswerState,
  basementFloorsCount: number,
  aboveGroundFloorsCount: number
): BuildingFloor[] {
  const safeBasementCount = Math.max(0, Math.floor(basementFloorsCount));
  const safeAboveCount = Math.max(0, Math.floor(aboveGroundFloorsCount));

  const existingBasements = existingFloors.filter(isBasementFloor);
  const existingAbove = existingFloors.filter((f) => !isBasementFloor(f));

  const nextBasements: BuildingFloor[] =
    basement === 'yes'
      ? Array.from({ length: safeBasementCount }, (_, i) => {
          const prev = existingBasements[i];
          if (prev) return { ...prev, order: i };
          return {
            id: makeId('flr'),
            order: i,
            floorType: 'basement' as const,
            name: defaultFloorName('basement', i + 1),
            repeatCount: 1,
            areaSqm: '',
            scopeStatus: '',
            isCustomName: false,
          };
        })
      : existingBasements.map((f, i) => ({ ...f, order: i }));

  const nextAbove: BuildingFloor[] = Array.from({ length: safeAboveCount }, (_, i) => {
    const prev = existingAbove[i];
    const orderOffset = nextBasements.length;
    if (prev) return { ...prev, order: orderOffset + i };
    const floorType: FloorType = i === 0 ? 'ground' : i === 1 ? 'first' : 'typical';
    return {
      id: makeId('flr'),
      order: orderOffset + i,
      floorType,
      name:
        floorType === 'ground'
          ? defaultFloorName('ground', 1)
          : floorType === 'first'
          ? defaultFloorName('first', 1)
          : defaultFloorName('typical', i - 1),
      repeatCount: 1,
      areaSqm: '',
      scopeStatus: '',
      isCustomName: false,
    };
  });

  return [...nextBasements, ...nextAbove];
}

export function getVisibleFloorsForBuilding(building: ProjectBuilding): BuildingFloor[] {
  const basements =
    building.basement === 'yes'
      ? building.floors
          .filter(isBasementFloor)
          .slice(0, Math.max(0, Math.floor(building.basementFloorsCount)))
      : [];
  const above = building.floors
    .filter((f) => !isBasementFloor(f))
    .slice(0, Math.max(0, Math.floor(building.aboveGroundFloorsCount)));

  return [...basements, ...above];
}

export function hasFloorData(floor: BuildingFloor): boolean {
  if (floor.areaSqm.trim() !== '') return true;
  if (floor.isCustomName) return true;
  if (floor.scopeStatus) return true;
  if (floor.floorType === 'typical' && floor.repeatCount > 1) return true;
  return false;
}

export function hasBuildingData(building: ProjectBuilding): boolean {
  if (building.floors.some(hasFloorData)) return true;
  if (building.basement !== 'unanswered') return true;
  if (building.clearHeightM.trim() !== '') return true;
  if (building.structureType !== '') return true;
  if (building.roofType !== '') return true;
  if (building.roof.parapet !== 'unanswered') return true;
  if (building.roof.roofWaterproofingTiling !== 'unanswered') return true;
  if (building.roof.roofCanopy !== 'unanswered') return true;
  return false;
}

export function getFloorsToDropOnCountChange(
  building: ProjectBuilding,
  nextBasementCount: number,
  nextAboveGroundCount: number
): { dropped: BuildingFloor[]; hasData: boolean } {
  const safeBasement = Math.max(0, Math.floor(nextBasementCount));
  const safeAbove = Math.max(0, Math.floor(nextAboveGroundCount));

  const basements = building.floors.filter(isBasementFloor);
  const above = building.floors.filter((f) => !isBasementFloor(f));

  const droppedBasements =
    building.basement === 'yes' && safeBasement < basements.length
      ? basements.slice(safeBasement)
      : [];
  const droppedAbove = safeAbove < above.length ? above.slice(safeAbove) : [];

  const dropped = [...droppedBasements, ...droppedAbove];
  return {
    dropped,
    hasData: dropped.some(hasFloorData),
  };
}

export function getBuildingsToDropOnCountChange(
  buildings: ReadonlyArray<ProjectBuilding>,
  nextCount: number
): { dropped: ProjectBuilding[]; hasData: boolean } {
  const safeCount = Math.max(1, Math.floor(nextCount));
  const dropped = safeCount < buildings.length ? buildings.slice(safeCount) : [];
  return {
    dropped,
    hasData: dropped.some(hasBuildingData),
  };
}

export function resizeBuildingsList(
  existingBuildings: ReadonlyArray<ProjectBuilding>,
  nextCount: number
): ProjectBuilding[] {
  const safeCount = Math.max(1, Math.floor(nextCount));
  if (safeCount <= existingBuildings.length) {
    return existingBuildings.slice(0, safeCount);
  }
  const result = [...existingBuildings];
  for (let i = existingBuildings.length; i < safeCount; i++) {
    result.push(createDefaultBuilding(i));
  }
  return result;
}

export function copyBuildingStructure(
  source: ProjectBuilding,
  target: ProjectBuilding
): ProjectBuilding {
  return {
    id: target.id,
    name: target.name,
    identicalCount: target.identicalCount,
    clearHeightM: source.clearHeightM,
    structureType: source.structureType,
    roofType: source.roofType,
    basement: source.basement,
    basementFloorsCount: source.basementFloorsCount,
    aboveGroundFloorsCount: source.aboveGroundFloorsCount,
    floors: source.floors.map((f, idx) => ({
      ...f,
      id: makeId('flr'),
      order: idx,
    })),
    roof: { ...source.roof },
  };
}

/**
 * Total count of physical units across all buildings (sum of identicalCount).
 */
export function getTotalUnitsCount(buildings: ReadonlyArray<ProjectBuilding>): number {
  return buildings.reduce(
    (sum, b) => sum + Math.max(1, Math.floor(b.identicalCount || 1)),
    0
  );
}

/**
 * Whether the project qualifies for the «وحدات منفصلة» decision:
 * true when there are multiple buildings OR any building has identicalCount > 1.
 */
export function isSeparateUnitsEligible(buildings: ReadonlyArray<ProjectBuilding>): boolean {
  return buildings.length > 1 || buildings.some((b) => (b.identicalCount || 1) > 1);
}

export interface ProjectUnitRef {
  unitId: string;
  buildingId: string;
  label: string;
}

/**
 * Expands buildings × identicalCount into individual unit references.
 */
export function expandProjectUnits(buildings: ReadonlyArray<ProjectBuilding>): ProjectUnitRef[] {
  const units: ProjectUnitRef[] = [];
  for (const b of buildings) {
    const count = Math.max(1, Math.floor(b.identicalCount || 1));
    if (count === 1) {
      units.push({
        unitId: b.id,
        buildingId: b.id,
        label: b.name,
      });
    } else {
      for (let i = 1; i <= count; i++) {
        units.push({
          unitId: `${b.id}:u${i}`,
          buildingId: b.id,
          label: `${b.name} — ${i}`,
        });
      }
    }
  }
  return units;
}

/**
 * Whether roof decisions apply to a given building and active scopes.
 * Hidden when:
 * - active scopes are fitout-only, OR
 * - building roofType === 'metal_panels' (ألواح معدنية)
 */
export function shouldShowRoofDecisionsForBuilding(
  building: ProjectBuilding,
  activeScopes: ReadonlyArray<ScopeId>
): boolean {
  const hasNonFitout = activeScopes.some((s) => s !== 'fitout');
  if (!hasNonFitout) return false;
  if (building.roofType === 'metal_panels') return false;
  return true;
}

/**
 * Internal area summation for a single building (single copy):
 * multiplies typical floors by repeatCount.
 */
export function calculateSingleBuildingAreaSqm(building: ProjectBuilding): number {
  const visible = getVisibleFloorsForBuilding(building);
  let sum = 0;
  for (const floor of visible) {
    const num = Number(floor.areaSqm);
    if (floor.areaSqm.trim() !== '' && Number.isFinite(num) && num > 0) {
      const repeat =
        floor.floorType === 'typical'
          ? Math.max(1, Math.floor(floor.repeatCount || 1))
          : 1;
      sum += num * repeat;
    }
  }
  return Math.round(sum * 100) / 100;
}

/**
 * Internal area summation for a building INCLUDING identicalCount multiplier.
 */
export function calculateBuildingTotalAreaSqm(building: ProjectBuilding): number {
  const single = calculateSingleBuildingAreaSqm(building);
  const mult = Math.max(1, Math.floor(building.identicalCount || 1));
  return Math.round(single * mult * 100) / 100;
}

/**
 * Internal area summation across ALL buildings multiplying identical × repeat.
 */
export function calculateProjectTotalAreaSqm(
  buildings: ReadonlyArray<ProjectBuilding>
): number {
  let sum = 0;
  for (const b of buildings) {
    sum += calculateBuildingTotalAreaSqm(b);
  }
  return Math.round(sum * 100) / 100;
}

/**
 * Derives aggregate basement decision across buildings for compatibility with
 * section status checks.
 */
export function deriveAggregateBasementDecision(
  buildings: ReadonlyArray<ProjectBuilding> | undefined
): AnswerState | null {
  if (!buildings || buildings.length === 0) return null;
  if (buildings.some((b) => b.basement === 'yes')) return 'yes';
  if (buildings.some((b) => b.basement === 'unknown')) return 'unknown';
  if (buildings.some((b) => b.basement === 'unanswered')) return 'unanswered';
  return 'no';
}

/**
 * Hydrates buildings cleanly from an existing TenderProject without deleting legacy fields.
 */
export function hydrateBuildingsFromProject(
  project: Pick<TenderProject, 'buildings' | 'scopeDescriptions' | 'questionAnswers'> | null
): ProjectBuilding[] {
  if (!project) {
    return [createDefaultBuilding(0)];
  }
  if (Array.isArray(project.buildings) && project.buildings.length > 0) {
    return project.buildings.map((b, idx) => ({
      id: b.id || makeId('bld'),
      name: b.name || defaultBuildingName(idx),
      identicalCount: Math.max(1, Math.floor(b.identicalCount ?? 1)),
      clearHeightM: typeof b.clearHeightM === 'string' ? b.clearHeightM : '',
      structureType: b.structureType ?? '',
      roofType: b.roofType ?? '',
      basement: b.basement ?? 'unanswered',
      basementFloorsCount: Math.max(0, Math.floor(b.basementFloorsCount ?? 0)),
      aboveGroundFloorsCount: Math.max(0, Math.floor(b.aboveGroundFloorsCount ?? 1)),
      floors: Array.isArray(b.floors)
        ? b.floors.map((f, fi) => ({
            id: f.id || makeId('flr'),
            order: typeof f.order === 'number' ? f.order : fi,
            floorType: f.floorType ?? 'typical',
            name: f.name || defaultFloorName(f.floorType ?? 'typical', fi + 1),
            repeatCount: Math.max(1, Math.floor(f.repeatCount ?? 1)),
            areaSqm: typeof f.areaSqm === 'string' ? f.areaSqm : '',
            scopeStatus: f.scopeStatus ?? '',
            isCustomName: Boolean(f.isCustomName),
          }))
        : [],
      roof: {
        parapet: b.roof?.parapet ?? 'unanswered',
        roofWaterproofingTiling: b.roof?.roofWaterproofingTiling ?? 'unanswered',
        roofCanopy: b.roof?.roofCanopy ?? 'unanswered',
      },
    }));
  }

  // Backward-compatible hydration from legacy `buildingsCount` + `hasBasement`
  const rawCount = parseInt(project.scopeDescriptions?.new_build?.buildingsCount ?? '', 10);
  const count = Number.isFinite(rawCount) && rawCount > 0 ? Math.min(rawCount, 50) : 1;
  const legacyBasement =
    project.questionAnswers?.basement && project.questionAnswers.basement !== 'unanswered'
      ? project.questionAnswers.basement
      : project.scopeDescriptions?.new_build?.hasBasement ?? 'unanswered';

  return Array.from({ length: count }, (_, idx) => {
    const b = createDefaultBuilding(idx);
    if (idx === 0 && legacyBasement !== 'unanswered') {
      b.basement = legacyBasement;
      if (legacyBasement === 'yes') {
        b.basementFloorsCount = 1;
        b.floors = reconcileBuildingFloors(b.floors, 'yes', 1, b.aboveGroundFloorsCount);
      }
    }
    return b;
  });
}

/**
 * Whether section view should show per-building tabs + «الموقع العام».
 * Shown ONLY when there are multiple buildings (buildings.length > 1).
 */
export function shouldShowBuildingTabs(project: Pick<TenderProject, 'buildings'>): boolean {
  return Array.isArray(project.buildings) && project.buildings.length > 1;
}

export function getBuildingDisplayLabel(
  project: Pick<TenderProject, 'buildings'>,
  buildingId?: string
): string {
  if (!buildingId || buildingId === GENERAL_SITE_BUILDING_ID) {
    return 'الموقع العام';
  }
  const found = project.buildings?.find((b) => b.id === buildingId);
  return found?.name || 'الموقع العام';
}
