import {
  ContractType,
  DocumentState,
  ExtensionKind,
  ItemStatus,
  MeasurementType,
  ProjectType,
  ReceivedDocument,
  ScopeConfig,
  ScopeDescriptions,
  ScopeId,
  ScopeSectionConfig,
  ScopeSectionDefinition,
  UnitCode,
} from '../types/domain';
import { getSectionDefinitionForProject, getSectionsForProject } from './trees';

export const PROJECT_TYPES: ReadonlyArray<{
  value: ProjectType;
  label: string;
  description: string;
}> = [
  { value: 'villas', label: 'فلل ومجمعات', description: 'فيلا مفردة أو مجمع فلل سكنية بمرافق خارجية.' },
  { value: 'residential', label: 'سكني', description: 'بناية سكنية متعددة الطوابق مع مواقف وخدمات مشتركة.' },
  { value: 'commercial', label: 'تجاري / إداري', description: 'مبنى مكاتب أو معارض تجارية أو مركز أعمال.' },
  { value: 'industrial', label: 'صناعي / مستودع', description: 'مستودعات أو منشآت صناعية خفيفة وساحات تحميل.' },
];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  villas: 'فلل ومجمعات',
  residential: 'سكني',
  commercial: 'تجاري / إداري',
  industrial: 'صناعي / مستودع',
};

export const SCOPE_LIST: ReadonlyArray<{
  id: ScopeId;
  label: string;
  description: string;
}> = [
  { id: 'new_build', label: 'إنشاء جديد', description: 'مبنى أو مشروع جديد من البداية حتى التسليم.' },
  { id: 'extension', label: 'إضافة', description: 'إضافة أفقية أو رأسية على مبنى قائم مع الربط به.' },
  { id: 'completion', label: 'استكمال', description: 'استكمال مشروع متوقف (حصر المتبقي والإصلاحات فقط).' },
  { id: 'maintenance', label: 'صيانة عامة', description: 'إصلاحات وترميم وصيانة أنظمة مبنى قائم.' },
  { id: 'fitout', label: 'تجهيز داخلي', description: 'تجهيز وتنفيذ الفراغات الداخلية والأنظمة المرتبطة بها.' },
];

export const SCOPE_LABELS: Record<ScopeId, string> = {
  new_build: 'إنشاء جديد',
  extension: 'إضافة',
  completion: 'استكمال',
  maintenance: 'صيانة عامة',
  fitout: 'تجهيز داخلي',
};

export const CONTRACT_TYPE_LABELS: Record<Exclude<ContractType, ''>, string> = {
  lump_sum: 'مقطوعية',
  remeasurement: 'إعادة قياس',
};

export const EXTENSION_KIND_LABELS: Record<Exclude<ExtensionKind, ''>, string> = {
  horizontal: 'أفقية',
  vertical: 'رأسية',
  both: 'أفقية ورأسية',
};

export const ANSWER_STATE_OPTIONS = [
  { value: 'yes' as const, label: 'نعم' },
  { value: 'no' as const, label: 'لا' },
  { value: 'unknown' as const, label: 'غير معروف' },
];

export const ITEM_STATUS_META: Record<
  ItemStatus,
  { label: string; shortLabel: string; color: string; bgTint: string }
> = {
  measured: { label: 'محصور', shortLabel: 'محصور', color: '#2B6E52', bgTint: '#E9F2EE' },
  assumed: { label: 'محصور بافتراض', shortLabel: 'محصور بافتراض', color: '#A86512', bgTint: '#F8EFE3' },
  unpriced: { label: 'ينقصه معطيات', shortLabel: 'غير مسعّر', color: '#B43E3E', bgTint: '#F8EAEA' },
  not_started: { label: 'لم يُحسب بعد', shortLabel: 'لم يُحسب بعد', color: '#5C636B', bgTint: '#EFEFEC' },
  not_applicable: { label: 'لا ينطبق', shortLabel: 'لا ينطبق', color: '#788088', bgTint: '#F3F3F1' },
};

export const MEASUREMENT_TYPES: ReadonlyArray<{
  value: MeasurementType;
  label: string;
  allowedUnits: UnitCode[];
}> = [
  { value: 'length', label: 'طول', allowedUnits: ['m'] },
  { value: 'area', label: 'مساحة', allowedUnits: ['m2'] },
  { value: 'volume', label: 'حجم', allowedUnits: ['m3'] },
  { value: 'count', label: 'عدد', allowedUnits: ['nr', 'pt', 'set'] },
  { value: 'weight', label: 'وزن', allowedUnits: ['kg', 'ton'] },
  { value: 'lump_sum', label: 'مقطوعية', allowedUnits: ['ls'] },
  { value: 'time', label: 'مدة زمنية', allowedUnits: ['day', 'month'] },
];

export const UNIT_LABELS: Record<UnitCode, string> = {
  m: 'م.ط',
  m2: 'م²',
  m3: 'م³',
  nr: 'عدد',
  pt: 'نقطة',
  set: 'طقم',
  kg: 'كجم',
  ton: 'طن',
  ls: 'مقطوعية',
  day: 'يوم',
  month: 'شهر',
};

export const MEASUREMENT_TYPE_LABELS: Record<MeasurementType, string> = {
  length: 'طول',
  area: 'مساحة',
  volume: 'حجم',
  count: 'عدد',
  weight: 'وزن',
  lump_sum: 'مقطوعية',
  time: 'مدة زمنية',
};

export const UAE_EMIRATES: ReadonlyArray<string> = [
  'أبوظبي',
  'دبي',
  'الشارقة',
  'عجمان',
  'أم القيوين',
  'رأس الخيمة',
  'الفجيرة',
];

export const STANDARD_DOCUMENTS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'tender_conditions', label: 'شروط المناقصة' },
  { id: 'addenda_rfi', label: 'ملاحق المناقصة وردود الاستفسارات' },
  { id: 'arch_drawings', label: 'المخططات المعمارية' },
  { id: 'struct_drawings', label: 'المخططات الإنشائية' },
  { id: 'mep_drawings', label: 'مخططات الكهروميكانيك' },
  { id: 'boq_doc', label: 'جدول الكميات' },
  { id: 'specifications', label: 'المواصفات الفنية' },
  { id: 'soil_report', label: 'تقرير التربة' },
  { id: 'permits_approvals', label: 'الرخصة / الموافقات' },
  { id: 'site_photos', label: 'صور الموقع' },
];

export function buildDefaultDocuments(): ReceivedDocument[] {
  return STANDARD_DOCUMENTS.map((doc) => ({
    id: doc.id,
    label: doc.label,
    state: 'unavailable' as DocumentState,
    isCustom: false,
  }));
}

export function getSectionDefinition(
  scopeId: ScopeId,
  sectionId: string,
  projectType: ProjectType = 'villas'
): ScopeSectionDefinition | undefined {
  return getSectionDefinitionForProject(scopeId, projectType, sectionId);
}

export function buildDefaultSectionConfigsForScope(
  scopeId: ScopeId,
  projectType: ProjectType
): Record<string, ScopeSectionConfig> {
  const sections = getSectionsForProject(scopeId, projectType);
  return sections.reduce((acc, section) => {
    acc[section.id] = { sectionId: section.id, applicable: true };
    return acc;
  }, {} as Record<string, ScopeSectionConfig>);
}

export function buildDefaultScopes(
  activeScopeIds: ScopeId[],
  projectType: ProjectType
): Record<ScopeId, ScopeConfig> {
  const activeSet = new Set(activeScopeIds);
  return SCOPE_LIST.reduce((acc, s) => {
    acc[s.id] = {
      scopeId: s.id,
      active: activeSet.has(s.id),
      sectionConfigs: buildDefaultSectionConfigsForScope(s.id, projectType),
    };
    return acc;
  }, {} as Record<ScopeId, ScopeConfig>);
}

export function buildDefaultScopeDescriptions(): ScopeDescriptions {
  return {
    new_build: {
      areaSqm: '',
      landAreaSqm: '',
      buildingsCount: '',
      floorsCount: '',
      hasBasement: 'unanswered',
      roofDetails: '',
    },
    extension: {
      areaSqm: '',
      extensionKind: '',
      addedAreaSqm: '',
      existingLoadCapacity: '',
      tieInDetails: '',
      isOccupied: 'unanswered',
    },
    completion: {
      areaSqm: '',
      stopStage: '',
      sectionCompletionNotes: '',
      defects: '',
      exposedMaterialsAndRebar: '',
      licenseStatus: '',
    },
    maintenance: {
      areaSqm: '',
      buildingAge: '',
      issues: '',
      coveredSystems: '',
      isOccupied: 'unanswered',
    },
    fitout: {
      areaSqm: '',
      floorLevel: '',
      shellCondition: '',
      workingHours: '',
      landlordApprovals: '',
    },
  };
}

export function getAllowedUnitsForMeasurement(type: MeasurementType): UnitCode[] {
  const found = MEASUREMENT_TYPES.find((m) => m.value === type);
  return found ? found.allowedUnits : ['m'];
}

export function getUnitLabel(unit: UnitCode): string {
  return UNIT_LABELS[unit] ?? unit;
}

export function getMeasurementTypeLabel(type: MeasurementType): string {
  return MEASUREMENT_TYPE_LABELS[type] ?? type;
}
