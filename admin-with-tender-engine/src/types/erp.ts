import type { CountryCode } from '../data/countries';

export type PillarKey = 'dashboard' | 'company' | 'tenders' | 'projects';
export type CompanySubTab =
  | 'hr'
  | 'fleet'
  | 'finance'
  | 'procurement'
  | 'rate_library'
  | 'contracts'
  | 'parties'
  | 'subcontractors'
  | 'identity';
export type ProjectSubTab = 'active' | 'schedule' | 'claims' | 'hse';
export type ProjectType = 'full_contract' | 'small_maintenance';

export type WorkNature = 'new_build' | 'completion' | 'fit_out' | 'general_maintenance';

export type TenderStage = 'announced' | 'pricing' | 'submitted' | 'awarded';
export type ProjectStatus = 'active' | 'delayed' | 'completed';
export type ClaimStatus = 'pending' | 'approved' | 'collected';
export type EmployeeDepartment = 'engineering' | 'field' | 'admin' | 'safety';
export type AttendanceStatus = 'present' | 'leave' | 'site_visit';
export type EquipmentStatus = 'operational' | 'maintenance' | 'idle';
export type ContractType = 'client' | 'subcontractor' | 'supplier';
export type ContractStatus = 'active' | 'renewal' | 'closed';
export type TransactionKind = 'inflow' | 'outflow';
export type HseStatus = 'pass' | 'observation' | 'hazard';

export type StampShape = 'circle' | 'rectangle';
export type LetterheadAccent = 'pine' | 'terracotta' | 'ink';
export type SignatureStyle = 'drawn' | 'typed';
export type UserRole =
  | 'general_manager'
  | 'finance_manager'
  | 'tenders_director'
  | 'project_manager'
  | 'hse_officer'
  | 'temp_specialist'
  | 'subcontractor'
  | 'client'
  | 'consultant'
  | 'supplier';
export type LetterType =
  | 'general'
  | 'claim_certificate'
  | 'tender_submission'
  | 'hse_compliance';

export interface CompanyIdentity {
  id: string;
  ownerId: string;
  companyName: string;
  companyNameEn: string;
  commercialReg: string;
  taxNumber: string;
  phone: string;
  email: string;
  website?: string;
  address: string;
  watermarkText: string;
  watermarkEnabled: boolean;
  stampShape: StampShape;
  letterheadAccent: LetterheadAccent;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AuthorizedUser {
  id: string;
  ownerId: string;
  username?: string;
  name: string;
  jobTitle: string;
  role: UserRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  signatureStyle: SignatureStyle;
  signatureData: string;
  active: boolean;
  customAllowedPillars?: PillarKey[];
  customAllowedCompanyTabs?: CompanySubTab[];
  customAllowedProjectTabs?: ProjectSubTab[];
  expiresAt?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RolePermissions {
  allowedPillars: PillarKey[];
  allowedCompanyTabs: CompanySubTab[];
  allowedProjectTabs: ProjectSubTab[];
  canManageCompanyIdentity: boolean;
  canManageUsers: boolean;
  canManageHrFleet: boolean;
  canManageFinance: boolean;
  canManageContracts: boolean;
  canManageTenders: boolean;
  canManageProjects: boolean;
  canApproveClaims: boolean;
  canManageHse: boolean;
  canManageSubcontractors: boolean;
  allowedLetterTypes: LetterType[];
  scopeSummary: string;
}

export const PILLAR_LABELS: Record<PillarKey, string> = {
  dashboard: 'لوحة تحكم المالك',
  company: 'إدارة الشركة',
  tenders: 'العطاءات والمناقصات',
  projects: 'إدارة المشاريع والتنفيذ',
};

export const COMPANY_TAB_LABELS: Record<CompanySubTab, string> = {
  hr: 'الموارد البشرية',
  fleet: 'الأسطول والمعدات',
  finance: 'المالية والتدفقات',
  procurement: 'المشتريات والمخازن',
  rate_library: 'مكتبة تحليل الأسعار',
  contracts: 'العقود والأرشيف',
  parties: 'العملاء والاستشاريون',
  subcontractors: 'مقاولو الباطن',
  identity: 'الصلاحيات والهوية',
};

export const WORK_NATURE_LABELS: Record<WorkNature, string> = {
  new_build: 'إنشاء جديد',
  completion: 'استكمال مشروع متوقف',
  fit_out: 'أعمال فت أوت وتشطيب داخلي',
  general_maintenance: 'صيانة عامة وترميم',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  general_manager: 'صاحب العمل / المالك (تحكم كامل)',
  finance_manager: 'المدير المالي / المحاسب',
  tenders_director: 'مهندس التسعير / مدير المناقصات',
  project_manager: 'مهندس / مدير المشاريع والتنفيذ',
  hse_officer: 'مشرف الجودة والسلامة (HSE)',
  temp_specialist: 'موظف مؤقت / متخصص محدد الصلاحية',
  subcontractor: 'مقاول باطن معتمد',
  client: 'عميل / مالك مشروع',
  consultant: 'استشاري هندسي مشرف',
  supplier: 'مورّد مواد ومعدات',
};

export type InternalStaffRole = Exclude<
  UserRole,
  'subcontractor' | 'client' | 'consultant' | 'supplier'
>;

export type ExternalPortalRole = 'subcontractor' | 'client' | 'consultant' | 'supplier';

export const EMPLOYEE_ROLE_OPTIONS: InternalStaffRole[] = [
  'general_manager',
  'finance_manager',
  'tenders_director',
  'project_manager',
  'hse_officer',
  'temp_specialist',
];

export const EXTERNAL_ROLE_OPTIONS: ExternalPortalRole[] = [
  'client',
  'consultant',
  'supplier',
  'subcontractor',
];

export const LETTER_TYPE_LABELS: Record<LetterType, string> = {
  general: 'خطاب رسمي عام',
  claim_certificate: 'شهادة اعتماد مستخلص مالي',
  tender_submission: 'خطاب تقديم عطاء وضمان بنكي',
  hse_compliance: 'شهادة مطابقة وسلامة ميدانية (HSE)',
};

export const ROLE_PERMISSIONS: Record<UserRole, RolePermissions> = {
  general_manager: {
    allowedPillars: ['dashboard', 'company', 'tenders', 'projects'],
    allowedCompanyTabs: [
      'hr',
      'fleet',
      'finance',
      'procurement',
      'rate_library',
      'contracts',
      'parties',
      'subcontractors',
      'identity',
    ],
    allowedProjectTabs: ['active', 'schedule', 'claims', 'hse'],
    canManageCompanyIdentity: true,
    canManageUsers: true,
    canManageHrFleet: true,
    canManageFinance: true,
    canManageContracts: true,
    canManageTenders: true,
    canManageProjects: true,
    canApproveClaims: true,
    canManageHse: true,
    canManageSubcontractors: true,
    allowedLetterTypes: ['general', 'claim_certificate', 'tender_submission', 'hse_compliance'],
    scopeSummary: 'صلاحية حصرية على لوحة تحكم المالك، ومراقبة كل المعاملات، والاعتماد النهائي.',
  },
  finance_manager: {
    allowedPillars: ['company', 'projects'],
    allowedCompanyTabs: ['finance', 'procurement', 'contracts', 'parties', 'identity'],
    allowedProjectTabs: ['claims'],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: true,
    canManageContracts: true,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: true,
    canManageHse: false,
    canManageSubcontractors: true,
    allowedLetterTypes: ['general', 'claim_certificate'],
    scopeSummary: 'شاشة المالية والمشتريات والعقود والمستخلصات فقط — معزول عن لوحة المالك والمشاريع الهندسية.',
  },
  tenders_director: {
    allowedPillars: ['tenders', 'company'],
    allowedCompanyTabs: ['rate_library', 'procurement', 'contracts', 'parties', 'subcontractors', 'identity'],
    allowedProjectTabs: [],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: true,
    canManageTenders: true,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: true,
    allowedLetterTypes: ['general', 'tender_submission'],
    scopeSummary: 'شاشة العطاءات وحصر الكميات BOQ ومقاولي الباطن والعقود فقط.',
  },
  project_manager: {
    allowedPillars: ['projects', 'company'],
    allowedCompanyTabs: ['hr', 'fleet', 'procurement', 'subcontractors', 'identity'],
    allowedProjectTabs: ['active', 'schedule', 'claims', 'hse'],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: true,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: true,
    canApproveClaims: false,
    canManageHse: true,
    canManageSubcontractors: true,
    allowedLetterTypes: ['general', 'claim_certificate', 'hse_compliance'],
    scopeSummary: 'شاشة المشاريع والتقارير اليومية والعمالة والمعدات وطلبات الشراء للموقع.',
  },
  hse_officer: {
    allowedPillars: ['projects', 'company'],
    allowedCompanyTabs: ['identity'],
    allowedProjectTabs: ['active', 'hse'],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: true,
    canManageSubcontractors: true,
    allowedLetterTypes: ['hse_compliance'],
    scopeSummary: 'شاشة الجودة والسلامة HSE والتقارير الميدانية والإنذارات فقط.',
  },
  temp_specialist: {
    allowedPillars: ['projects'],
    allowedCompanyTabs: [],
    allowedProjectTabs: ['active'],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: true,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: false,
    allowedLetterTypes: ['general'],
    scopeSummary: 'حساب مؤقت بتاريخ انتهاء تلقائي — يرى الشاشات المحددة له يدوياً فقط.',
  },
  subcontractor: {
    allowedPillars: [],
    allowedCompanyTabs: [],
    allowedProjectTabs: [],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: false,
    allowedLetterTypes: [],
    scopeSummary: 'بوابة معزولة لمقاول الباطن: المناقصات المتاحة له، عروضه، مستخلصاته، وتقييماته فقط.',
  },
  client: {
    allowedPillars: [],
    allowedCompanyTabs: [],
    allowedProjectTabs: [],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: false,
    allowedLetterTypes: [],
    scopeSummary: 'بوابة عميل معزولة: متابعة نسبة إنجاز مشروعه، الفواتير المعتمدة، والاستلام والضمان فقط.',
  },
  consultant: {
    allowedPillars: [],
    allowedCompanyTabs: [],
    allowedProjectTabs: [],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: false,
    allowedLetterTypes: [],
    scopeSummary: 'بوابة استشاري معزولة: مراجعة تقارير الموقع واعتماد طلبات الفحص والاستلام للمشاريع المسندة.',
  },
  supplier: {
    allowedPillars: [],
    allowedCompanyTabs: [],
    allowedProjectTabs: [],
    canManageCompanyIdentity: false,
    canManageUsers: false,
    canManageHrFleet: false,
    canManageFinance: false,
    canManageContracts: false,
    canManageTenders: false,
    canManageProjects: false,
    canApproveClaims: false,
    canManageHse: false,
    canManageSubcontractors: false,
    allowedLetterTypes: [],
    scopeSummary: 'بوابة مورّد معزولة: طلبات التسعير وأوامر الشراء وتحديث حالة التوريد فقط.',
  },
};

export function isExternalPortalRole(role?: UserRole | null): role is ExternalPortalRole {
  return role === 'subcontractor' || role === 'client' || role === 'consultant' || role === 'supplier';
}

export function resolveUserPermissions(
  user?: Pick<
    AuthorizedUser,
    'role' | 'customAllowedPillars' | 'customAllowedCompanyTabs' | 'customAllowedProjectTabs'
  > | null
): RolePermissions {
  const base = ROLE_PERMISSIONS[user?.role ?? 'general_manager'] ?? ROLE_PERMISSIONS.general_manager;
  if (!user || user.role === 'general_manager' || isExternalPortalRole(user.role)) {
    return base;
  }

  const allowedPillars =
    Array.isArray(user.customAllowedPillars) && user.customAllowedPillars.length > 0
      ? user.customAllowedPillars
      : base.allowedPillars;

  const allowedCompanyTabs = Array.isArray(user.customAllowedCompanyTabs)
    ? user.customAllowedCompanyTabs
    : base.allowedCompanyTabs;

  const allowedProjectTabs =
    Array.isArray(user.customAllowedProjectTabs) && user.customAllowedProjectTabs.length > 0
      ? user.customAllowedProjectTabs
      : base.allowedProjectTabs;

  return {
    ...base,
    allowedPillars,
    allowedCompanyTabs,
    allowedProjectTabs,
  };
}

export interface WorkspaceDoc {
  id: string;
  ownerId: string;
  companyName: string;
  countryCode?: CountryCode;
  seeded: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Tender {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  client: string;
  stage: TenderStage;
  value: number;
  bidBond: number;
  deadline: string;
  urgent: boolean;
  workNature?: WorkNature;
  propertyType?: BuildingSector;
  location?: string;
  durationDays?: number;
  finishGrade?: 'economy' | 'standard' | 'luxury';
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Project {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  client: string;
  managerName: string;
  location: string;
  projectType?: ProjectType;
  estimatedMarginPct?: number;
  contractValue: number;
  spentValue: number;
  progress: number;
  scheduleDeltaDays: number;
  status: ProjectStatus;
  hseDays: number;
  workersCount: number;
  milestoneNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Claim {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  claimNumber: string;
  amount: number;
  status: ClaimStatus;
  dueDate: string;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Employee {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  role: string;
  department: EmployeeDepartment;
  projectName: string;
  attendance: AttendanceStatus;
  salary: number;
  authUserId?: string;
  systemUsername?: string;
  systemRole?: InternalStaffRole;
  systemAccessActive?: boolean;
  expiresAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SubcontractorStatus = 'pending' | 'approved' | 'suspended';
export type SubcontractorBidStatus = 'pending' | 'recommended' | 'awarded' | 'rejected';
export type SubcontractorClaimStatus = 'submitted' | 'reviewed' | 'approved' | 'paid' | 'rejected';
export type NoticeSeverity = 'warning' | 'hse' | 'delay';
export type NoticeStatus = 'open' | 'responded' | 'resolved';
export type ApprovalKind =
  | 'subcontractor_qualification'
  | 'subcontractor_bid'
  | 'subcontractor_claim'
  | 'employee_access'
  | 'purchase_request'
  | 'change_order';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Subcontractor {
  id: string;
  companyName: string;
  contactName: string;
  commercialReg: string;
  specialty: string;
  phone: string;
  email: string;
  username: string;
  status: SubcontractorStatus;
  ratingNote?: string;
  avgRating?: number;
  evaluationsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type SubcontractorTenderVisibility = 'public' | 'limited' | 'direct';

export interface SubcontractorTender {
  id: string;
  code: string;
  title: string;
  specialty: string;
  projectName: string;
  deadline: string;
  scopeSummary: string;
  estimatedBudget?: number;
  visibility?: SubcontractorTenderVisibility;
  invitedSubcontractorIds?: string[];
  status: 'open' | 'closed' | 'awarded';
  createdAt: string;
}

export interface SubcontractorBid {
  id: string;
  tenderId: string;
  tenderCode: string;
  tenderTitle: string;
  subcontractorId: string;
  subcontractorName: string;
  amount: number;
  durationDays: number;
  notes: string;
  status: SubcontractorBidStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SubcontractorClaim {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  contractTitle: string;
  claimNumber: string;
  amount: number;
  notes: string;
  status: SubcontractorClaimStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SubcontractorNotice {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  severity: NoticeSeverity;
  title: string;
  details: string;
  issuedBy: string;
  status: NoticeStatus;
  responseNote?: string;
  respondedAt?: string;
  createdAt: string;
}

export interface ApprovalRequest {
  id: string;
  kind: ApprovalKind;
  targetId: string;
  title: string;
  summary: string;
  requestedBy: string;
  amount?: number;
  status: ApprovalStatus;
  decisionNote?: string;
  createdAt: string;
  decidedAt?: string;
}

export type AuditCategory =
  | 'auth'
  | 'hr_access'
  | 'subcontractors'
  | 'approvals'
  | 'operations'
  | 'procurement'
  | 'projects_exec'
  | 'external_portal';
export type AuditSeverity = 'info' | 'warning' | 'critical';

export interface AuditEvent {
  id: string;
  category: AuditCategory;
  severity: AuditSeverity;
  actorName: string;
  actorUsername: string;
  actorRole: UserRole | 'system';
  action: string;
  details: string;
  ip?: string;
  createdAt: string;
}

export interface StaffMonitorEntry {
  id: string;
  username: string;
  name: string;
  jobTitle: string;
  role: UserRole;
  active: boolean;
  employeeId?: string;
  subcontractorId?: string;
  expiresAt?: string;
  customAllowedPillars?: PillarKey[];
  customAllowedCompanyTabs?: CompanySubTab[];
  assignedProjectNames?: string[];
  lastLoginAt?: string;
  lastLoginIp?: string;
  failedAttempts?: number;
  lastFailedAt?: string;
}

// ==========================================
// BOQ, Project Execution, Procurement & External Parties
// ==========================================

export type BuildingSector =
  | 'residential_villas'
  | 'residential_buildings'
  | 'commercial_buildings'
  | 'warehouses_industrial'
  | 'fit_out'
  | 'general_maintenance';

export type BoqCategory =
  | 'site_enabling'
  | 'structural'
  | 'steel_peb'
  | 'waterproofing_insulation'
  | 'architectural'
  | 'fitout_joinery'
  | 'mep'
  | 'external_site'
  | 'renovation_maintenance'
  | 'authority_fees';

export type AuthorityRequirementStage = 'before_start' | 'during_execution' | 'before_handover';
export type AuthorityRequirementStatus = 'pending' | 'submitted' | 'approved' | 'not_applicable';

export interface AuthorityComplianceItem {
  id: string;
  tenderId?: string;
  projectId?: string;
  sector: BuildingSector;
  authorityName: string;
  requirementTitle: string;
  stage: AuthorityRequirementStage;
  mandatory: boolean;
  estimatedFee: number;
  status: AuthorityRequirementStatus;
  referenceNo?: string;
  includedInBoq?: boolean;
  notes?: string;
  updatedAt: string;
}

export type RateAnalysisScope = 'central' | 'sector';
export type BoqPricingMode = 'analyzed_unit' | 'spec_pc_plus_install' | 'lump_sum';
export type MaterialQualityGrade = 'economy' | 'standard' | 'high';

export interface RateAnalysisMaterialLine {
  id: string;
  name: string;
  unit: string;
  qualityGrade: MaterialQualityGrade;
  qtyPerUnit: number;
  unitRate: number;
  wastePct: number;
  reuseCycles?: number;
}

export interface RateAnalysisCostLine {
  id: string;
  name: string;
  costPerUnit: number;
}

export interface RateAnalysisTemplate {
  id: string;
  code: string;
  title: string;
  category: BoqCategory;
  unit: string;
  scope: RateAnalysisScope;
  workNature: WorkNature | 'all';
  propertyType: BuildingSector | 'all';
  pricingMode: BoqPricingMode;
  qualityGrade: MaterialQualityGrade;
  materialLines: RateAnalysisMaterialLine[];
  executionMode: 'own_crew' | 'subcontractor';
  laborLines: RateAnalysisCostLine[];
  subcontractorUnitCost: number;
  subcontractorNote?: string;
  equipmentLines: RateAnalysisCostLine[];
  siteIndirectItems: RateAnalysisCostLine[];
  defaultSpecSupplyRate: number;
  specSupplyWastePct: number;
  applyMarkupOnSpecSupply: boolean;
  specHandlingPct: number;
  generalOverheadPct: number;
  riskPct: number;
  profitMarginPct: number;
  notes?: string;
  updatedAt: string;
}

export interface TenderProfile {
  workNature: WorkNature;
  propertyType: BuildingSector;
  location?: string;
  durationDays?: number;
  finishGrade?: 'economy' | 'standard' | 'luxury';
  updatedAt?: string;
}

export interface BoqAnalysisSnapshot {
  templateCode?: string;
  templateTitle?: string;
  scope?: RateAnalysisScope;
  executionMode?: 'own_crew' | 'subcontractor';
  materialsDetail?: string;
  siteLogisticsDetail?: string;
  isPriced?: boolean;
}

export interface BoqItem {
  id: string;
  tenderId?: string;
  projectId?: string;
  code: string;
  description: string;
  category: BoqCategory;
  unit: string;
  estimatedQty: number;
  actualQty: number;
  wastePct: number;
  materialUnitCost: number;
  laborUnitCost: number;
  equipmentUnitCost: number;
  subcontractUnitCost: number;
  indirectPct: number;
  profitMarginPct: number;
  pricingMode?: BoqPricingMode;
  rateTemplateId?: string;
  specSupplyRate?: number;
  specSupplyWastePct?: number;
  handlingPct?: number;
  applyMarkupOnSpecSupply?: boolean;
  lumpSumValue?: number;
  siteLogisticsUnitCost?: number;
  riskPct?: number;
  analysisSnapshot?: BoqAnalysisSnapshot;
  notes?: string;
  updatedAt: string;
}

export interface PriceMemoryItem {
  id: string;
  code: string;
  description: string;
  category: BoqCategory;
  unit: string;
  materialUnitCost: number;
  laborUnitCost: number;
  equipmentUnitCost: number;
  subcontractUnitCost: number;
  wastePct: number;
  sourceRef: string;
  updatedAt: string;
}

export interface TenderEvaluation {
  tenderId: string;
  estimatedMarginPct: number;
  liquidityRequired: number;
  capacityScore: number;
  clientRatingScore: number;
  recommendation: 'go' | 'caution' | 'no_go';
  notes: string;
  updatedAt: string;
}

export interface DailyReportRevision {
  revisedAt: string;
  revisedBy: string;
  note: string;
}

export interface DailySiteReport {
  id: string;
  projectId: string;
  projectName: string;
  reportDate: string;
  weather: string;
  workersCount: number;
  equipmentSummary: string;
  workCompleted: string;
  challenges: string;
  authorName: string;
  authorRole: UserRole;
  locked: boolean;
  revisionHistory: DailyReportRevision[];
  createdAt: string;
  updatedAt: string;
}

export interface ChangeOrder {
  id: string;
  projectId: string;
  projectName: string;
  code: string;
  title: string;
  reason: string;
  costDelta: number;
  scheduleDeltaDays: number;
  status: 'pending_gm' | 'approved' | 'rejected';
  requestedBy: string;
  approvedBy?: string;
  createdAt: string;
  decidedAt?: string;
}

export type HandoverKind = 'inspection' | 'initial_handover' | 'final_handover';
export type HandoverStatus = 'pending' | 'approved' | 'modifications_required' | 'rejected';

export interface HandoverRequest {
  id: string;
  projectId: string;
  projectName: string;
  kind: HandoverKind;
  title: string;
  scopeSummary: string;
  requestedBy: string;
  consultantName?: string;
  status: HandoverStatus;
  consultantNotes?: string;
  warrantyMonths?: number;
  warrantyEndDate?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  qrTag: string;
  name: string;
  category: string;
  unit: string;
  quantity: number;
  minThreshold: number;
  unitCost: number;
  location: string;
  updatedAt: string;
}

export type PurchaseRequestStatus =
  | 'pending_gm'
  | 'approved'
  | 'ordered'
  | 'fulfilled_from_stock'
  | 'rejected';

export interface PurchaseRequest {
  id: string;
  code: string;
  projectId?: string;
  projectName: string;
  itemName: string;
  inventoryItemId?: string;
  quantity: number;
  unit: string;
  estimatedCost: number;
  stockAvailableQty: number;
  stockWarningAck: boolean;
  requestedBy: string;
  status: PurchaseRequestStatus;
  notes?: string;
  createdAt: string;
  decidedAt?: string;
}

export type PurchaseOrderStatus = 'rfq' | 'quoted' | 'approved' | 'dispatched' | 'delivered';

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  purchaseRequestId?: string;
  supplierId?: string;
  supplierName: string;
  projectName: string;
  itemSummary: string;
  quantity: number;
  unit: string;
  quotedAmount: number;
  status: PurchaseOrderStatus;
  deliveryDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ExternalPartyKind = 'client' | 'consultant' | 'supplier';

export interface ExternalParty {
  id: string;
  kind: ExternalPartyKind;
  name: string;
  organization: string;
  phone: string;
  email: string;
  commercialReg?: string;
  specialty?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
  portalUsername?: string;
  active: boolean;
  createdAt: string;
}

export interface TenderInquiry {
  id: string;
  tenderId: string;
  tenderTitle: string;
  authorName: string;
  authorRole: UserRole;
  question: string;
  answer?: string;
  answeredBy?: string;
  createdAt: string;
  answeredAt?: string;
}

export interface SubcontractorEvaluation {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  qualityScore: number;
  scheduleScore: number;
  safetyScore: number;
  overallScore: number;
  notes: string;
  evaluatedBy: string;
  createdAt: string;
}

export interface OwnerTargets {
  annualNetProfitTarget: number;
  monthlyOverheadTarget: number;
  minAcceptableMarginPct: number;
  updatedAt: string;
}

export const BUILDING_SECTOR_LABELS: Record<BuildingSector, string> = {
  residential_villas: 'الفلل السكنية الخاصة والقصور',
  residential_buildings: 'المباني السكنية الصغيرة والمتوسطة',
  commercial_buildings: 'المباني التجارية الصغيرة والمتوسطة',
  warehouses_industrial: 'المستودعات والمباني الصناعية (PEB)',
  fit_out: 'أعمال الفت أوت والديكور الداخلي',
  general_maintenance: 'أعمال الصيانة العامة والترميم',
};

export const BOQ_CATEGORY_LABELS: Record<BoqCategory, string> = {
  site_enabling: 'تجهيز الموقع والحفر والتربة',
  structural: 'الخرسانات والهيكل الإنشائي والمباني',
  steel_peb: 'المنشآت المعدنية والصاج (PEB)',
  waterproofing_insulation: 'العزل المائي والحراري والصوتي',
  architectural: 'التشطيبات المعمارية والواجهات والأرضيات',
  fitout_joinery: 'الفت أوت والجبس والألمنيوم والنجارة',
  mep: 'الكهرباء والسباكة والتكييف والحريق (MEP)',
  external_site: 'الموقع العام والأسوار والأسفلت',
  renovation_maintenance: 'الصيانة العامة والمعالجة والترميم',
  authority_fees: 'رسوم الدوائر الحكومية والمختبرات والتأمين',
};

export const AUTHORITY_STAGE_LABELS: Record<AuthorityRequirementStage, string> = {
  before_start: 'قبل المباشرة وإصدار الرخصة',
  during_execution: 'أثناء التنفيذ والفحوصات الدورية',
  before_handover: 'قبل إتمام البناء وإيصال الخدمات',
};

export const AUTHORITY_STATUS_LABELS: Record<AuthorityRequirementStatus, string> = {
  pending: 'مطلوب التجهيز',
  submitted: 'مرفوع للجهة',
  approved: 'معتمد / مكتمل',
  not_applicable: 'لا ينطبق',
};

export const HANDOVER_KIND_LABELS: Record<HandoverKind, string> = {
  inspection: 'طلب فحص واستلام مرحلة',
  initial_handover: 'محضر استلام ابتدائي',
  final_handover: 'استلام نهائي وبداية الضمان',
};

export const HANDOVER_STATUS_LABELS: Record<HandoverStatus, string> = {
  pending: 'بانتظار مراجعة الاستشاري',
  approved: 'معتمد ومطابق',
  modifications_required: 'مطلوب تعديلات وملاحظات',
  rejected: 'مرفوض فنياً',
};

export interface Equipment {
  id: string;
  ownerId: string;
  code: string;
  name: string;
  category: string;
  status: EquipmentStatus;
  projectName: string;
  dailyRate: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Contract {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  party: string;
  type: ContractType;
  value: number;
  status: ContractStatus;
  endDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Transaction {
  id: string;
  ownerId: string;
  title: string;
  kind: TransactionKind;
  category: string;
  amount: number;
  date: string;
  projectName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface HseLog {
  id: string;
  ownerId: string;
  projectId: string;
  projectName: string;
  inspector: string;
  status: HseStatus;
  summary: string;
  date: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  CODE_MAX: 32,
  TITLE_MAX: 160,
  NAME_MAX: 120,
  LOCATION_MAX: 120,
  CATEGORY_MAX: 80,
  DATE_MAX: 32,
  NOTES_MAX: 500,
  CLAIM_NOTES_MAX: 400,
  MILESTONE_MAX: 300,
  HSE_SUMMARY_MAX: 400,
  COMPANY_EN_MAX: 120,
  REG_MAX: 64,
  PHONE_MAX: 40,
  ADDRESS_MAX: 200,
  WATERMARK_MAX: 80,
  SIGNATURE_MAX: 4000,
  JOB_TITLE_MAX: 100,
  USERNAME_MAX: 40,
} as const;

export const TENDER_STAGES: { key: TenderStage; label: string; code: string }[] = [
  { key: 'announced', label: 'المناقصات المطروحة', code: 'المرحلة 01' },
  { key: 'pricing', label: 'التسعير والدراسة', code: 'المرحلة 02' },
  { key: 'submitted', label: 'العروض المقدمة', code: 'المرحلة 03' },
  { key: 'awarded', label: 'الترسية والضمانات', code: 'المرحلة 04' },
];

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'قيد التنفيذ',
  delayed: 'متأخر زمنياً',
  completed: 'مكتمل',
};

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
  pending: 'بانتظار الاعتماد',
  approved: 'معتمد مالياً',
  collected: 'تم التحصيل',
};

export const DEPARTMENT_LABELS: Record<EmployeeDepartment, string> = {
  engineering: 'الهندسة والإشراف',
  field: 'الفنيون والميدان',
  admin: 'الإدارة والمالية',
  safety: 'الجودة والسلامة',
};

export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: 'حاضر في الموقع',
  site_visit: 'مهمة ميدانية',
  leave: 'إجازة',
};

export const EQUIPMENT_STATUS_LABELS: Record<EquipmentStatus, string> = {
  operational: 'قيد التشغيل',
  maintenance: 'في الصيانة',
  idle: 'متاح بالمستودع',
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  client: 'عقد مالك / عميل',
  subcontractor: 'مقاول باطن',
  supplier: 'اتفاقية توريد',
};

export const CONTRACT_STATUS_LABELS: Record<ContractStatus, string> = {
  active: 'ساري المفعول',
  renewal: 'قيد التجديد',
  closed: 'مغلق',
};

export const HSE_STATUS_LABELS: Record<HseStatus, string> = {
  pass: 'مطابق للمعايير',
  observation: 'ملاحظة وقائية',
  hazard: 'تنبيه سلامة',
};

export function formatCompactSar(amount: number): string {
  if (!Number.isFinite(amount)) return '0 ر.س';
  if (Math.abs(amount) >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${m.toFixed(m >= 10 ? 1 : 2).replace(/\.0+$/, '')}M ر.س`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${Math.round(amount / 1_000)}K ر.س`;
  }
  return `${Math.round(amount).toLocaleString('en-US')} ر.س`;
}

export function formatFullSar(amount: number): string {
  if (!Number.isFinite(amount)) return '0 ر.س';
  return `${Math.round(amount).toLocaleString('en-US')} ر.س`;
}

export function sanitizeStr(input: string, maxLen: number): string {
  return input.trim().slice(0, maxLen);
}
