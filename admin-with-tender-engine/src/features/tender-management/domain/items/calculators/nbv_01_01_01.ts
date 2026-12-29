import type {
  BoqItem,
  FacilityLogRow,
  MarketPriceResource,
  ProjectMarkups,
  TenderProject,
} from '../../../types/domain';
import {
  RESOURCE_ID_CRANE,
  RESOURCE_ID_FACILITY_BASE,
  RESOURCE_ID_SITE_LEVELING,
  RESOURCE_ID_WORKER,
  computeSellingPrice,
  getEffectiveCatalogForProject,
  getEffectiveMarkups,
  getResourceById,
} from '../../priceCatalog';
import { roundMoney } from '../../progress';
import type { ItemDefinition } from '../types';

export interface LevelingRow {
  id: string;
  place: string;
  length: string;
  width: string;
}

export interface FacilityBaseRow {
  id: string;
  type: string;
  count: string;
}

export interface AssemblyRow {
  id: string;
  work: string;
  workers: string;
  days: string;
}

export interface ExtraComponentRow {
  id: string;
  description: string;
  unit: string;
  quantity: string;
}

export interface ExtraCostRow {
  id: string;
  description: string;
  amount: string;
}

export interface Mobilization010101Data {
  // Card applicability toggles (false hides from totals/analysis without deleting data)
  facilitiesApplicable: boolean;
  levelingApplicable: boolean;
  basesApplicable: boolean;
  assemblyApplicable: boolean;
  craneVisitsApplicable: boolean;
  extraComponentsApplicable: boolean;
  // Card data (Card 1 facilitiesLog lives on TenderProject.facilitiesLog)
  levelingRows: LevelingRow[];
  baseRows: FacilityBaseRow[];
  assemblyRows: AssemblyRow[];
  craneVisits: string;
  extraComponents: ExtraComponentRow[];
  // Rate analysis extras
  extraCosts: ExtraCostRow[];
  /** Project-specific unit price overrides keyed by MarketPriceResource.id */
  priceOverrides: Record<string, number>;
}

export function makeDefaultRowId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeEmptyFacilityRow(defaultTransportId = ''): FacilityLogRow {
  return {
    id: makeDefaultRowId('fac'),
    equipment: '',
    usage: '',
    count: '',
    transportTypeId: defaultTransportId,
    trips: '',
    craneHours: '',
  };
}

export function makeEmptyLevelingRow(): LevelingRow {
  return { id: makeDefaultRowId('lvl'), place: '', length: '', width: '' };
}

export function makeEmptyBaseRow(): FacilityBaseRow {
  return { id: makeDefaultRowId('bas'), type: '', count: '' };
}

export function makeEmptyAssemblyRow(): AssemblyRow {
  return { id: makeDefaultRowId('asm'), work: '', workers: '', days: '' };
}

export function makeEmptyExtraComponentRow(): ExtraComponentRow {
  return { id: makeDefaultRowId('cmp'), description: '', unit: '', quantity: '' };
}

export function makeEmptyExtraCostRow(): ExtraCostRow {
  return { id: makeDefaultRowId('cst'), description: '', amount: '' };
}

export function buildEmptyMobilizationData(): Mobilization010101Data {
  return {
    facilitiesApplicable: true,
    levelingApplicable: true,
    basesApplicable: true,
    assemblyApplicable: true,
    craneVisitsApplicable: true,
    extraComponentsApplicable: true,
    levelingRows: [],
    baseRows: [],
    assemblyRows: [],
    craneVisits: '',
    extraComponents: [],
    extraCosts: [],
    priceOverrides: {},
  };
}

export function parsePositiveNum(raw: string | undefined | null): number {
  if (raw === undefined || raw === null) return 0;
  const trimmed = String(raw).trim();
  if (trimmed === '') return 0;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function readMobilizationDataFromItem(
  item: BoqItem | null | undefined,
  project?: Pick<TenderProject, 'facilitiesLogApplicable'>
): Mobilization010101Data {
  const empty = buildEmptyMobilizationData();
  if (!item?.rateAnalysis || item.rateAnalysis.kind !== 'mob_01_01_01_v2') {
    if (project && typeof project.facilitiesLogApplicable === 'boolean') {
      empty.facilitiesApplicable = project.facilitiesLogApplicable;
    }
    return empty;
  }
  const ra = item.rateAnalysis as Record<string, unknown>;
  const asBool = (v: unknown, fallback = true) => (typeof v === 'boolean' ? v : fallback);
  const asArr = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const rawOverrides =
    ra.priceOverrides && typeof ra.priceOverrides === 'object' && !Array.isArray(ra.priceOverrides)
      ? (ra.priceOverrides as Record<string, unknown>)
      : {};
  const priceOverrides: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawOverrides)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      priceOverrides[k] = v;
    }
  }

  return {
    facilitiesApplicable:
      typeof project?.facilitiesLogApplicable === 'boolean'
        ? project.facilitiesLogApplicable
        : asBool(ra.facilitiesApplicable, true),
    levelingApplicable: asBool(ra.levelingApplicable, true),
    basesApplicable: asBool(ra.basesApplicable, true),
    assemblyApplicable: asBool(ra.assemblyApplicable, true),
    craneVisitsApplicable: asBool(ra.craneVisitsApplicable, true),
    extraComponentsApplicable: asBool(ra.extraComponentsApplicable, true),
    levelingRows: asArr<LevelingRow>(ra.levelingRows),
    baseRows: asArr<FacilityBaseRow>(ra.baseRows),
    assemblyRows: asArr<AssemblyRow>(ra.assemblyRows),
    craneVisits: typeof ra.craneVisits === 'string' ? ra.craneVisits : '',
    extraComponents: asArr<ExtraComponentRow>(ra.extraComponents),
    extraCosts: asArr<ExtraCostRow>(ra.extraCosts),
    priceOverrides,
  };
}

export function serializeMobilizationRateAnalysis(
  data: Mobilization010101Data
): Record<string, unknown> {
  return {
    kind: 'mob_01_01_01_v2',
    facilitiesApplicable: data.facilitiesApplicable,
    levelingApplicable: data.levelingApplicable,
    basesApplicable: data.basesApplicable,
    assemblyApplicable: data.assemblyApplicable,
    craneVisitsApplicable: data.craneVisitsApplicable,
    extraComponentsApplicable: data.extraComponentsApplicable,
    levelingRows: data.levelingRows,
    baseRows: data.baseRows,
    assemblyRows: data.assemblyRows,
    craneVisits: data.craneVisits,
    extraComponents: data.extraComponents,
    extraCosts: data.extraCosts,
    priceOverrides: data.priceOverrides,
  };
}

export interface UnitSummaryEntry {
  key: string;
  label: string;
  unit: string;
  total: number;
}

export interface MobilizationQuantities {
  /** Trips aggregated by transport resource id */
  tripsByType: Array<{ resourceId: string; name: string; trips: number }>;
  /** Raw crane hours excluding rows whose transport type has includesCrane === true */
  rawCraneHours: number;
  /** Visits entered (0 if craneVisits card marked لا ينطبق) */
  craneVisits: number;
  /** Minimum hours per crane visit from catalog */
  craneMinHours: number;
  /** Billable crane hours = rawCraneHours === 0 ? 0 : Math.max(rawCraneHours, craneVisits * craneMinHours) */
  billableCraneHours: number;
  /** True when raw crane hours were bumped up by visits × minHours */
  craneMinApplied: boolean;
  /** Total leveling area (m²) */
  levelingAreaSqm: number;
  /** Total facility bases (count) */
  basesCount: number;
  /** Total assembly man-days (يومية) */
  assemblyManDays: number;
  /** Unit-separated summary entries (never mixes units) */
  summaryByUnit: UnitSummaryEntry[];
}

export function computeMobilizationQuantities(params: {
  facilitiesLog: ReadonlyArray<FacilityLogRow>;
  data: Mobilization010101Data;
  catalog: ReadonlyArray<MarketPriceResource>;
}): MobilizationQuantities {
  const { facilitiesLog, data, catalog } = params;

  const tripsMap = new Map<string, number>();
  let rawCraneHours = 0;

  if (data.facilitiesApplicable) {
    for (const row of facilitiesLog) {
      const trips = parsePositiveNum(row.trips);
      const tId = row.transportTypeId.trim();
      if (trips > 0 && tId) {
        tripsMap.set(tId, round2((tripsMap.get(tId) ?? 0) + trips));
      }
      const transportRes = tId ? getResourceById(catalog, tId) : undefined;
      // Rule: transport type whose price includes crane -> do NOT sum crane hours for its rows
      if (!transportRes?.includesCrane) {
        rawCraneHours = round2(rawCraneHours + parsePositiveNum(row.craneHours));
      }
    }
  }

  const tripsByType: Array<{ resourceId: string; name: string; trips: number }> = [];
  for (const [resourceId, trips] of tripsMap.entries()) {
    const res = getResourceById(catalog, resourceId);
    tripsByType.push({
      resourceId,
      name: res?.name ?? resourceId,
      trips,
    });
  }

  const craneRes = getResourceById(catalog, RESOURCE_ID_CRANE);
  const craneMinHours =
    craneRes?.minHours !== null &&
    craneRes?.minHours !== undefined &&
    Number.isFinite(craneRes.minHours) &&
    craneRes.minHours >= 0
      ? craneRes.minHours
      : 0;
  const craneVisits = data.craneVisitsApplicable ? parsePositiveNum(data.craneVisits) : 0;

  // Rule: if raw crane hours is 0 -> crane is 0 even if visits > 0
  let billableCraneHours = 0;
  let craneMinApplied = false;
  if (rawCraneHours > 0) {
    const minTotal = round2(craneVisits * craneMinHours);
    if (minTotal > rawCraneHours) {
      billableCraneHours = minTotal;
      craneMinApplied = true;
    } else {
      billableCraneHours = rawCraneHours;
    }
  }

  let levelingAreaSqm = 0;
  if (data.levelingApplicable) {
    for (const r of data.levelingRows) {
      const len = parsePositiveNum(r.length);
      const wid = parsePositiveNum(r.width);
      levelingAreaSqm = round2(levelingAreaSqm + len * wid);
    }
  }

  let basesCount = 0;
  if (data.basesApplicable) {
    for (const r of data.baseRows) {
      basesCount = round2(basesCount + parsePositiveNum(r.count));
    }
  }

  let assemblyManDays = 0;
  if (data.assemblyApplicable) {
    for (const r of data.assemblyRows) {
      const workers = parsePositiveNum(r.workers);
      const days = parsePositiveNum(r.days);
      assemblyManDays = round2(assemblyManDays + workers * days);
    }
  }

  // Build unit-separated summary bar (never mixes units)
  const summaryByUnit: UnitSummaryEntry[] = [];
  for (const t of tripsByType) {
    summaryByUnit.push({
      key: `trip:${t.resourceId}`,
      label: t.name,
      unit: 'نقلة',
      total: t.trips,
    });
  }
  if (billableCraneHours > 0) {
    summaryByUnit.push({
      key: 'crane:hours',
      label: craneRes?.name ?? 'كرين',
      unit: 'ساعة',
      total: billableCraneHours,
    });
  }
  if (levelingAreaSqm > 0) {
    summaryByUnit.push({
      key: 'leveling:m2',
      label: 'التمهيد',
      unit: 'م²',
      total: levelingAreaSqm,
    });
  }
  if (basesCount > 0) {
    summaryByUnit.push({
      key: 'bases:nr',
      label: 'قواعد التجهيزات',
      unit: 'عدد',
      total: basesCount,
    });
  }
  if (assemblyManDays > 0) {
    summaryByUnit.push({
      key: 'assembly:day',
      label: 'التركيب والتجميع',
      unit: 'يومية',
      total: assemblyManDays,
    });
  }

  // Extra components summed strictly per unique unit label
  if (data.extraComponentsApplicable) {
    const byUnit = new Map<string, number>();
    for (const c of data.extraComponents) {
      const qty = parsePositiveNum(c.quantity);
      const unit = c.unit.trim();
      if (qty > 0 && unit) {
        byUnit.set(unit, round2((byUnit.get(unit) ?? 0) + qty));
      }
    }
    for (const [unit, total] of byUnit.entries()) {
      summaryByUnit.push({
        key: `extra:${unit}`,
        label: unit,
        unit,
        total,
      });
    }
  }

  return {
    tripsByType,
    rawCraneHours,
    craneVisits,
    craneMinHours,
    billableCraneHours,
    craneMinApplied,
    levelingAreaSqm,
    basesCount,
    assemblyManDays,
    summaryByUnit,
  };
}

export interface RateAnalysisLine {
  resourceId: string;
  name: string;
  quantity: number;
  unit: string;
  catalogPrice: number | null;
  overridePrice: number | null;
  effectivePrice: number | null;
  isOverride: boolean;
  differsFromCatalog: boolean;
  missingPrice: boolean;
  lineTotal: number | null;
  noteTag?: string;
}

export interface MobilizationRateAnalysisResult {
  quantities: MobilizationQuantities;
  lines: RateAnalysisLine[];
  extraCostsTotal: number;
  missingPriceCount: number;
  hasMissingPrices: boolean;
  /** Direct cost sum — null when any active line has a missing price (NEVER treated as 0) */
  directCost: number | null;
  /** Partial sum of priced lines only (for reference display while missing prices exist) */
  partialDirectCost: number;
}

export function computeMobilizationRateAnalysis(params: {
  facilitiesLog: ReadonlyArray<FacilityLogRow>;
  data: Mobilization010101Data;
  catalog: ReadonlyArray<MarketPriceResource>;
}): MobilizationRateAnalysisResult {
  const { facilitiesLog, data, catalog } = params;
  const quantities = computeMobilizationQuantities({ facilitiesLog, data, catalog });
  const lines: RateAnalysisLine[] = [];

  const pushResourceLine = (resourceId: string, fallbackName: string, fallbackUnit: string, qty: number) => {
    if (qty <= 0) return;
    const res = getResourceById(catalog, resourceId);
    const catalogPrice = res?.price ?? null;
    const hasOverride = Object.prototype.hasOwnProperty.call(data.priceOverrides, resourceId);
    const overridePrice = hasOverride ? data.priceOverrides[resourceId] : null;
    const effectivePrice = hasOverride ? overridePrice : catalogPrice;
    const missingPrice = effectivePrice === null || !Number.isFinite(effectivePrice);
    const lineTotal = missingPrice ? null : roundMoney(qty * effectivePrice);
    const differsFromCatalog = hasOverride && overridePrice !== catalogPrice;

    lines.push({
      resourceId,
      name: res?.name ?? fallbackName,
      quantity: qty,
      unit: res?.unit ?? fallbackUnit,
      catalogPrice,
      overridePrice,
      effectivePrice: missingPrice ? null : effectivePrice,
      isOverride: hasOverride,
      differsFromCatalog,
      missingPrice,
      lineTotal,
      noteTag:
        resourceId === RESOURCE_ID_CRANE && quantities.craneMinApplied
          ? 'الحد الأدنى'
          : undefined,
    });
  };

  // 1) Trips aggregated by type
  for (const t of quantities.tripsByType) {
    pushResourceLine(t.resourceId, t.name, 'نقلة', t.trips);
  }

  // 2) Billable crane hours
  pushResourceLine(
    RESOURCE_ID_CRANE,
    'كرين',
    'ساعة',
    quantities.billableCraneHours
  );

  // 3) Site leveling
  pushResourceLine(
    RESOURCE_ID_SITE_LEVELING,
    'تمهيد الموقع',
    'م²',
    quantities.levelingAreaSqm
  );

  // 4) Facility bases
  pushResourceLine(
    RESOURCE_ID_FACILITY_BASE,
    'قاعدة تجهيزات',
    'عدد',
    quantities.basesCount
  );

  // 5) Assembly labor (man-days)
  pushResourceLine(
    RESOURCE_ID_WORKER,
    'عامل',
    'يومية',
    quantities.assemblyManDays
  );

  let extraCostsTotal = 0;
  for (const ec of data.extraCosts) {
    extraCostsTotal = roundMoney(extraCostsTotal + parsePositiveNum(ec.amount));
  }

  let missingPriceCount = 0;
  let partialSum = 0;
  for (const l of lines) {
    if (l.missingPrice) {
      missingPriceCount += 1;
    } else if (l.lineTotal !== null) {
      partialSum = roundMoney(partialSum + l.lineTotal);
    }
  }
  const partialDirectCost = roundMoney(partialSum + extraCostsTotal);
  const hasMissingPrices = missingPriceCount > 0;
  const directCost = hasMissingPrices ? null : partialDirectCost;

  return {
    quantities,
    lines,
    extraCostsTotal,
    missingPriceCount,
    hasMissingPrices,
    directCost,
    partialDirectCost,
  };
}

/**
 * Re-evaluates a single project's 01.01.01 item(s) against the effective catalog and markups.
 * Skips items explicitly marked 'not_applicable'.
 */
export function repriceProjectMobilization(
  project: TenderProject,
  globalCatalog: ReadonlyArray<MarketPriceResource>,
  options: { ignoreFreeze?: boolean } = {}
): TenderProject {
  const effectiveCatalog = options.ignoreFreeze
    ? globalCatalog
    : getEffectiveCatalogForProject(project, globalCatalog);
  const markups: ProjectMarkups = getEffectiveMarkups(project);

  let changed = false;
  const now = new Date().toISOString();

  const nextItems = project.items.map((item) => {
    const isMob =
      item.calculatorId === 'nbv_01_01_01' ||
      item.catalogItemId === 'nbv_01_01_01' ||
      item.code === '01.01.01';
    if (!isMob || item.status === 'not_applicable') return item;
    if (!item.rateAnalysis || item.rateAnalysis.kind !== 'mob_01_01_01_v2') return item;

    const data = readMobilizationDataFromItem(item, project);
    const analysis = computeMobilizationRateAnalysis({
      facilitiesLog: project.facilitiesLog ?? [],
      data,
      catalog: effectiveCatalog,
    });

    const nextDirectCost = analysis.directCost;
    const nextUnitRate = computeSellingPrice(nextDirectCost, markups);
    const nextStatus = analysis.hasMissingPrices
      ? ('unpriced' as const)
      : item.status === 'assumed'
      ? ('assumed' as const)
      : ('measured' as const);

    if (
      item.directCost === nextDirectCost &&
      item.unitRate === nextUnitRate &&
      item.status === nextStatus &&
      item.quantity === 1
    ) {
      return item;
    }
    changed = true;
    return {
      ...item,
      quantity: 1,
      directCost: nextDirectCost,
      unitRate: nextUnitRate,
      status: nextStatus,
      updatedAt: now,
    };
  });

  if (!changed) return project;
  return {
    ...project,
    items: nextItems,
    updatedAt: now,
  };
}

/**
 * Propagates market price catalog updates to all UNFROZEN projects automatically.
 * Frozen projects keep their snapshot intact.
 */
export function repriceUnfrozenProjects(
  projects: ReadonlyArray<TenderProject>,
  globalCatalog: ReadonlyArray<MarketPriceResource>
): { projects: TenderProject[]; updatedProjects: TenderProject[] } {
  const updatedProjects: TenderProject[] = [];
  const nextProjects = projects.map((project) => {
    if (project.priceFreeze?.frozen) return project;
    const next = repriceProjectMobilization(project, globalCatalog);
    if (next !== project) {
      updatedProjects.push(next);
    }
    return next;
  });
  return { projects: nextProjects, updatedProjects };
}

export const CALC_NBV_01_01_01: ItemDefinition = {
  id: 'nbv_01_01_01',
  code: '01.01.01',
  title: 'التعبئة وتجهيز الموقع',
  measurementType: 'lump_sum',
  unit: 'ls',
  sectionIds: ['site_prep_demolition'],
  subsectionId: 'mobilization',
  scopes: ['new_build'],
  projectTypes: ['villas'],
  dependsOnDocumentIds: [],
  dependsOnDecisionIds: [],
  sharedInputs: [],
  itemInputs: [],
  compute: () => ({
    valid: true,
    quantity: 1,
    formulaText: '',
    explanation: '',
  }),
};
