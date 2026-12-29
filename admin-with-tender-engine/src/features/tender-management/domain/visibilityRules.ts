import {
  AnswerState,
  GeneralQuestionDefinition,
  GeneralQuestionFieldOption,
  ProjectType,
  ScopeId,
  TenderProject,
} from '../types/domain';
import { getSectionsForProject } from './trees';
import { deriveAggregateBasementDecision } from './buildings';

/**
 * SINGLE INDEPENDENT VISIBILITY RULES MODULE
 * ------------------------------------------
 * Decoupled from all UI screens. Defines visibility rules for:
 * - Every main section (all 51 sections across all 5 scopes)
 * - Every shared decision / question (Step E)
 * - Every project description field (Step D)
 *
 * Core invariant (approved):
 * - A section governed by a decision is hidden ONLY when the decision(s) resolve to "no".
 * - "unknown" and "unanswered" ALWAYS keep the section visible with its status badge.
 * - Changing scope, project type, or decision NEVER deletes saved data or items.
 */

export const ALL_SCOPES: ReadonlyArray<ScopeId> = [
  'new_build',
  'extension',
  'completion',
  'maintenance',
  'fitout',
];

export const ALL_PROJECT_TYPES: ReadonlyArray<ProjectType> = [
  'villas',
  'residential',
  'commercial',
  'industrial',
];

export const DEMOLITION_TYPE_OPTIONS: ReadonlyArray<GeneralQuestionFieldOption> = [
  { value: 'partial', label: 'جزئي' },
  { value: 'full', label: 'كامل' },
];

export const COMPLETION_STOP_STAGE_OPTIONS: ReadonlyArray<GeneralQuestionFieldOption> = [
  { value: 'excavation', label: 'الحفر' },
  { value: 'foundations', label: 'الأساسات' },
  { value: 'structure', label: 'الهيكل' },
  { value: 'masonry', label: 'المباني' },
  { value: 'finishes', label: 'التشطيبات' },
];

export const MAINTENANCE_SYSTEM_OPTIONS: ReadonlyArray<GeneralQuestionFieldOption> = [
  { value: 'structural', label: 'إنشائي' },
  { value: 'waterproofing', label: 'عزل' },
  { value: 'masonry_finishes', label: 'مباني وتشطيبات' },
  { value: 'doors_facades', label: 'أبواب وواجهات' },
  { value: 'electrical', label: 'كهرباء' },
  { value: 'plumbing', label: 'سباكة' },
  { value: 'hvac', label: 'تكييف' },
  { value: 'firefighting', label: 'مكافحة حريق' },
  { value: 'special_equipment', label: 'تجهيزات خاصة' },
  { value: 'external', label: 'أعمال خارجية' },
];

/**
 * Legacy note fields removed from the Tender Create/Edit wizard UI (Decision #10).
 * Existing stored values inside saved projects are NEVER deleted.
 */
export const REMOVED_NOTE_FIELDS_PRESERVED_IN_STORAGE = [
  'questionDetails.demolition.demolition_scope',
  'questionDetails.external_works.external_notes',
  'scopeDescriptions.extension.tieInDetails',
  'scopeDescriptions.completion.sectionCompletionNotes',
  'scopeDescriptions.completion.defects',
  'scopeDescriptions.completion.exposedMaterialsAndRebar',
  'scopeDescriptions.maintenance.issues',
  'scopeDescriptions.maintenance.coveredSystems', // replaced in UI by multi-select chips
] as const;

export interface SectionDecisionRule {
  /**
   * 'all_no_hides': section hides ONLY when ALL applicable decision IDs equal 'no'.
   * If any decision is 'yes' | 'unknown' | 'unanswered', section stays visible.
   */
  mode: 'all_no_hides';
  /** Candidate decision question IDs evaluated for this section (filtered by scope + projectType). */
  decisionIds: string[];
}

export interface SectionVisibilityRule {
  sectionId: string;
  scopeId: ScopeId;
  projectTypes: ProjectType[];
  /** Whether this section involves earthworks, foundations, or structural strengthening (triggers soil_report) */
  involvesGroundOrStrengthening?: boolean;
  /** Decision rule that controls visibility (hide ONLY on explicit 'no') */
  visibilityDecision?: SectionDecisionRule;
  /** Optional decision IDs shown as status metadata without hiding the whole section */
  statusDecisionIds?: string[];
  /** Allows manual re-enabling / item addition even when hidden by decisions */
  allowManualInclude?: boolean;
}

/**
 * Shared single-line decisions (القرارات).
 * Strictly «نعم» / «لا» / «غير معروف» with ZERO dependent fields and NO pre-selection.
 * - `وحدات منفصلة` (نعم/لا) is managed per-project when multiple buildings or identicalCount > 1.
 * - `قبو` + roof decisions (`دروة السطح`, `عزل وتبليط السطح`, `مظلة على السطح`) are per-building.
 * - `مصعد` / `مسبح` / `خزان أرضي` switch to per-unit when `وحدات منفصلة = نعم`.
 */
export const QUESTION_VISIBILITY_RULES: ReadonlyArray<GeneralQuestionDefinition> = [
  {
    id: 'isOccupied',
    label: 'المبنى مشغول',
    scopes: ['extension', 'maintenance', 'fitout'],
    projectTypes: [...ALL_PROJECT_TYPES],
    legacySource: 'extension.isOccupied',
    yesFields: [],
  },
  {
    id: 'demolition',
    label: 'هدم وإزالة',
    scopes: ['new_build', 'extension', 'completion', 'maintenance', 'fitout'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: ['ext_demolition_tiein', 'mnt_stripout', 'fit_stripout'],
    yesFields: [],
  },
  {
    id: 'has_earthworks',
    label: 'أعمال ترابية',
    scopes: ['extension', 'completion'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: ['ext_earthworks', 'cmp_earthworks'],
    yesFields: [],
  },
  {
    id: 'soil_report',
    label: 'تقرير التربة متوفر',
    scopes: ['new_build', 'extension', 'completion'],
    projectTypes: [...ALL_PROJECT_TYPES],
    yesFields: [],
  },
  {
    id: 'elevator',
    label: 'مصعد',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: [
      'special_equipment',
      'ext_special_equipment',
      'cmp_special_equipment',
      'mnt_special_equipment',
    ],
    yesFields: [],
  },
  {
    id: 'pool',
    label: 'مسبح',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: ['villas', 'residential', 'commercial'],
    controlsSections: [
      'special_equipment',
      'ext_special_equipment',
      'cmp_special_equipment',
      'mnt_special_equipment',
    ],
    yesFields: [],
  },
  {
    id: 'ground_tank',
    label: 'خزان أرضي',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: [
      'special_equipment',
      'ext_special_equipment',
      'cmp_special_equipment',
      'mnt_special_equipment',
    ],
    yesFields: [],
  },
  {
    id: 'boundary_wall',
    label: 'سور خارجي',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: ['external_works', 'mnt_external'],
    yesFields: [],
  },
  {
    id: 'external_works',
    label: 'أعمال خارجية',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: [...ALL_PROJECT_TYPES],
    controlsSections: ['external_works', 'mnt_external'],
    yesFields: [],
  },
  {
    id: 'utility_connections',
    label: 'توصيلات خدمات',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: [...ALL_PROJECT_TYPES],
    yesFields: [],
  },
  {
    id: 'loading_dock',
    label: 'رصيف تحميل',
    scopes: ['new_build', 'extension', 'completion', 'maintenance'],
    projectTypes: ['industrial'],
    yesFields: [],
  },
  {
    id: 'utility_capacity_upgrade',
    label: 'رفع سعة الخدمات القائمة',
    scopes: ['extension', 'maintenance', 'fitout'],
    projectTypes: [...ALL_PROJECT_TYPES],
    yesFields: [],
  },
];

const SPECIAL_EQUIPMENT_RULE: SectionDecisionRule = {
  mode: 'all_no_hides',
  decisionIds: ['pool', 'elevator', 'ground_tank'],
};

const EXTERNAL_WORKS_RULE: SectionDecisionRule = {
  mode: 'all_no_hides',
  decisionIds: ['boundary_wall', 'external_works'],
};

const DEMOLITION_RULE: SectionDecisionRule = {
  mode: 'all_no_hides',
  decisionIds: ['demolition'],
};

const EARTHWORKS_OPT_RULE: SectionDecisionRule = {
  mode: 'all_no_hides',
  decisionIds: ['has_earthworks'],
};

/**
 * Section visibility rules covering every section across all 20 independent tree files.
 */
export const SECTION_VISIBILITY_RULES: ReadonlyArray<SectionVisibilityRule> = [
  // new_build (villas has 11 sections with split waterproofing & masonry; others keep 10 with masonry_insulation)
  { sectionId: 'site_prep_demolition', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['demolition'] },
  { sectionId: 'earthworks', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, statusDecisionIds: ['soil_report'] },
  { sectionId: 'foundations_structure', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, statusDecisionIds: ['soil_report'] },
  { sectionId: 'waterproofing', scopeId: 'new_build', projectTypes: ['villas'] },
  { sectionId: 'masonry', scopeId: 'new_build', projectTypes: ['villas'] },
  { sectionId: 'masonry_insulation', scopeId: 'new_build', projectTypes: ['residential', 'commercial', 'industrial'] },
  { sectionId: 'finishes', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'doors_windows_facades', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'mep', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'special_equipment', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: SPECIAL_EQUIPMENT_RULE, allowManualInclude: true },
  { sectionId: 'external_works', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: EXTERNAL_WORKS_RULE, allowManualInclude: true },
  { sectionId: 'connections_handover', scopeId: 'new_build', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_connections'] },

  // extension (11)
  { sectionId: 'ext_site_protection', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['isOccupied'] },
  { sectionId: 'ext_inspection_strengthening', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, statusDecisionIds: ['soil_report'] },
  { sectionId: 'ext_demolition_tiein', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: DEMOLITION_RULE, allowManualInclude: true },
  { sectionId: 'ext_earthworks', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, visibilityDecision: EARTHWORKS_OPT_RULE, statusDecisionIds: ['soil_report'], allowManualInclude: true },
  { sectionId: 'ext_foundations_structure', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, statusDecisionIds: ['soil_report'] },
  { sectionId: 'ext_masonry_insulation', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'ext_finishes', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'ext_doors_windows_facades', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'ext_mep', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_capacity_upgrade'] },
  { sectionId: 'ext_special_equipment', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: SPECIAL_EQUIPMENT_RULE, allowManualInclude: true },
  { sectionId: 'ext_external_handover', scopeId: 'extension', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['boundary_wall', 'external_works', 'utility_connections'] },

  // completion (10)
  { sectionId: 'cmp_inspection_cleanup', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_repairs_treatment', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_earthworks', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, visibilityDecision: EARTHWORKS_OPT_RULE, statusDecisionIds: ['soil_report'], allowManualInclude: true },
  { sectionId: 'cmp_foundations_structure', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES], involvesGroundOrStrengthening: true, statusDecisionIds: ['soil_report'] },
  { sectionId: 'cmp_masonry_insulation', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_finishes', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_doors_windows_facades', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_mep', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'cmp_special_equipment', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: SPECIAL_EQUIPMENT_RULE, allowManualInclude: true },
  { sectionId: 'cmp_external_handover', scopeId: 'completion', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['boundary_wall', 'external_works', 'utility_connections'] },

  // maintenance (10)
  { sectionId: 'mnt_inspection_safety', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['isOccupied'] },
  { sectionId: 'mnt_stripout', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: DEMOLITION_RULE, allowManualInclude: true },
  { sectionId: 'mnt_structural_repairs', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'mnt_waterproofing', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'mnt_masonry_finishes', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'mnt_doors_windows_facades', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'mnt_mep', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_capacity_upgrade'] },
  { sectionId: 'mnt_special_equipment', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: SPECIAL_EQUIPMENT_RULE, allowManualInclude: true },
  { sectionId: 'mnt_external', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: EXTERNAL_WORKS_RULE, allowManualInclude: true },
  { sectionId: 'mnt_testing_handover', scopeId: 'maintenance', projectTypes: [...ALL_PROJECT_TYPES] },

  // fitout (10)
  { sectionId: 'fit_mobilization_approvals', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['isOccupied'] },
  { sectionId: 'fit_stripout', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: DEMOLITION_RULE, allowManualInclude: true },
  { sectionId: 'fit_partitions_ceilings', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'fit_finishes', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'fit_doors_glazing', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES] },
  { sectionId: 'fit_electrical_elv', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_capacity_upgrade'] },
  { sectionId: 'fit_plumbing', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_capacity_upgrade'] },
  { sectionId: 'fit_hvac_fire', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], statusDecisionIds: ['utility_capacity_upgrade'] },
  { sectionId: 'fit_joinery_special', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES], visibilityDecision: SPECIAL_EQUIPMENT_RULE, allowManualInclude: true },
  { sectionId: 'fit_testing_handover', scopeId: 'fitout', projectTypes: [...ALL_PROJECT_TYPES] },
];

export type ScopeDescriptionFieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'photos';

export interface ScopeDescriptionFieldRule {
  key: string;
  scopeId: ScopeId;
  label: string;
  type: ScopeDescriptionFieldType;
  projectTypes: ProjectType[];
  options?: ReadonlyArray<GeneralQuestionFieldOption>;
  fullWidth?: boolean;
}

/**
 * Step D visible fields per scope (NO textarea note boxes; NO duplicated decision rows).
 */
export const SCOPE_DESCRIPTION_FIELD_RULES: ReadonlyArray<ScopeDescriptionFieldRule> = [
  // new_build
  { key: 'landAreaSqm', scopeId: 'new_build', label: 'مساحة الأرض (م²)', type: 'number', projectTypes: [...ALL_PROJECT_TYPES] },

  // extension
  {
    key: 'extensionKind',
    scopeId: 'extension',
    label: 'نوع الإضافة',
    type: 'select',
    projectTypes: [...ALL_PROJECT_TYPES],
    options: [
      { value: 'horizontal', label: 'أفقية' },
      { value: 'vertical', label: 'رأسية' },
      { value: 'both', label: 'أفقية ورأسية' },
    ],
  },

  // completion
  {
    key: 'stopStage',
    scopeId: 'completion',
    label: 'مرحلة التوقف',
    type: 'select',
    projectTypes: [...ALL_PROJECT_TYPES],
    options: COMPLETION_STOP_STAGE_OPTIONS,
  },
  { key: 'licenseStatus', scopeId: 'completion', label: 'حالة الرخصة', type: 'text', projectTypes: [...ALL_PROJECT_TYPES] },

  // maintenance
  { key: 'buildingAge', scopeId: 'maintenance', label: 'عمر المبنى', type: 'text', projectTypes: [...ALL_PROJECT_TYPES] },
  {
    key: 'coveredSystems',
    scopeId: 'maintenance',
    label: 'الأنظمة المشمولة',
    type: 'multiselect',
    projectTypes: [...ALL_PROJECT_TYPES],
    options: MAINTENANCE_SYSTEM_OPTIONS,
    fullWidth: true,
  },

  // fitout
  { key: 'shellCondition', scopeId: 'fitout', label: 'حالة المكان', type: 'text', projectTypes: [...ALL_PROJECT_TYPES] },
  { key: 'workingHours', scopeId: 'fitout', label: 'ساعات العمل المسموحة', type: 'text', projectTypes: [...ALL_PROJECT_TYPES] },
];

const SECTION_RULE_MAP = new Map<string, SectionVisibilityRule>(
  SECTION_VISIBILITY_RULES.map((r) => [`${r.scopeId}:${r.sectionId}`, r])
);

const QUESTION_RULE_MAP = new Map<string, GeneralQuestionDefinition>(
  QUESTION_VISIBILITY_RULES.map((q) => [q.id, q])
);

export function getSectionVisibilityRule(
  scopeId: ScopeId,
  sectionId: string
): SectionVisibilityRule | undefined {
  return SECTION_RULE_MAP.get(`${scopeId}:${sectionId}`);
}

export function getQuestionRule(questionId: string): GeneralQuestionDefinition | undefined {
  return QUESTION_RULE_MAP.get(questionId);
}

/**
 * Checks whether a question applies to a given (scopeId, projectType).
 */
export function doesQuestionApplyToScopeAndType(
  question: GeneralQuestionDefinition,
  scopeId: ScopeId,
  projectType: ProjectType
): boolean {
  if (!question.scopes.includes(scopeId)) return false;
  if (question.projectTypes && !question.projectTypes.includes(projectType)) return false;
  return true;
}

/**
 * Returns whether soil_report applies given the active scopes (Decision #6:
 * shown whenever any active scope includes earthworks, foundations, or strengthening).
 */
export function computeSoilReportRequired(
  activeScopes: ReadonlyArray<ScopeId>,
  projectType: ProjectType
): boolean {
  if (activeScopes.length === 0) return false;
  const scopeSet = new Set(activeScopes);
  return SECTION_VISIBILITY_RULES.some(
    (r) =>
      r.involvesGroundOrStrengthening &&
      scopeSet.has(r.scopeId) &&
      r.projectTypes.includes(projectType)
  );
}

/**
 * Returns deduplicated shared questions applicable to the selected scopes AND projectType.
 * Each shared question is returned AT MOST ONCE.
 */
export function getApplicableQuestions(
  activeScopes: ReadonlyArray<ScopeId>,
  projectType: ProjectType = 'villas'
): GeneralQuestionDefinition[] {
  if (activeScopes.length === 0) return [];
  const scopeSet = new Set<ScopeId>(activeScopes);
  const soilNeeded = computeSoilReportRequired(activeScopes, projectType);

  return QUESTION_VISIBILITY_RULES.filter((q) => {
    if (q.id === 'soil_report') {
      return soilNeeded;
    }
    if (q.projectTypes && !q.projectTypes.includes(projectType)) {
      return false;
    }
    return q.scopes.some((s) => scopeSet.has(s));
  });
}

/**
 * Returns visible Step D description fields for a given scope and projectType.
 */
export function getApplicableFieldsForScope(
  scopeId: ScopeId,
  projectType: ProjectType
): ScopeDescriptionFieldRule[] {
  return SCOPE_DESCRIPTION_FIELD_RULES.filter(
    (f) => f.scopeId === scopeId && f.projectTypes.includes(projectType)
  );
}

/**
 * Reads the effective AnswerState for a decision, falling back seamlessly to
 * legacy fields for backward compatibility with older saved projects.
 * Unanswered remains 'unanswered' — never pre-selected.
 */
export function getEffectiveDecisionAnswer(
  project: Pick<TenderProject, 'questionAnswers' | 'scopeDescriptions' | 'buildings' | 'separateUnits' | 'unitDecisions'>,
  questionId: string
): AnswerState {
  if (questionId === 'basement') {
    const fromBuildings = deriveAggregateBasementDecision(project.buildings);
    if (fromBuildings && fromBuildings !== 'unanswered') return fromBuildings;
    const directB = project.questionAnswers?.basement;
    if (directB && directB !== 'unanswered') return directB;
    const legacy = project.scopeDescriptions?.new_build?.hasBasement;
    if (legacy && legacy !== 'unanswered') return legacy;
    return fromBuildings ?? directB ?? 'unanswered';
  }

  // When separateUnits === 'yes', aggregate elevator / pool / ground_tank across units
  if (
    project.separateUnits === 'yes' &&
    project.unitDecisions &&
    (questionId === 'elevator' || questionId === 'pool' || questionId === 'ground_tank')
  ) {
    const vals = Object.values(project.unitDecisions).map((u) => u[questionId] ?? 'unanswered');
    if (vals.length > 0) {
      if (vals.some((v) => v === 'yes')) return 'yes';
      if (vals.some((v) => v === 'unknown')) return 'unknown';
      if (vals.some((v) => v === 'unanswered')) return 'unanswered';
      return 'no';
    }
  }

  const direct = project.questionAnswers?.[questionId];
  if (direct && direct !== 'unanswered') return direct;

  if (questionId === 'isOccupied') {
    const ext = project.scopeDescriptions?.extension?.isOccupied;
    if (ext && ext !== 'unanswered') return ext;
    const mnt = project.scopeDescriptions?.maintenance?.isOccupied;
    if (mnt && mnt !== 'unanswered') return mnt;
  }

  return direct ?? 'unanswered';
}

/**
 * Resolves which candidate decision IDs actually apply to a section for (scopeId, projectType).
 */
export function getApplicableSectionDecisionIds(
  scopeId: ScopeId,
  sectionId: string,
  projectType: ProjectType,
  mode: 'visibility' | 'status' = 'visibility'
): string[] {
  const rule = getSectionVisibilityRule(scopeId, sectionId);
  if (!rule) return [];
  const rawIds =
    mode === 'visibility'
      ? rule.visibilityDecision?.decisionIds ?? []
      : rule.statusDecisionIds ?? [];

  return rawIds.filter((qId) => {
    const q = getQuestionRule(qId);
    if (!q) return false;
    return doesQuestionApplyToScopeAndType(q, scopeId, projectType);
  });
}

export interface ResolvedSectionVisibility {
  visible: boolean;
  hasSavedItems: boolean;
  manualApplicable: boolean;
  excludedByType: boolean;
  excludedByDecision: boolean;
  applicableDecisionIds: string[];
  unknownDecisionIds: string[];
  unansweredDecisionIds: string[];
  /** Human-readable Arabic status chip shown when section stays visible due to unknown/unanswered */
  decisionStatusLabel: string | null;
  decisionStatusTone: 'none' | 'unknown' | 'unanswered' | 'excluded';
}

export function resolveSectionVisibility(
  project: TenderProject,
  scopeId: ScopeId,
  sectionId: string
): ResolvedSectionVisibility {
  const rule = getSectionVisibilityRule(scopeId, sectionId);
  const hasSavedItems = project.items.some(
    (i) => i.scopeId === scopeId && i.sectionId === sectionId
  );
  const secCfg = project.scopes[scopeId]?.sectionConfigs[sectionId];
  const manualApplicable = secCfg ? secCfg.applicable : true;
  const excludedByType = rule ? !rule.projectTypes.includes(project.projectType) : false;

  const visDecisionIds = getApplicableSectionDecisionIds(
    scopeId,
    sectionId,
    project.projectType,
    'visibility'
  );
  const statusDecisionIds = getApplicableSectionDecisionIds(
    scopeId,
    sectionId,
    project.projectType,
    'status'
  );

  let excludedByDecision = false;
  if (rule?.visibilityDecision?.mode === 'all_no_hides' && visDecisionIds.length > 0) {
    excludedByDecision = visDecisionIds.every(
      (id) => getEffectiveDecisionAnswer(project, id) === 'no'
    );
  }

  // Evaluate statuses for visible/relevant decision IDs (both governing and informational)
  const relevantStatusIds = Array.from(new Set([...visDecisionIds, ...statusDecisionIds]));
  const unknownDecisionIds: string[] = [];
  const unansweredDecisionIds: string[] = [];

  for (const qId of relevantStatusIds) {
    const ans = getEffectiveDecisionAnswer(project, qId);
    if (ans === 'unknown') unknownDecisionIds.push(qId);
    else if (ans === 'unanswered') unansweredDecisionIds.push(qId);
  }

  // Saved items NEVER disappear even if rules or decisions exclude the section
  const visible =
    hasSavedItems || (!excludedByType && manualApplicable && !excludedByDecision);

  let decisionStatusLabel: string | null = null;
  let decisionStatusTone: ResolvedSectionVisibility['decisionStatusTone'] = 'none';

  if (!visible) {
    decisionStatusLabel = excludedByDecision
      ? 'مستبعد بقرار'
      : excludedByType
      ? 'غير منطبق'
      : 'مستبعد يدوياً';
    decisionStatusTone = 'excluded';
  } else if (unknownDecisionIds.length > 0) {
    const primary = visDecisionIds.filter((id) => unknownDecisionIds.includes(id));
    if (primary.length > 0) {
      decisionStatusLabel = 'قرار غير معروف';
      decisionStatusTone = 'unknown';
    }
  } else if (unansweredDecisionIds.length > 0) {
    const primary = visDecisionIds.filter((id) => unansweredDecisionIds.includes(id));
    if (primary.length > 0) {
      decisionStatusLabel = 'قرار غير مجاب';
      decisionStatusTone = 'unanswered';
    }
  }

  return {
    visible,
    hasSavedItems,
    manualApplicable,
    excludedByType,
    excludedByDecision,
    applicableDecisionIds: visDecisionIds,
    unknownDecisionIds,
    unansweredDecisionIds,
    decisionStatusLabel,
    decisionStatusTone,
  };
}

export function getVisibleSectionsByRules(
  project: TenderProject,
  scopeId: ScopeId
) {
  const all = getSectionsForProject(scopeId, project.projectType);
  const visible: (typeof all)[number][] = [];
  const hidden: (typeof all)[number][] = [];
  const metaById: Record<string, ResolvedSectionVisibility> = {};

  for (const section of all) {
    const resolved = resolveSectionVisibility(project, scopeId, section.id);
    metaById[section.id] = resolved;
    if (resolved.visible) {
      visible.push(section);
    } else {
      hidden.push(section);
    }
  }

  return { visible, hidden, metaById };
}

/**
 * Helper to serialize/deserialize maintenance coveredSystems multi-select
 * while staying compatible with free-text legacy entries.
 */
export function parseCoveredSystemsSelection(raw: string): string[] {
  if (!raw.trim()) return [];
  const knownByValue = new Set(MAINTENANCE_SYSTEM_OPTIONS.map((o) => o.value));
  const labelToValue = new Map(MAINTENANCE_SYSTEM_OPTIONS.map((o) => [o.label, o.value]));

  return Array.from(
    new Set(
      raw
        .split(/[،,;|\n]+/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((token) => {
          if (knownByValue.has(token)) return token;
          if (labelToValue.has(token)) return labelToValue.get(token)!;
          // Loose match for common Arabic legacy labels
          for (const opt of MAINTENANCE_SYSTEM_OPTIONS) {
            if (token.includes(opt.label) || opt.label.includes(token)) {
              return opt.value;
            }
          }
          return '';
        })
        .filter(Boolean)
    )
  );
}

export function serializeCoveredSystemsSelection(values: ReadonlyArray<string>): string {
  const labelMap = new Map(MAINTENANCE_SYSTEM_OPTIONS.map((o) => [o.value, o.label]));
  return Array.from(new Set(values))
    .map((v) => labelMap.get(v) ?? v)
    .filter(Boolean)
    .join('، ');
}
