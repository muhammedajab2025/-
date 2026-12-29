export const APP_ID = 'boq-tender-ar';
export const SCHEMA_VERSION = 2;
export const CURRENCY_CODE = 'AED';
export const CURRENCY_LABEL = 'د.إ';
export const DEFAULT_VAT_RATE = 5;

export const UNPRICED_NOTE = 'غير مشمول بالسعر – لعدم توفر المعطيات.';

export type MissingDataReason =
  | 'soil_report'
  | 'struct_drawings'
  | 'arch_drawings'
  | 'mep_drawings'
  | 'specifications'
  | 'other';

export const MISSING_DATA_REASON_OPTIONS: ReadonlyArray<{
  value: MissingDataReason;
  label: string;
}> = [
  { value: 'soil_report', label: 'تقرير التربة' },
  { value: 'struct_drawings', label: 'المخططات الإنشائية' },
  { value: 'arch_drawings', label: 'المخططات المعمارية' },
  { value: 'mep_drawings', label: 'مخططات الكهروميكانيك' },
  { value: 'specifications', label: 'المواصفات' },
  { value: 'other', label: 'أخرى' },
];

export type ProjectType = 'villas' | 'residential' | 'commercial' | 'industrial';

export type ScopeId =
  | 'new_build'
  | 'extension'
  | 'completion'
  | 'maintenance'
  | 'fitout';

export type ContractType = 'lump_sum' | 'remeasurement' | '';

export type ExtensionKind = 'horizontal' | 'vertical' | 'both' | '';

export type AnswerState = 'unanswered' | 'yes' | 'no' | 'unknown';

export type DocumentState = 'available' | 'unavailable';

export type ItemStatus =
  | 'not_started'
  | 'measured'
  | 'assumed'
  | 'unpriced'
  | 'not_applicable';

export type MeasurementType =
  | 'length'
  | 'area'
  | 'volume'
  | 'count'
  | 'weight'
  | 'lump_sum'
  | 'time';

export type UnitCode =
  | 'm'
  | 'm2'
  | 'm3'
  | 'nr'
  | 'pt'
  | 'set'
  | 'kg'
  | 'ton'
  | 'ls'
  | 'day'
  | 'month';

export interface CompanyProfile {
  companyName: string;
  companyCode: string;
  logoDataUrl: string | null;
  phone: string;
  email: string;
  address: string;
  trn: string;
  updatedAt: string;
}

export interface LocationFields {
  emirate: string;
  area: string;
  basinOrSector: string;
  plotNumber: string;
}

export interface ScopeSectionDefinition {
  id: string;
  scopeId: ScopeId;
  order: number;
  title: string;
  description: string;
  defaultProjectTypes?: ProjectType[];
  plannedPhase: 'B' | 'C' | 'D';
}

export interface ScopeSectionConfig {
  sectionId: string;
  applicable: boolean;
  /** Per-subsection applicability toggle (defaults to true when omitted). */
  subsectionApplicable?: Record<string, boolean>;
  /** Per-catalog-item applicability toggle (defaults to true when omitted). */
  itemApplicable?: Record<string, boolean>;
}

export interface NewBuildDescription {
  areaSqm: string;
  landAreaSqm: string;
  buildingsCount: string;
  floorsCount: string;
  hasBasement: AnswerState;
  roofDetails: string;
}

export type FloorType =
  | 'basement'
  | 'ground'
  | 'mezzanine'
  | 'upper_parking'
  | 'first'
  | 'typical'
  | 'penthouse';

export type FloorScopeStatus = 'existing' | 'new' | 'work_on_existing' | '';

export type StructureType = 'concrete' | 'steel' | 'mixed' | 'unknown' | '';

export type RoofType = 'concrete' | 'metal_panels' | 'mixed' | 'unknown' | '';

export interface BuildingFloor {
  id: string;
  order: number;
  floorType: FloorType;
  name: string;
  /** Used when floorType === 'typical' (defaults to 1) */
  repeatCount: number;
  areaSqm: string;
  /** Used when multiple scopes are active */
  scopeStatus: FloorScopeStatus;
  isCustomName?: boolean;
}

export interface BuildingRoofDecisions {
  parapet: AnswerState;
  roofWaterproofingTiling: AnswerState;
  roofCanopy: AnswerState;
}

export interface ProjectBuilding {
  id: string;
  name: string;
  /** Number of identical copies of this building (defaults to 1) */
  identicalCount: number;
  /** Industrial / warehouse fields per building */
  clearHeightM: string;
  structureType: StructureType;
  roofType: RoofType;
  basement: AnswerState;
  basementFloorsCount: number;
  aboveGroundFloorsCount: number;
  floors: BuildingFloor[];
  roof: BuildingRoofDecisions;
}

export type UnitDecisionKey = 'elevator' | 'pool' | 'ground_tank';

export interface UnitDecisions {
  elevator: AnswerState;
  pool: AnswerState;
  ground_tank: AnswerState;
}

export interface ExtensionDescription {
  areaSqm: string;
  extensionKind: ExtensionKind;
  addedAreaSqm: string;
  existingLoadCapacity: string;
  tieInDetails: string;
  isOccupied: AnswerState;
}

export interface CompletionDescription {
  areaSqm: string;
  stopStage: string;
  sectionCompletionNotes: string;
  defects: string;
  exposedMaterialsAndRebar: string;
  licenseStatus: string;
}

export interface MaintenanceDescription {
  areaSqm: string;
  buildingAge: string;
  issues: string;
  coveredSystems: string;
  isOccupied: AnswerState;
}

export interface FitoutDescription {
  areaSqm: string;
  floorLevel: string;
  shellCondition: string;
  workingHours: string;
  landlordApprovals: string;
}

export interface ScopeDescriptions {
  new_build: NewBuildDescription;
  extension: ExtensionDescription;
  completion: CompletionDescription;
  maintenance: MaintenanceDescription;
  fitout: FitoutDescription;
}

export interface ConditionPhoto {
  id: string;
  projectId: string;
  scopeId: 'completion';
  fileName: string;
  caption: string;
  dataUrl: string;
  createdAt: string;
}

export interface ReceivedDocument {
  id: string;
  label: string;
  state: DocumentState;
  isCustom: boolean;
  notes?: string;
}

export interface GeneralQuestionFieldOption {
  value: string;
  label: string;
}

export interface GeneralQuestionField {
  key: string;
  label: string;
  placeholder?: string;
  type: 'text' | 'number' | 'select' | 'multiselect' | 'textarea';
  options?: ReadonlyArray<GeneralQuestionFieldOption>;
}

export interface GeneralQuestionDefinition {
  id: string;
  label: string;
  description?: string;
  scopes: ScopeId[];
  projectTypes?: ProjectType[];
  yesFields: GeneralQuestionField[];
  /** Sections governed by this decision (hidden only when 'no') */
  controlsSections?: string[];
  /** Legacy location hint for non-destructive backward compatibility reads */
  legacySource?:
    | 'new_build.hasBasement'
    | 'extension.isOccupied'
    | 'maintenance.isOccupied';
}

export interface RateBreakdown {
  materials: number;
  labor: number;
  equipment: number;
  wastePercent: number;
  overheadPercent: number;
  profitPercent: number;
}

export type PriceResourceKind =
  | 'transport'
  | 'crane'
  | 'leveling'
  | 'base'
  | 'labor'
  | 'custom';

export interface MarketPriceResource {
  id: string;
  name: string;
  unit: string;
  kind: PriceResourceKind;
  /** null means no price set yet — NEVER treated as 0 */
  price: number | null;
  supplier: string;
  /** Auto-set ISO timestamp when price is added or updated */
  updatedAt: string | null;
  /** For transport resources: when true, crane hours on matching rows are excluded */
  includesCrane?: boolean;
  /** For crane resource: minimum billable hours per visit */
  minHours?: number | null;
  /** Marks starter default catalog rows */
  isDefault?: boolean;
}

export interface ProjectMarkups {
  indirectPercent: number;
  riskPercent: number;
  profitPercent: number;
}

export interface ProjectPriceFreeze {
  frozen: boolean;
  frozenAt: string | null;
  snapshotCatalog: MarketPriceResource[];
}

export interface FacilityLogRow {
  id: string;
  equipment: string;
  usage: string;
  count: string;
  transportTypeId: string;
  trips: string;
  craneHours: string;
}

export interface BoqItem {
  id: string;
  scopeId: ScopeId;
  sectionId: string;
  /** Building id when scoped to a building; undefined or 'general_site' means الموقع العام */
  buildingId?: string;
  code: string;
  location: string;
  description: string;
  measurementType: MeasurementType;
  unit: UnitCode;
  status: ItemStatus;
  quantity: number | null;
  formulaText: string;
  unitRate: number | null;
  rateBreakdown: RateBreakdown | null;
  notes: string;
  assumptionNote: string;
  manualOverride: boolean;
  /** Internal marker for manually added BOQ items (NEVER printed/exported) */
  isManual?: boolean;
  /** Optional independent catalog item definition linkage (for non-calculated & calculated rows) */
  catalogItemId?: string;
  /** Optional grouping key for future consultant-BOQ merge/split without altering item details */
  groupKey?: string;
  /** Optional independent calculator linkage */
  calculatorId?: string;
  calculatorInputs?: Record<string, string>;
  /** Direct cost per unit before project-level markups (never shown in BOQ/PDF) */
  directCost?: number | null;
  /** Saved strictly for rate analysis — NEVER appears in BOQ/PDF */
  rateAnalysis?: Record<string, unknown>;
  /** Multi-select reasons when status === 'unpriced' (ينقصه معطيات) */
  missingDataReasons?: MissingDataReason[];
  missingDataOtherText?: string;
  /** Tracks auto-generated note so clearing unpriced clears only the auto part */
  autoNoteText?: string;
  /** True once user directly edited the note in BOQ table (never overwrite) */
  noteEditedByUser?: boolean;
  linkedQuestionId?: string;
  subsectionId?: string;
  updatedAt: string;
}

export interface ScopeConfig {
  scopeId: ScopeId;
  active: boolean;
  sectionConfigs: Record<string, ScopeSectionConfig>;
}

export interface TenderProject {
  id: string;
  schemaVersion: number;
  /** True only for built-in preview projects; never consumes real sequence counters */
  isPreview?: boolean;
  // Step A: Tender Data
  name: string;
  reference: string;
  referenceYear: number;
  referenceSeq: number;
  referenceCompanyCode: string;
  client: string;
  consultant: string;
  submissionDate: string;
  inquiryDeadline: string;
  siteVisitDate: string;
  offerValidityDays: string;
  duration: string;
  contractType: ContractType;
  measurementMethod: string;
  // Step B: Location (4 fields)
  locationFields: LocationFields;
  // Step C: Multi-scope
  scopes: Record<ScopeId, ScopeConfig>;
  // Step D: Project type & per-scope descriptions
  projectType: ProjectType;
  generalAreaSqm: string;
  scopeDescriptions: ScopeDescriptions;
  /** Per-building specs, floors, basement decision, and roof decisions */
  buildings?: ProjectBuilding[];
  /** Decision: وحدات منفصلة (yes / no) when multiple buildings or identicalCount > 1 */
  separateUnits?: AnswerState;
  /** Per-unit answers for elevator/pool/ground_tank when separateUnits === 'yes' */
  unitDecisions?: Record<string, UnitDecisions>;
  // Step E: Shared general questions (never deleted on answer change)
  questionAnswers: Record<string, AnswerState>;
  questionDetails: Record<string, Record<string, string>>;
  // Step F: Received documents
  documents: ReceivedDocument[];
  // Shared facilities log (written by 01.01.01, readable by future items)
  facilitiesLog?: FacilityLogRow[];
  facilitiesLogApplicable?: boolean;
  // Project-level markups & price freeze
  markups?: ProjectMarkups;
  priceFreeze?: ProjectPriceFreeze;
  // Pricing & BOQ
  currency: typeof CURRENCY_CODE;
  vatEnabled: boolean;
  vatRate: number;
  items: BoqItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ProgressBreakdown {
  measured: number;
  assumed: number;
  unpriced: number;
  notStarted: number;
  notApplicable: number;
  activeTotal: number;
  completedCount: number;
  percentComplete: number;
}

export interface ScopeTotals {
  scopeId: ScopeId;
  subtotal: number;
  pricedItemsCount: number;
  unpricedItemsCount: number;
  notApplicableCount: number;
}

export interface ProjectTotals {
  byScope: ScopeTotals[];
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
  pricedItemsCount: number;
  unpricedItemsCount: number;
  notApplicableCount: number;
}

export interface SequenceCounters {
  [year: string]: number;
}

export interface BackupMeta {
  lastBackupAt: string | null;
  lastDataChangeAt: string | null;
  snoozedUntil: string | null;
}

export interface ExportEnvelopeV2 {
  appId: string;
  schemaVersion: number;
  exportedAt: string;
  companyProfile: CompanyProfile | null;
  sequenceCounters: SequenceCounters;
  marketPriceCatalog?: MarketPriceResource[];
  projects: TenderProject[];
  photos: ConditionPhoto[];
}

export interface ImportValidationResult {
  valid: boolean;
  format: 'v2' | 'v1_migrated' | 'legacy_candidate' | 'unknown';
  schemaVersion: number | null;
  projectCount: number;
  itemCount: number;
  photoCount: number;
  priceResourceCount: number;
  hasCompanyProfile: boolean;
  hasLogo: boolean;
  errors: string[];
  warnings: string[];
  companyProfile: CompanyProfile | null;
  sequenceCounters: SequenceCounters;
  marketPriceCatalog: MarketPriceResource[] | null;
  projects: TenderProject[];
  photos: ConditionPhoto[];
}

export interface StorageSnapshot {
  companyProfile: CompanyProfile | null;
  sequenceCounters: SequenceCounters;
  backupMeta: BackupMeta;
  marketPriceCatalog: MarketPriceResource[];
  projects: TenderProject[];
  photos: ConditionPhoto[];
}

export interface StorageMeta {
  schemaVersion: number;
  storageType: 'indexeddb' | 'remote';
  projectCount: number;
}

export interface DuplicateItemWarning {
  existingItem: BoqItem;
  reason: string;
}

export interface SubmissionAlert {
  level: 'none' | 'warning' | 'urgent' | 'overdue';
  daysRemaining: number | null;
  label: string;
}

export interface ProjectRepository {
  loadAll(): Promise<StorageSnapshot>;
  listProjects(): Promise<TenderProject[]>;
  getProject(id: string): Promise<TenderProject | null>;
  saveProject(project: TenderProject): Promise<void>;
  deleteProject(id: string): Promise<void>;
  deleteProjectsBatch(ids: string[]): Promise<void>;
  hasPreviewSeedFlag(): Promise<boolean>;
  setPreviewSeedFlag(seeded: boolean): Promise<void>;
  getCompanyProfile(): Promise<CompanyProfile | null>;
  saveCompanyProfile(profile: CompanyProfile): Promise<void>;
  getSequenceCounters(): Promise<SequenceCounters>;
  reserveNextReference(companyCode: string, year?: number): Promise<{
    reference: string;
    year: number;
    seq: number;
    companyCode: string;
    counters: SequenceCounters;
  }>;
  listPhotosForProject(projectId: string): Promise<ConditionPhoto[]>;
  listAllPhotos(): Promise<ConditionPhoto[]>;
  savePhoto(photo: ConditionPhoto): Promise<void>;
  deletePhoto(photoId: string): Promise<void>;
  getBackupMeta(): Promise<BackupMeta>;
  recordBackupExport(exportedAt: string): Promise<BackupMeta>;
  snoozeBackupReminder(untilIso: string): Promise<BackupMeta>;
  getMarketPriceCatalog(): Promise<MarketPriceResource[]>;
  saveMarketPriceCatalog(catalog: MarketPriceResource[]): Promise<void>;
  restoreFullBackup(payload: {
    companyProfile: CompanyProfile | null;
    sequenceCounters: SequenceCounters;
    marketPriceCatalog?: MarketPriceResource[] | null;
    projects: TenderProject[];
    photos: ConditionPhoto[];
    mode: 'merge' | 'replace';
  }): Promise<StorageSnapshot>;
  clearAllData(): Promise<void>;
  getMeta(): Promise<StorageMeta>;
}
