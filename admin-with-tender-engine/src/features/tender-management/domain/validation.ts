import {
  APP_ID,
  AnswerState,
  BoqItem,
  CURRENCY_CODE,
  CompanyProfile,
  ConditionPhoto,
  ContractType,
  DEFAULT_VAT_RATE,
  DocumentState,
  ExportEnvelopeV2,
  FacilityLogRow,
  FloorScopeStatus,
  FloorType,
  ImportValidationResult,
  ItemStatus,
  LocationFields,
  MarketPriceResource,
  MeasurementType,
  MissingDataReason,
  PriceResourceKind,
  ProjectBuilding,
  ProjectMarkups,
  ProjectPriceFreeze,
  ProjectType,
  ReceivedDocument,
  RoofType,
  SCHEMA_VERSION,
  ScopeConfig,
  ScopeDescriptions,
  ScopeId,
  SequenceCounters,
  StructureType,
  TenderProject,
  UNPRICED_NOTE,
  UnitCode,
  UnitDecisions,
} from '../types/domain';
import { ensureDefaultResources } from './priceCatalog';
import {
  MEASUREMENT_TYPES,
  PROJECT_TYPES,
  SCOPE_LIST,
  buildDefaultDocuments,
  buildDefaultScopeDescriptions,
  buildDefaultScopes,
  getAllowedUnitsForMeasurement,
} from './catalog';
import {
  getAllDistinctSectionIdsForScope,
  getSectionsForProject,
  isKnownSectionIdForScope,
} from './trees';
import {
  mergeSequenceCounters,
  parseReferenceSequence,
  sanitizeCompanyCode,
} from './reference';

const VALID_PROJECT_TYPES = new Set<ProjectType>(PROJECT_TYPES.map((p) => p.value));
const VALID_SCOPE_IDS = new Set<ScopeId>(SCOPE_LIST.map((s) => s.id));
const VALID_MEASUREMENT_TYPES = new Set<MeasurementType>(
  MEASUREMENT_TYPES.map((m) => m.value)
);
const VALID_STATUSES = new Set<ItemStatus>([
  'not_started',
  'measured',
  'assumed',
  'unpriced',
  'not_applicable',
]);
const VALID_ANSWER_STATES = new Set<AnswerState>(['unanswered', 'yes', 'no', 'unknown']);
const VALID_CONTRACT_TYPES = new Set<ContractType>(['lump_sum', 'remeasurement', '']);

function isValidImageDataUrl(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(value.trim())
  );
}

export function validateCompanyProfileInput(input: {
  companyName: string;
  companyCode: string;
  email: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!input.companyName.trim()) {
    errors.push('اسم الشركة مطلوب.');
  }

  const sanitized = sanitizeCompanyCode(input.companyCode);
  if (sanitized.length < 2) {
    errors.push('اختصار الشركة يجب أن يحتوي على حرفين إنجليزيين أو رقمين على الأقل (مثل KRV).');
  }

  const email = input.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.push('صيغة البريد الإلكتروني غير صحيحة.');
  }

  return { valid: errors.length === 0, errors };
}

export function validateProjectInput(input: {
  name: string;
  projectType: ProjectType;
  activeScopes: ReadonlyArray<ScopeId>;
  vatEnabled: boolean;
  vatRate: number;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!input.name.trim()) {
    errors.push('اسم المشروع / المناقصة مطلوب للبدء.');
  } else if (input.name.trim().length > 140) {
    errors.push('اسم المشروع طويل جداً (الحد الأقصى 140 حرفاً).');
  }

  if (!VALID_PROJECT_TYPES.has(input.projectType)) {
    errors.push('نوع المبنى المختار غير صالح.');
  }

  if (!input.activeScopes || input.activeScopes.length === 0) {
    errors.push('يجب اختيار نطاق عمل واحد على الأقل للمناقصة.');
  }

  if (input.vatEnabled) {
    if (!Number.isFinite(input.vatRate) || input.vatRate < 0 || input.vatRate > 100) {
      errors.push('نسبة الضريبة يجب أن تكون بين 0 و 100.');
    }
  }

  return { valid: errors.length === 0, errors };
}

export function validateBoqItemInput(input: {
  scopeId: ScopeId;
  sectionId: string;
  description: string;
  measurementType: MeasurementType;
  unit: UnitCode;
  status: ItemStatus;
  quantity: number | null;
  unitRate: number | null;
  assumptionNote: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!VALID_SCOPE_IDS.has(input.scopeId)) {
    errors.push('النطاق المختار غير صالح.');
  } else if (!isKnownSectionIdForScope(input.scopeId, input.sectionId)) {
    errors.push('القسم المختار غير تابع لهذا النطاق.');
  }

  if (!input.description.trim()) {
    errors.push('وصف البند مطلوب.');
  }

  if (!VALID_MEASUREMENT_TYPES.has(input.measurementType)) {
    errors.push('نوع القياس يجب أن يكون من القائمة الثابتة.');
  } else {
    const allowedUnits = getAllowedUnitsForMeasurement(input.measurementType);
    if (!allowedUnits.includes(input.unit)) {
      errors.push('الوحدة المختارة لا تتوافق مع نوع القياس المحدد.');
    }
  }

  if (!VALID_STATUSES.has(input.status)) {
    errors.push('حالة البند غير صالحة.');
  }

  if (input.quantity !== null) {
    if (!Number.isFinite(input.quantity) || input.quantity < 0) {
      errors.push('الكمية يجب أن تكون رقماً صفراً أو موجباً (الخصم لا يتحول إلى إضافة).');
    }
  }

  if (input.unitRate !== null) {
    if (!Number.isFinite(input.unitRate) || input.unitRate < 0) {
      errors.push('سعر الوحدة يجب أن يكون رقماً غير سالب.');
    }
  }

  if (input.status === 'assumed' && !input.assumptionNote.trim()) {
    errors.push('عند اختيار حالة "بافتراض" يجب كتابة الافتراض المعتمد بوضوح.');
  }

  return { valid: errors.length === 0, errors };
}

export function buildExportEnvelopeV2(data: {
  companyProfile: CompanyProfile | null;
  sequenceCounters: SequenceCounters;
  marketPriceCatalog?: MarketPriceResource[];
  projects: TenderProject[];
  photos: ConditionPhoto[];
}): ExportEnvelopeV2 {
  return {
    appId: APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    companyProfile: data.companyProfile,
    sequenceCounters: data.sequenceCounters,
    marketPriceCatalog: data.marketPriceCatalog,
    projects: data.projects,
    photos: data.photos,
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asAnswerState(value: unknown): AnswerState {
  return typeof value === 'string' && VALID_ANSWER_STATES.has(value as AnswerState)
    ? (value as AnswerState)
    : 'unanswered';
}

const VALID_RESOURCE_KINDS = new Set<PriceResourceKind>([
  'transport',
  'crane',
  'leveling',
  'base',
  'labor',
  'custom',
]);

function normalizeMarketPriceCatalog(raw: unknown): MarketPriceResource[] | null {
  if (!Array.isArray(raw)) return null;
  const rows: MarketPriceResource[] = [];
  for (const r of raw) {
    if (!isObject(r)) continue;
    const id = asString(r.id).trim();
    const name = asString(r.name).trim();
    const unit = asString(r.unit).trim();
    if (!id || !name || !unit) continue;
    const kind: PriceResourceKind =
      typeof r.kind === 'string' && VALID_RESOURCE_KINDS.has(r.kind as PriceResourceKind)
        ? (r.kind as PriceResourceKind)
        : 'custom';
    const price =
      typeof r.price === 'number' && Number.isFinite(r.price) && r.price >= 0
        ? r.price
        : null;
    const minHours =
      typeof r.minHours === 'number' && Number.isFinite(r.minHours) && r.minHours >= 0
        ? r.minHours
        : null;
    rows.push({
      id,
      name,
      unit,
      kind,
      price,
      supplier: asString(r.supplier),
      updatedAt: typeof r.updatedAt === 'string' && r.updatedAt.trim() ? r.updatedAt : null,
      includesCrane: kind === 'transport' ? Boolean(r.includesCrane) : undefined,
      minHours: kind === 'crane' ? minHours : undefined,
      isDefault: r.isDefault ? true : undefined,
    });
  }
  return rows.length > 0 ? ensureDefaultResources(rows) : null;
}

function normalizeFacilitiesLog(raw: unknown): FacilityLogRow[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const rows: FacilityLogRow[] = [];
  for (const r of raw) {
    if (!isObject(r)) continue;
    rows.push({
      id: asString(r.id).trim() || `fac-${cryptoRandomFallback()}`,
      equipment: asString(r.equipment),
      usage: asString(r.usage),
      count: r.count !== undefined && r.count !== null ? String(r.count) : '',
      transportTypeId: asString(r.transportTypeId),
      trips: r.trips !== undefined && r.trips !== null ? String(r.trips) : '',
      craneHours: r.craneHours !== undefined && r.craneHours !== null ? String(r.craneHours) : '',
    });
  }
  return rows;
}

function normalizeMarkups(raw: unknown): ProjectMarkups | undefined {
  if (!isObject(raw)) return undefined;
  const toPct = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0;
  return {
    indirectPercent: toPct(raw.indirectPercent),
    riskPercent: toPct(raw.riskPercent),
    profitPercent: toPct(raw.profitPercent),
  };
}

function normalizePriceFreeze(raw: unknown): ProjectPriceFreeze | undefined {
  if (!isObject(raw)) return undefined;
  const snapshotCatalog = normalizeMarketPriceCatalog(raw.snapshotCatalog) ?? [];
  return {
    frozen: Boolean(raw.frozen),
    frozenAt: typeof raw.frozenAt === 'string' && raw.frozenAt.trim() ? raw.frozenAt : null,
    snapshotCatalog,
  };
}

function normalizeImportedCompanyProfile(
  raw: unknown,
  warnings: string[]
): CompanyProfile | null {
  if (!isObject(raw)) return null;
  const companyName = asString(raw.companyName).trim();
  const companyCode = sanitizeCompanyCode(asString(raw.companyCode));
  if (!companyName && !companyCode) return null;

  let logoDataUrl: string | null = null;
  if (typeof raw.logoDataUrl === 'string' && raw.logoDataUrl.trim()) {
    if (isValidImageDataUrl(raw.logoDataUrl)) {
      logoDataUrl = raw.logoDataUrl;
    } else {
      warnings.push('تم تجاهل شعار الشركة في النسخة الاحتياطية لأن صيغته غير صالحة.');
    }
  }

  return {
    companyName: companyName || 'شركة غير مسماة',
    companyCode: companyCode || 'PRJ',
    logoDataUrl,
    phone: asString(raw.phone),
    email: asString(raw.email),
    address: asString(raw.address),
    trn: asString(raw.trn),
    updatedAt: asString(raw.updatedAt, new Date().toISOString()),
  };
}

function normalizeImportedPhoto(
  raw: unknown,
  warnings: string[]
): ConditionPhoto | null {
  if (!isObject(raw)) return null;
  const id = asString(raw.id).trim();
  const projectId = asString(raw.projectId).trim();
  if (!id || !projectId) return null;

  if (!isValidImageDataUrl(raw.dataUrl)) {
    warnings.push(`تم تجاهل صورة حالة غير صالحة (${asString(raw.fileName, id)}).`);
    return null;
  }

  return {
    id,
    projectId,
    scopeId: 'completion',
    fileName: asString(raw.fileName, 'photo.jpg'),
    caption: asString(raw.caption),
    dataUrl: raw.dataUrl,
    createdAt: asString(raw.createdAt, new Date().toISOString()),
  };
}

function normalizeImportedItem(
  raw: unknown,
  defaultScopeId: ScopeId,
  defaultSectionId: string
): { item: BoqItem | null; error?: string } {
  if (!isObject(raw)) {
    return { item: null, error: 'يوجد بند ببنية غير صالحة.' };
  }

  const scopeId: ScopeId =
    typeof raw.scopeId === 'string' && VALID_SCOPE_IDS.has(raw.scopeId as ScopeId)
      ? (raw.scopeId as ScopeId)
      : defaultScopeId;

  const validSectionIds = getAllDistinctSectionIdsForScope(scopeId);
  const rawSectionId = asString(raw.sectionId);
  const sectionId =
    rawSectionId && isKnownSectionIdForScope(scopeId, rawSectionId)
      ? rawSectionId
      : isKnownSectionIdForScope(scopeId, defaultSectionId)
      ? defaultSectionId
      : validSectionIds[0] ?? defaultSectionId;

  const description = asString(raw.description).trim();
  if (!description) {
    return { item: null, error: 'يوجد بند بدون وصف.' };
  }

  const measurementType =
    typeof raw.measurementType === 'string' &&
    VALID_MEASUREMENT_TYPES.has(raw.measurementType as MeasurementType)
      ? (raw.measurementType as MeasurementType)
      : null;

  if (!measurementType) {
    return {
      item: null,
      error: `البند "${description}" لا يحتوي على نوع قياس صالح من القائمة الثابتة.`,
    };
  }

  const allowedUnits = getAllowedUnitsForMeasurement(measurementType);
  const unit =
    typeof raw.unit === 'string' && allowedUnits.includes(raw.unit as UnitCode)
      ? (raw.unit as UnitCode)
      : null;

  if (!unit) {
    return {
      item: null,
      error: `البند "${description}" لا يحتوي على وحدة متوافقة مع نوع القياس.`,
    };
  }

  const status: ItemStatus =
    typeof raw.status === 'string' && VALID_STATUSES.has(raw.status as ItemStatus)
      ? (raw.status as ItemStatus)
      : 'not_started';

  const rawQuantity = raw.quantity;
  const quantity =
    rawQuantity === null || rawQuantity === undefined
      ? null
      : typeof rawQuantity === 'number' && Number.isFinite(rawQuantity) && rawQuantity >= 0
      ? rawQuantity
      : NaN;

  if (Number.isNaN(quantity)) {
    return { item: null, error: `كمية البند "${description}" غير صالحة.` };
  }

  const rawUnitRate = raw.unitRate;
  const unitRate =
    rawUnitRate === null || rawUnitRate === undefined
      ? null
      : typeof rawUnitRate === 'number' && Number.isFinite(rawUnitRate) && rawUnitRate >= 0
      ? rawUnitRate
      : NaN;

  if (Number.isNaN(unitRate)) {
    return { item: null, error: `سعر الوحدة للبند "${description}" غير صالح.` };
  }

  const baseNotes = asString(raw.notes);
  const notes =
    status === 'unpriced' && !baseNotes.includes(UNPRICED_NOTE)
      ? baseNotes.trim()
        ? `${UNPRICED_NOTE}\n${baseNotes.trim()}`
        : UNPRICED_NOTE
      : baseNotes;

  const now = new Date().toISOString();

  const validReasons = new Set<MissingDataReason>([
    'soil_report',
    'struct_drawings',
    'arch_drawings',
    'mep_drawings',
    'specifications',
    'other',
  ]);
  const missingDataReasons = Array.isArray(raw.missingDataReasons)
    ? raw.missingDataReasons.filter(
        (r): r is MissingDataReason => typeof r === 'string' && validReasons.has(r as MissingDataReason)
      )
    : undefined;

  const calculatorInputs: Record<string, string> | undefined = isObject(raw.calculatorInputs)
    ? Object.fromEntries(
        Object.entries(raw.calculatorInputs).filter(
          (entry): entry is [string, string] => typeof entry[1] === 'string'
        )
      )
    : undefined;

  return {
    item: {
      id: asString(raw.id).trim() || `item-${cryptoRandomFallback()}`,
      scopeId,
      sectionId,
      buildingId:
        typeof raw.buildingId === 'string' && raw.buildingId.trim()
          ? raw.buildingId.trim()
          : undefined,
      code: asString(raw.code),
      location: asString(raw.location),
      description,
      measurementType,
      unit,
      status,
      quantity:
        status === 'unpriced'
          ? unit === 'ls' && quantity === 1
            ? 1
            : null
          : quantity,
      formulaText: asString(raw.formulaText),
      unitRate: status === 'unpriced' ? null : unitRate,
      rateBreakdown: null,
      notes,
      assumptionNote: asString(raw.assumptionNote),
      manualOverride: Boolean(raw.manualOverride),
      isManual: raw.isManual ? true : undefined,
      catalogItemId:
        typeof raw.catalogItemId === 'string' && raw.catalogItemId.trim()
          ? raw.catalogItemId.trim()
          : undefined,
      groupKey:
        typeof raw.groupKey === 'string' && raw.groupKey.trim()
          ? raw.groupKey.trim()
          : undefined,
      calculatorId:
        typeof raw.calculatorId === 'string' && raw.calculatorId.trim()
          ? raw.calculatorId.trim()
          : undefined,
      calculatorInputs,
      directCost:
        typeof raw.directCost === 'number' && Number.isFinite(raw.directCost) && raw.directCost >= 0
          ? raw.directCost
          : raw.directCost === null
          ? null
          : undefined,
      rateAnalysis: isObject(raw.rateAnalysis) ? raw.rateAnalysis : undefined,
      missingDataReasons:
        missingDataReasons && missingDataReasons.length > 0 ? missingDataReasons : undefined,
      missingDataOtherText:
        typeof raw.missingDataOtherText === 'string' && raw.missingDataOtherText.trim()
          ? raw.missingDataOtherText
          : undefined,
      autoNoteText:
        typeof raw.autoNoteText === 'string' && raw.autoNoteText.trim()
          ? raw.autoNoteText
          : undefined,
      noteEditedByUser: raw.noteEditedByUser ? true : undefined,
      linkedQuestionId:
        typeof raw.linkedQuestionId === 'string' ? raw.linkedQuestionId : undefined,
      subsectionId:
        typeof raw.subsectionId === 'string' && raw.subsectionId.trim()
          ? raw.subsectionId.trim()
          : undefined,
      updatedAt: asString(raw.updatedAt, now),
    },
  };
}

function normalizeScopeDescriptions(raw: unknown): ScopeDescriptions {
  const defaults = buildDefaultScopeDescriptions();
  if (!isObject(raw)) return defaults;

  if (isObject(raw.new_build)) {
    defaults.new_build = {
      areaSqm: asString(raw.new_build.areaSqm),
      landAreaSqm: asString(raw.new_build.landAreaSqm),
      buildingsCount: asString(raw.new_build.buildingsCount),
      floorsCount: asString(raw.new_build.floorsCount),
      hasBasement: asAnswerState(raw.new_build.hasBasement),
      roofDetails: asString(raw.new_build.roofDetails),
    };
  }
  if (isObject(raw.extension)) {
    const rawKind = asString(raw.extension.extensionKind);
    const extensionKind =
      rawKind === 'horizontal' || rawKind === 'vertical' || rawKind === 'both'
        ? rawKind
        : '';
    defaults.extension = {
      areaSqm: asString(raw.extension.areaSqm),
      extensionKind,
      addedAreaSqm: asString(raw.extension.addedAreaSqm),
      existingLoadCapacity: asString(raw.extension.existingLoadCapacity),
      tieInDetails: asString(raw.extension.tieInDetails),
      isOccupied: asAnswerState(raw.extension.isOccupied),
    };
  }
  if (isObject(raw.completion)) {
    defaults.completion = {
      areaSqm: asString(raw.completion.areaSqm),
      stopStage: asString(raw.completion.stopStage),
      sectionCompletionNotes: asString(raw.completion.sectionCompletionNotes),
      defects: asString(raw.completion.defects),
      exposedMaterialsAndRebar: asString(raw.completion.exposedMaterialsAndRebar),
      licenseStatus: asString(raw.completion.licenseStatus),
    };
  }
  if (isObject(raw.maintenance)) {
    defaults.maintenance = {
      areaSqm: asString(raw.maintenance.areaSqm),
      buildingAge: asString(raw.maintenance.buildingAge),
      issues: asString(raw.maintenance.issues),
      coveredSystems: asString(raw.maintenance.coveredSystems),
      isOccupied: asAnswerState(raw.maintenance.isOccupied),
    };
  }
  if (isObject(raw.fitout)) {
    defaults.fitout = {
      areaSqm: asString(raw.fitout.areaSqm),
      floorLevel: asString(raw.fitout.floorLevel),
      shellCondition: asString(raw.fitout.shellCondition),
      workingHours: asString(raw.fitout.workingHours),
      landlordApprovals: asString(raw.fitout.landlordApprovals),
    };
  }
  return defaults;
}

function normalizeDocuments(raw: unknown): ReceivedDocument[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return buildDefaultDocuments();
  }
  const result: ReceivedDocument[] = [];
  for (const d of raw) {
    if (!isObject(d)) continue;
    const id = asString(d.id).trim();
    const label = asString(d.label).trim();
    if (!id || !label) continue;
    const state: DocumentState = d.state === 'available' ? 'available' : 'unavailable';
    result.push({
      id,
      label,
      state,
      isCustom: Boolean(d.isCustom),
      notes: typeof d.notes === 'string' ? d.notes : undefined,
    });
  }
  return result.length > 0 ? result : buildDefaultDocuments();
}

function normalizeImportedProject(
  raw: unknown,
  isV1: boolean,
  warnings: string[],
  errors: string[]
): TenderProject | null {
  if (!isObject(raw)) {
    errors.push('يوجد مشروع ببنية غير صالحة داخل الملف.');
    return null;
  }

  const name = asString(raw.name).trim();
  if (!name) {
    errors.push('يوجد مشروع بدون اسم في ملف الاستيراد.');
    return null;
  }

  const projectType: ProjectType =
    typeof raw.projectType === 'string' &&
    VALID_PROJECT_TYPES.has(raw.projectType as ProjectType)
      ? (raw.projectType as ProjectType)
      : 'villas';

  if (
    typeof raw.projectType !== 'string' ||
    !VALID_PROJECT_TYPES.has(raw.projectType as ProjectType)
  ) {
    warnings.push(
      `نوع المشروع غير معروف في "${name}" وتم ضبطه مؤقتاً على "فلل ومجمعات" للمراجعة.`
    );
  }

  // Build scopes
  let scopes: Record<ScopeId, ScopeConfig> = buildDefaultScopes(['new_build'], projectType);
  if (isV1) {
    if (isObject(raw.sectionConfigs)) {
      for (const secId of getAllDistinctSectionIdsForScope('new_build')) {
        const cfg = raw.sectionConfigs[secId];
        if (isObject(cfg) && typeof cfg.applicable === 'boolean') {
          scopes.new_build.sectionConfigs[secId] = {
            sectionId: secId,
            applicable: cfg.applicable,
          };
        }
      }
    }
  } else if (isObject(raw.scopes)) {
    const built = buildDefaultScopes([], projectType);
    let anyActive = false;
    for (const sm of SCOPE_LIST) {
      const rawScope = raw.scopes[sm.id];
      if (isObject(rawScope)) {
        const active = Boolean(rawScope.active);
        if (active) anyActive = true;
        const secConfigs = { ...built[sm.id].sectionConfigs };
        if (isObject(rawScope.sectionConfigs)) {
          const allSecIds = new Set([
            ...getAllDistinctSectionIdsForScope(sm.id),
            ...Object.keys(rawScope.sectionConfigs),
          ]);
          for (const secId of allSecIds) {
            const c = rawScope.sectionConfigs[secId];
            if (isObject(c) && typeof c.applicable === 'boolean') {
              let subsectionApplicable: Record<string, boolean> | undefined;
              if (isObject(c.subsectionApplicable)) {
                subsectionApplicable = {};
                for (const [subKey, subVal] of Object.entries(c.subsectionApplicable)) {
                  if (typeof subVal === 'boolean') {
                    subsectionApplicable[subKey] = subVal;
                  }
                }
              }
              secConfigs[secId] = {
                sectionId: secId,
                applicable: c.applicable,
                ...(subsectionApplicable ? { subsectionApplicable } : {}),
              };
            }
          }
        }
        built[sm.id] = {
          scopeId: sm.id,
          active,
          sectionConfigs: secConfigs,
        };
      }
    }
    if (!anyActive) {
      built.new_build.active = true;
      warnings.push(`لم يُعثر على نطاق نشط في "${name}" وتم تفعيل "إنشاء جديد" مؤقتاً.`);
    }
    scopes = built;
  }

  const fallbackScopeId: ScopeId =
    SCOPE_LIST.find((s) => scopes[s.id].active)?.id ?? 'new_build';

  const items: BoqItem[] = [];
  if (Array.isArray(raw.items)) {
    for (const rawItem of raw.items) {
      const parsed = normalizeImportedItem(
        rawItem,
        fallbackScopeId,
        getSectionsForProject(fallbackScopeId, projectType)[0]?.id ?? 'earthworks'
      );
      if (parsed.item) {
        items.push(parsed.item);
      } else if (parsed.error) {
        errors.push(`مشروع "${name}": ${parsed.error}`);
      }
    }
  }

  const vatEnabled = typeof raw.vatEnabled === 'boolean' ? raw.vatEnabled : false;
  const rawVatRate =
    typeof raw.vatRate === 'number' && Number.isFinite(raw.vatRate)
      ? raw.vatRate
      : DEFAULT_VAT_RATE;
  const vatRate = Math.min(100, Math.max(0, rawVatRate));

  const reference = asString(raw.reference);
  const parsedRef = parseReferenceSequence(reference);
  const referenceYear =
    typeof raw.referenceYear === 'number' && Number.isInteger(raw.referenceYear)
      ? raw.referenceYear
      : parsedRef?.year ?? new Date().getFullYear();
  const referenceSeq =
    typeof raw.referenceSeq === 'number' && Number.isInteger(raw.referenceSeq)
      ? raw.referenceSeq
      : parsedRef?.seq ?? 0;

  const locationFields: LocationFields = isObject(raw.locationFields)
    ? {
        emirate: asString(raw.locationFields.emirate),
        area: asString(raw.locationFields.area),
        basinOrSector: asString(raw.locationFields.basinOrSector),
        plotNumber: asString(raw.locationFields.plotNumber),
      }
    : {
        emirate: '',
        area: asString(raw.location),
        basinOrSector: '',
        plotNumber: '',
      };

  const contractTypeRaw = asString(raw.contractType);
  const contractType: ContractType = VALID_CONTRACT_TYPES.has(
    contractTypeRaw as ContractType
  )
    ? (contractTypeRaw as ContractType)
    : '';

  const questionAnswers: Record<string, AnswerState> = {};
  if (isObject(raw.questionAnswers)) {
    for (const [k, v] of Object.entries(raw.questionAnswers)) {
      questionAnswers[k] = asAnswerState(v);
    }
  }

  const questionDetails: Record<string, Record<string, string>> = {};
  if (isObject(raw.questionDetails)) {
    for (const [qId, fields] of Object.entries(raw.questionDetails)) {
      if (isObject(fields)) {
        const clean: Record<string, string> = {};
        for (const [fk, fv] of Object.entries(fields)) {
          if (typeof fv === 'string') clean[fk] = fv;
        }
        questionDetails[qId] = clean;
      }
    }
  }

  const now = new Date().toISOString();

  const isPreview = Boolean(raw.isPreview) || /^PRV-/i.test(reference.trim());
  const cleanName = isPreview ? name.replace(/\s*—\s*معاينة\s*$/, '') : name;

  const validFloorType = (v: unknown): FloorType =>
    v === 'basement' ||
    v === 'ground' ||
    v === 'mezzanine' ||
    v === 'upper_parking' ||
    v === 'first' ||
    v === 'typical' ||
    v === 'penthouse'
      ? v
      : 'typical';

  const validScopeStatus = (v: unknown): FloorScopeStatus =>
    v === 'existing' || v === 'new' || v === 'work_on_existing' ? v : '';

  const validStructureType = (v: unknown): StructureType =>
    v === 'concrete' || v === 'steel' || v === 'mixed' || v === 'unknown' ? v : '';

  const validRoofType = (v: unknown): RoofType =>
    v === 'concrete' || v === 'metal_panels' || v === 'mixed' || v === 'unknown' ? v : '';

  const buildings: ProjectBuilding[] | undefined = Array.isArray(raw.buildings)
    ? raw.buildings
        .filter((b): b is Record<string, unknown> => isObject(b))
        .map((b, bi) => {
          const rawRoof = isObject(b.roof) ? b.roof : {};
          const rawFloors = Array.isArray(b.floors) ? b.floors : [];
          return {
            id: asString(b.id).trim() || `bld-${bi + 1}-${cryptoRandomFallback()}`,
            name: asString(b.name).trim() || `مبنى ${bi + 1}`,
            identicalCount: Math.max(1, Math.floor(Number(b.identicalCount) || 1)),
            clearHeightM: asString(b.clearHeightM),
            structureType: validStructureType(b.structureType),
            roofType: validRoofType(b.roofType),
            basement: asAnswerState(b.basement),
            basementFloorsCount: Math.max(0, Math.floor(Number(b.basementFloorsCount) || 0)),
            aboveGroundFloorsCount: Math.max(0, Math.floor(Number(b.aboveGroundFloorsCount) || 0)),
            floors: rawFloors
              .filter((f): f is Record<string, unknown> => isObject(f))
              .map((f, fi) => ({
                id: asString(f.id).trim() || `flr-${fi + 1}-${cryptoRandomFallback()}`,
                order: typeof f.order === 'number' && Number.isFinite(f.order) ? f.order : fi,
                floorType: validFloorType(f.floorType),
                name: asString(f.name),
                repeatCount: Math.max(1, Math.floor(Number(f.repeatCount) || 1)),
                areaSqm: asString(f.areaSqm),
                scopeStatus: validScopeStatus(f.scopeStatus),
                isCustomName: Boolean(f.isCustomName),
              })),
            roof: {
              parapet: asAnswerState(rawRoof.parapet),
              roofWaterproofingTiling: asAnswerState(rawRoof.roofWaterproofingTiling),
              roofCanopy: asAnswerState(rawRoof.roofCanopy),
            },
          };
        })
    : undefined;

  const separateUnits =
    raw.separateUnits === 'yes' || raw.separateUnits === 'no'
      ? raw.separateUnits
      : undefined;

  const unitDecisions: Record<string, UnitDecisions> | undefined = isObject(raw.unitDecisions)
    ? Object.fromEntries(
        Object.entries(raw.unitDecisions)
          .filter((entry): entry is [string, Record<string, unknown>] => isObject(entry[1]))
          .map(([uid, val]) => [
            uid,
            {
              elevator: asAnswerState(val.elevator),
              pool: asAnswerState(val.pool),
              ground_tank: asAnswerState(val.ground_tank),
            },
          ])
      )
    : undefined;

  return {
    id: asString(raw.id).trim() || `prj-${cryptoRandomFallback()}`,
    schemaVersion: SCHEMA_VERSION,
    isPreview,
    name: cleanName,
    reference,
    referenceYear,
    referenceSeq,
    referenceCompanyCode: asString(raw.referenceCompanyCode),
    client: asString(raw.client),
    consultant: asString(raw.consultant),
    submissionDate: asString(raw.submissionDate),
    inquiryDeadline: asString(raw.inquiryDeadline),
    siteVisitDate: asString(raw.siteVisitDate),
    offerValidityDays: asString(raw.offerValidityDays),
    duration: asString(raw.duration),
    contractType,
    measurementMethod: asString(raw.measurementMethod),
    locationFields,
    scopes,
    projectType,
    generalAreaSqm: asString(raw.generalAreaSqm),
    scopeDescriptions: normalizeScopeDescriptions(raw.scopeDescriptions),
    buildings,
    separateUnits,
    unitDecisions,
    questionAnswers,
    questionDetails,
    documents: normalizeDocuments(raw.documents),
    facilitiesLog: normalizeFacilitiesLog(raw.facilitiesLog),
    facilitiesLogApplicable:
      typeof raw.facilitiesLogApplicable === 'boolean'
        ? raw.facilitiesLogApplicable
        : undefined,
    markups: normalizeMarkups(raw.markups),
    priceFreeze: normalizePriceFreeze(raw.priceFreeze),
    currency: CURRENCY_CODE,
    vatEnabled,
    vatRate,
    items,
    createdAt: asString(raw.createdAt, now),
    updatedAt: asString(raw.updatedAt, now),
  };
}

export function validateImportPayload(rawJson: string): ImportValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      format: 'unknown',
      schemaVersion: null,
      projectCount: 0,
      itemCount: 0,
      photoCount: 0,
      priceResourceCount: 0,
      hasCompanyProfile: false,
      hasLogo: false,
      errors: ['الملف ليس بصيغة JSON صالحة.'],
      warnings: [],
      companyProfile: null,
      sequenceCounters: {},
      marketPriceCatalog: null,
      projects: [],
      photos: [],
    };
  }

  if (!isObject(parsed)) {
    return {
      valid: false,
      format: 'unknown',
      schemaVersion: null,
      projectCount: 0,
      itemCount: 0,
      photoCount: 0,
      priceResourceCount: 0,
      hasCompanyProfile: false,
      hasLogo: false,
      errors: ['بنية الملف غير متوافقة (المتوقع كائن JSON رئيسي).'],
      warnings: [],
      companyProfile: null,
      sequenceCounters: {},
      marketPriceCatalog: null,
      projects: [],
      photos: [],
    };
  }

  // Current v2 or v1 envelope
  if (parsed.appId === APP_ID && Array.isArray(parsed.projects)) {
    const schemaVersion =
      typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : null;

    if (schemaVersion === null) {
      errors.push('الملف لا يحتوي على رقم إصدار صالح.');
    } else if (schemaVersion > SCHEMA_VERSION) {
      errors.push(
        `رقم إصدار الملف (${schemaVersion}) أحدث من الإصدار الحالي (${SCHEMA_VERSION}).`
      );
    }

    const isV1 = schemaVersion === 1;
    if (isV1) {
      warnings.push(
        'تم اكتشاف نسخة احتياطية من الإصدار 1، وتمت ترقيتها تلقائياً إلى بنية الإصدار 2 ضمن نطاق «إنشاء جديد».'
      );
    }

    const projects: TenderProject[] = [];
    for (const rawProject of parsed.projects) {
      const normalized = normalizeImportedProject(rawProject, isV1, warnings, errors);
      if (normalized) {
        projects.push(normalized);
      }
    }

    const photos: ConditionPhoto[] = [];
    if (Array.isArray(parsed.photos)) {
      for (const rawPhoto of parsed.photos) {
        const photo = normalizeImportedPhoto(rawPhoto, warnings);
        if (photo) photos.push(photo);
      }
    }

    const companyProfile = normalizeImportedCompanyProfile(parsed.companyProfile, warnings);
    const marketPriceCatalog = normalizeMarketPriceCatalog(parsed.marketPriceCatalog);

    const rawCounters = isObject(parsed.sequenceCounters)
      ? (parsed.sequenceCounters as Record<string, unknown>)
      : {};
    const sanitizedIncoming: SequenceCounters = {};
    for (const [y, v] of Object.entries(rawCounters)) {
      if (typeof v === 'number' && Number.isInteger(v) && v > 0) {
        sanitizedIncoming[y] = v;
      }
    }
    const sequenceCounters = mergeSequenceCounters({}, sanitizedIncoming, projects);

    if (projects.length === 0 && errors.length === 0 && !companyProfile) {
      warnings.push('الملف لا يحتوي على مشاريع أو بيانات شركة.');
    }

    const itemCount = projects.reduce((sum, p) => sum + p.items.length, 0);

    return {
      valid: errors.length === 0,
      format: isV1 ? 'v1_migrated' : 'v2',
      schemaVersion,
      projectCount: projects.length,
      itemCount,
      photoCount: photos.length,
      priceResourceCount: marketPriceCatalog ? marketPriceCatalog.length : 0,
      hasCompanyProfile: Boolean(companyProfile),
      hasLogo: Boolean(companyProfile?.logoDataUrl),
      errors,
      warnings,
      companyProfile: errors.length === 0 ? companyProfile : null,
      sequenceCounters: errors.length === 0 ? sequenceCounters : {},
      marketPriceCatalog: errors.length === 0 ? marketPriceCatalog : null,
      projects: errors.length === 0 ? projects : [],
      photos: errors.length === 0 ? photos : [],
    };
  }

  // Legacy format candidate detection without silently guessing formulas/fields
  const looksLegacy =
    Array.isArray(parsed.projects) ||
    Array.isArray(parsed.tenders) ||
    Array.isArray(parsed.boq) ||
    Array.isArray(parsed.items) ||
    typeof parsed.projectName === 'string';

  if (looksLegacy) {
    return {
      valid: false,
      format: 'legacy_candidate',
      schemaVersion:
        typeof parsed.version === 'number'
          ? parsed.version
          : typeof parsed.schemaVersion === 'number'
          ? parsed.schemaVersion
          : null,
      projectCount: 0,
      itemCount: 0,
      photoCount: 0,
      priceResourceCount: 0,
      hasCompanyProfile: false,
      hasLogo: false,
      errors: [
        'تم اكتشاف ملف قديم أو بصيغة مختلفة، لكن محوّل النسخة القديمة لم يُفعّل بعد لعدم توفر عينة مرجعية من التطبيق القديم. لم يتم تعديل بياناتك الحالية.',
      ],
      warnings: [
        'يرجى مشاركة عينة من ملف التصدير القديم ليتم ربط حقوله ومعادلاته بشكل آمن ودقيق.',
      ],
      companyProfile: null,
      sequenceCounters: {},
      marketPriceCatalog: null,
      projects: [],
      photos: [],
    };
  }

  return {
    valid: false,
    format: 'unknown',
    schemaVersion: null,
    projectCount: 0,
    itemCount: 0,
    photoCount: 0,
    priceResourceCount: 0,
    hasCompanyProfile: false,
    hasLogo: false,
    errors: ['تعذّر التعرّف على صيغة الملف. لم يتم إجراء أي تغيير على البيانات الحالية.'],
    warnings: [],
    companyProfile: null,
    sequenceCounters: {},
    marketPriceCatalog: null,
    projects: [],
    photos: [],
  };
}

function cryptoRandomFallback(): string {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.randomUUID === 'function'
  ) {
    return globalThis.crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}
