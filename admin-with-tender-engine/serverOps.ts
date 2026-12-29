import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';

export type OpsAuthRole =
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

export interface OpsAuthUser {
  id: string;
  username: string;
  name: string;
  jobTitle: string;
  role: OpsAuthRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  active: boolean;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
  partyId?: string;
}

export interface OpsAuthenticatedRequest extends Request {
  authUser?: OpsAuthUser;
}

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

export const VALID_BOQ_CATEGORIES: BoqCategory[] = [
  'site_enabling',
  'structural',
  'steel_peb',
  'waterproofing_insulation',
  'architectural',
  'fitout_joinery',
  'mep',
  'external_site',
  'renovation_maintenance',
  'authority_fees',
];

export const VALID_BUILDING_SECTORS: BuildingSector[] = [
  'residential_villas',
  'residential_buildings',
  'commercial_buildings',
  'warehouses_industrial',
  'fit_out',
  'general_maintenance',
];

export type WorkNature = 'new_build' | 'completion' | 'fit_out' | 'general_maintenance';

export const VALID_WORK_NATURES: WorkNature[] = [
  'new_build',
  'completion',
  'fit_out',
  'general_maintenance',
];

export interface AuthorityComplianceRecord {
  id: string;
  tenderId?: string;
  projectId?: string;
  sector: BuildingSector;
  authorityName: string;
  requirementTitle: string;
  stage: 'before_start' | 'during_execution' | 'before_handover';
  mandatory: boolean;
  estimatedFee: number;
  status: 'pending' | 'submitted' | 'approved' | 'not_applicable';
  referenceNo?: string;
  includedInBoq?: boolean;
  notes?: string;
  updatedAt: string;
}

export interface RateAnalysisMaterialLineRecord {
  id: string;
  name: string;
  unit: string;
  qualityGrade: 'economy' | 'standard' | 'high';
  qtyPerUnit: number;
  unitRate: number;
  wastePct: number;
  reuseCycles?: number;
}

export interface RateAnalysisCostLineRecord {
  id: string;
  name: string;
  costPerUnit: number;
}

export interface RateAnalysisRecord {
  id: string;
  code: string;
  title: string;
  category: BoqCategory;
  unit: string;
  scope: 'central' | 'sector';
  workNature: WorkNature | 'all';
  propertyType: BuildingSector | 'all';
  pricingMode: 'analyzed_unit' | 'spec_pc_plus_install' | 'lump_sum';
  qualityGrade: 'economy' | 'standard' | 'high';
  materialLines: RateAnalysisMaterialLineRecord[];
  executionMode: 'own_crew' | 'subcontractor';
  laborLines: RateAnalysisCostLineRecord[];
  subcontractorUnitCost: number;
  subcontractorNote?: string;
  equipmentLines: RateAnalysisCostLineRecord[];
  siteIndirectItems: RateAnalysisCostLineRecord[];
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

export interface TenderProfileRecord {
  workNature: WorkNature;
  propertyType: BuildingSector;
  location?: string;
  durationDays?: number;
  finishGrade?: 'economy' | 'standard' | 'luxury';
  updatedAt: string;
}

export interface BoqAnalysisSnapshotRecord {
  templateCode?: string;
  templateTitle?: string;
  scope?: 'central' | 'sector';
  executionMode?: 'own_crew' | 'subcontractor';
  materialsDetail?: string;
  siteLogisticsDetail?: string;
  isPriced?: boolean;
}

export interface BoqItemRecord {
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
  pricingMode?: 'analyzed_unit' | 'spec_pc_plus_install' | 'lump_sum';
  rateTemplateId?: string;
  specSupplyRate?: number;
  specSupplyWastePct?: number;
  handlingPct?: number;
  applyMarkupOnSpecSupply?: boolean;
  lumpSumValue?: number;
  siteLogisticsUnitCost?: number;
  riskPct?: number;
  analysisSnapshot?: BoqAnalysisSnapshotRecord;
  notes?: string;
  updatedAt: string;
}

export interface PriceMemoryRecord {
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

export interface TenderEvaluationRecord {
  tenderId: string;
  estimatedMarginPct: number;
  liquidityRequired: number;
  capacityScore: number;
  clientRatingScore: number;
  recommendation: 'go' | 'caution' | 'no_go';
  notes: string;
  updatedAt: string;
}

export interface DailySiteReportRecord {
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
  authorRole: OpsAuthRole;
  locked: boolean;
  revisionHistory: { revisedAt: string; revisedBy: string; note: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface ChangeOrderRecord {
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

export interface HandoverRequestRecord {
  id: string;
  projectId: string;
  projectName: string;
  kind: 'inspection' | 'initial_handover' | 'final_handover';
  title: string;
  scopeSummary: string;
  requestedBy: string;
  consultantName?: string;
  status: 'pending' | 'approved' | 'modifications_required' | 'rejected';
  consultantNotes?: string;
  warrantyMonths?: number;
  warrantyEndDate?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface InventoryItemRecord {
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

export interface PurchaseRequestRecord {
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
  status: 'pending_gm' | 'approved' | 'ordered' | 'fulfilled_from_stock' | 'rejected';
  notes?: string;
  createdAt: string;
  decidedAt?: string;
}

export interface PurchaseOrderRecord {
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
  status: 'rfq' | 'quoted' | 'approved' | 'dispatched' | 'delivered';
  deliveryDate?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExternalPartyRecord {
  id: string;
  kind: 'client' | 'consultant' | 'supplier';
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

export interface OwnerTargetsRecord {
  annualNetProfitTarget: number;
  monthlyOverheadTarget: number;
  minAcceptableMarginPct: number;
  updatedAt: string;
}

export interface OpsStore {
  boqItems: BoqItemRecord[];
  priceMemory: PriceMemoryRecord[];
  tenderEvaluations: TenderEvaluationRecord[];
  dailyReports: DailySiteReportRecord[];
  changeOrders: ChangeOrderRecord[];
  handoverRequests: HandoverRequestRecord[];
  inventoryItems: InventoryItemRecord[];
  purchaseRequests: PurchaseRequestRecord[];
  purchaseOrders: PurchaseOrderRecord[];
  parties: ExternalPartyRecord[];
  ownerTargets: OwnerTargetsRecord;
  sectorAssignments: Record<string, BuildingSector>;
  authorityChecklists: AuthorityComplianceRecord[];
  rateLibrary: RateAnalysisRecord[];
  tenderProfiles: Record<string, TenderProfileRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const OPS_STORE_PATH = path.resolve(DATA_DIR, 'erp-operations.json');

function assertSafePath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid operations store path.');
  }
  return resolved;
}

function makeOpsId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function isNonEmptyStr(val: unknown, min: number, max: number): val is string {
  return typeof val === 'string' && val.trim().length >= min && val.trim().length <= max;
}

function createInitialOpsStore(): OpsStore {
  const now = new Date().toISOString();
  return {
    boqItems: [
      {
        id: 'boq_seed_1',
        tenderId: 'tnd_seed_2',
        code: 'STR-01',
        description: 'توريد وصب خرسانة مسلحة عيار 40 نيوتن للأساسات والأعمدة',
        category: 'structural',
        unit: 'م3',
        estimatedQty: 3200,
        actualQty: 0,
        wastePct: 5,
        materialUnitCost: 340,
        laborUnitCost: 115,
        equipmentUnitCost: 65,
        subcontractUnitCost: 0,
        indirectPct: 12,
        profitMarginPct: 18,
        notes: 'يشمل الضخ والهز والاختبارات المعملية',
        updatedAt: now,
      },
      {
        id: 'boq_seed_2',
        tenderId: 'tnd_seed_2',
        code: 'STR-02',
        description: 'توريد وتشكيل حديد تسليح عالي المقاومة Grade 60',
        category: 'structural',
        unit: 'طن',
        estimatedQty: 480,
        actualQty: 0,
        wastePct: 4,
        materialUnitCost: 2950,
        laborUnitCost: 620,
        equipmentUnitCost: 130,
        subcontractUnitCost: 0,
        indirectPct: 10,
        profitMarginPct: 16,
        updatedAt: now,
      },
      {
        id: 'boq_seed_3',
        tenderId: 'tnd_seed_2',
        code: 'ARC-01',
        description: 'واجهات زجاجية مزدوجة عازلة للحرارة Curtain Wall',
        category: 'architectural',
        unit: 'م2',
        estimatedQty: 4500,
        actualQty: 0,
        wastePct: 3,
        materialUnitCost: 480,
        laborUnitCost: 140,
        equipmentUnitCost: 70,
        subcontractUnitCost: 120,
        indirectPct: 12,
        profitMarginPct: 20,
        updatedAt: now,
      },
      {
        id: 'boq_seed_4',
        tenderId: 'tnd_seed_2',
        code: 'MEP-01',
        description: 'حزمة أعمال التكييف المركزي Chilled Water والتهوية',
        category: 'mep',
        unit: 'مقطوعية',
        estimatedQty: 1,
        actualQty: 0,
        wastePct: 2,
        materialUnitCost: 2100000,
        laborUnitCost: 650000,
        equipmentUnitCost: 180000,
        subcontractUnitCost: 950000,
        indirectPct: 10,
        profitMarginPct: 17,
        updatedAt: now,
      },
      {
        id: 'boq_seed_5',
        projectId: 'prj_seed_1',
        code: 'PRJ1-STR-01',
        description: 'خرسانة الهياكل العلوية والبلاطات مسبقة الإجهاد',
        category: 'structural',
        unit: 'م3',
        estimatedQty: 5400,
        actualQty: 4120,
        wastePct: 4,
        materialUnitCost: 335,
        laborUnitCost: 110,
        equipmentUnitCost: 60,
        subcontractUnitCost: 0,
        indirectPct: 11,
        profitMarginPct: 19,
        updatedAt: now,
      },
      {
        id: 'boq_seed_6',
        projectId: 'prj_seed_2',
        code: 'PRJ2-STR-02',
        description: 'حديد تسليح الأساسات والجسور الرئيسية',
        category: 'structural',
        unit: 'طن',
        estimatedQty: 760,
        actualQty: 615,
        wastePct: 4,
        materialUnitCost: 3050,
        laborUnitCost: 640,
        equipmentUnitCost: 110,
        subcontractUnitCost: 0,
        indirectPct: 10,
        profitMarginPct: 15,
        updatedAt: now,
      },
    ],
    priceMemory: [
      {
        id: 'mem_seed_1',
        code: 'MEM-CONC-40',
        description: 'خرسانة مسلحة جاهزة عيار 40 نيوتن مع الضخ',
        category: 'structural',
        unit: 'م3',
        materialUnitCost: 340,
        laborUnitCost: 115,
        equipmentUnitCost: 65,
        subcontractUnitCost: 0,
        wastePct: 5,
        sourceRef: 'مشروع PRJ-01 — 2026',
        updatedAt: now,
      },
      {
        id: 'mem_seed_2',
        code: 'MEM-REBAR-60',
        description: 'حديد تسليح مشرشر Grade 60 توريد وقص وتركيب',
        category: 'structural',
        unit: 'طن',
        materialUnitCost: 2950,
        laborUnitCost: 620,
        equipmentUnitCost: 130,
        subcontractUnitCost: 0,
        wastePct: 4,
        sourceRef: 'عقود التوريد المركزية 2026',
        updatedAt: now,
      },
      {
        id: 'mem_seed_3',
        code: 'MEM-CW-DBL',
        description: 'واجهات زجاجية مزدوجة معزولة حرارياً مع الألمنيوم',
        category: 'architectural',
        unit: 'م2',
        materialUnitCost: 480,
        laborUnitCost: 140,
        equipmentUnitCost: 70,
        subcontractUnitCost: 120,
        wastePct: 3,
        sourceRef: 'مبنى المقر الرئيسي',
        updatedAt: now,
      },
      {
        id: 'mem_seed_4',
        code: 'MEM-MNT-PAINT',
        description: 'أعمال دهانات وترميم وإعادة تأهيل شاملة',
        category: 'renovation_maintenance',
        unit: 'م2',
        materialUnitCost: 28,
        laborUnitCost: 24,
        equipmentUnitCost: 6,
        subcontractUnitCost: 0,
        wastePct: 6,
        sourceRef: 'وحدة الصيانة السريعة',
        updatedAt: now,
      },
    ],
    tenderEvaluations: [
      {
        tenderId: 'tnd_seed_2',
        estimatedMarginPct: 18.2,
        liquidityRequired: 6200000,
        capacityScore: 86,
        clientRatingScore: 92,
        recommendation: 'go',
        notes: 'العميل منتظم في صرف المستخلصات، والطاقم الإنشائي متاح بعد إغلاق المرحلة الحالية.',
        updatedAt: now,
      },
    ],
    dailyReports: [
      {
        id: 'drp_seed_1',
        projectId: 'prj_seed_1',
        projectName: 'مجمع المقر الإداري الرئيسي',
        reportDate: '2026-12-10',
        weather: 'صحو · 24°م',
        workersCount: 78,
        equipmentSummary: 'مضخة خرسانة 42م، رافعة برجية، مولد 500 ك.ف',
        workCompleted: 'استكمال صب سقف الدور الرابع القطاع الشرقي وإجراء اختبارات الهبوط للمكعبات الخرسانية.',
        challenges: 'لا توجد عوائق تشغيلية؛ التوريد منتظم.',
        authorName: 'م. طارق المنصور',
        authorRole: 'project_manager',
        locked: true,
        revisionHistory: [],
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'drp_seed_2',
        projectId: 'prj_seed_2',
        projectName: 'المرحلة الثانية — المباني المساندة',
        reportDate: '2026-12-10',
        weather: 'غائم جزئياً · 21°م',
        workersCount: 64,
        equipmentSummary: 'حفارة كاتربيلر 336D، ونش موقعي',
        workCompleted: 'تجهيز الشدات المعدنية لمحور B وأعمال العزل للرقاب الأرضية.',
        challenges: 'تأخر دفعة حديد 16مم من المورد لمدة 48 ساعة، تم التنسيق لبديل فوري.',
        authorName: 'م. سلمان الدوسري',
        authorRole: 'project_manager',
        locked: true,
        revisionHistory: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    changeOrders: [
      {
        id: 'co_seed_1',
        projectId: 'prj_seed_2',
        projectName: 'المرحلة الثانية — المباني المساندة',
        code: 'VO-01',
        title: 'تعديل مواصفات العزل المائي للأساسات إلى طبقتين SBS',
        reason: 'توصية المكتب الاستشاري نتيجة ارتفاع منسوب المياه الجوفية في القطاع الغربي.',
        costDelta: 380000,
        scheduleDeltaDays: 5,
        status: 'pending_gm',
        requestedBy: 'م. طارق المنصور',
        createdAt: now,
      },
    ],
    handoverRequests: [
      {
        id: 'hnd_seed_1',
        projectId: 'prj_seed_1',
        projectName: 'مجمع المقر الإداري الرئيسي',
        kind: 'inspection',
        title: 'طلب فحص واستلام أعمال حديد تسليح السقف الخامس',
        scopeSummary: 'تم استكمال التسليح والتمديدات الكهربائية المدمجة وفق المخطط E-104.',
        requestedBy: 'م. طارق المنصور',
        consultantName: 'دار الخبراء للاستشارات الهندسية',
        status: 'pending',
        createdAt: now,
      },
      {
        id: 'hnd_seed_2',
        projectId: 'prj_seed_3',
        projectName: 'برج الأعمال التجاري',
        kind: 'initial_handover',
        title: 'محضر استلام ابتدائي — الواجهات والبهو الرئيسي',
        scopeSummary: 'تم اجتياز اختبارات تسرب المياه والهواء للواجهات الزجاجية.',
        requestedBy: 'م. فهد العتيبي',
        consultantName: 'دار الخبراء للاستشارات الهندسية',
        status: 'approved',
        consultantNotes: 'مطابق للمواصفات الفنية — يبدأ الضمان التعاقدي من تاريخه.',
        warrantyMonths: 12,
        warrantyEndDate: '2027-12-10',
        createdAt: now,
        decidedAt: now,
      },
    ],
    inventoryItems: [
      {
        id: 'inv_seed_1',
        sku: 'MAT-STL-16',
        qrTag: 'QR-MAT-101',
        name: 'حديد تسليح سابك قطر 16 مم',
        category: 'مواد إنشائية',
        unit: 'طن',
        quantity: 14,
        minThreshold: 20,
        unitCost: 2950,
        location: 'المستودع المركزي — ساحة B',
        updatedAt: now,
      },
      {
        id: 'inv_seed_2',
        sku: 'MAT-CEM-SRC',
        qrTag: 'QR-MAT-102',
        name: 'أسمنت مقاوم للأملاح (كيس 50 كجم)',
        category: 'مواد إنشائية',
        unit: 'كيس',
        quantity: 640,
        minThreshold: 250,
        unitCost: 19,
        location: 'مستودع المشروع PRJ-01',
        updatedAt: now,
      },
      {
        id: 'inv_seed_3',
        sku: 'MAT-CBL-XLPE',
        qrTag: 'QR-MAT-103',
        name: 'كابلات كهربائية مسلحة 4×95 مم',
        category: 'مواد كهروميكانيكية',
        unit: 'متر',
        quantity: 1250,
        minThreshold: 400,
        unitCost: 145,
        location: 'مستودع الأنظمة MEP',
        updatedAt: now,
      },
      {
        id: 'inv_seed_4',
        sku: 'MAT-WPR-SBS',
        qrTag: 'QR-MAT-104',
        name: 'لفائف عزل مائي بيتومينية SBS 4مم',
        category: 'عزل وتشطيب',
        unit: 'لفة',
        quantity: 35,
        minThreshold: 50,
        unitCost: 185,
        location: 'المستودع المركزي — قاعة 2',
        updatedAt: now,
      },
    ],
    purchaseRequests: [
      {
        id: 'pr_seed_1',
        code: 'PR-2026-011',
        projectId: 'prj_seed_2',
        projectName: 'المرحلة الثانية — المباني المساندة',
        itemName: 'حديد تسليح سابك قطر 16 مم',
        inventoryItemId: 'inv_seed_1',
        quantity: 45,
        unit: 'طن',
        estimatedCost: 132750,
        stockAvailableQty: 14,
        stockWarningAck: true,
        requestedBy: 'م. طارق المنصور',
        status: 'pending_gm',
        notes: 'مطلوب لتعويض جدول الصب في المرحلة الثانية.',
        createdAt: now,
      },
      {
        id: 'pr_seed_2',
        code: 'PR-2026-010',
        projectId: 'prj_seed_1',
        projectName: 'مجمع المقر الإداري الرئيسي',
        itemName: 'أسمنت مقاوم للأملاح (كيس 50 كجم)',
        inventoryItemId: 'inv_seed_2',
        quantity: 300,
        unit: 'كيس',
        estimatedCost: 5700,
        stockAvailableQty: 640,
        stockWarningAck: true,
        requestedBy: 'م. طارق المنصور',
        status: 'ordered',
        notes: 'تغطية احتياطي الأسبوع القادم.',
        createdAt: now,
        decidedAt: now,
      },
    ],
    purchaseOrders: [
      {
        id: 'po_seed_1',
        poNumber: 'PO-2026-088',
        purchaseRequestId: 'pr_seed_2',
        supplierId: 'pty_seed_sup1',
        supplierName: 'شركة الإمداد الإنشائي الوطنية',
        projectName: 'مجمع المقر الإداري الرئيسي',
        itemSummary: 'أسمنت مقاوم للأملاح (كيس 50 كجم)',
        quantity: 300,
        unit: 'كيس',
        quotedAmount: 5700,
        status: 'approved',
        deliveryDate: '2026-12-16',
        notes: 'التسليم في البوابة الشمالية للموقع.',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'po_seed_2',
        poNumber: 'PO-2026-089',
        supplierId: 'pty_seed_sup1',
        supplierName: 'شركة الإمداد الإنشائي الوطنية',
        projectName: 'المرحلة الثانية — المباني المساندة',
        itemSummary: 'توريد عاجل: حديد تسليح 16 مم — دفعة تكميلية',
        quantity: 30,
        unit: 'طن',
        quotedAmount: 88500,
        status: 'rfq',
        deliveryDate: '2026-12-18',
        notes: 'يرجى تأكيد السعر وموعد التوريد عبر بوابة المورّد.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    parties: [
      {
        id: 'pty_seed_cli1',
        kind: 'client',
        name: 'أ. عبد الرحمن العيسى',
        organization: 'شركة التطوير العقاري الكبرى',
        phone: '+966 55 410 2200',
        email: 'projects@devcorp.sa',
        commercialReg: '1010998811',
        assignedProjectIds: ['prj_seed_1'],
        assignedProjectNames: ['مجمع المقر الإداري الرئيسي'],
        active: true,
        createdAt: now,
      },
      {
        id: 'pty_seed_con1',
        kind: 'consultant',
        name: 'د.م. ماجد الزهراني',
        organization: 'دار الخبراء للاستشارات الهندسية',
        phone: '+966 50 882 3100',
        email: 'supervision@dar-experts.sa',
        specialty: 'إشراف هندسي متكامل واعتماد جودة',
        assignedProjectIds: ['prj_seed_1', 'prj_seed_3'],
        assignedProjectNames: ['مجمع المقر الإداري الرئيسي', 'برج الأعمال التجاري'],
        active: true,
        createdAt: now,
      },
      {
        id: 'pty_seed_sup1',
        kind: 'supplier',
        name: 'م. وليد القحطاني',
        organization: 'شركة الإمداد الإنشائي الوطنية',
        phone: '+966 54 330 7700',
        email: 'orders@imdad-national.sa',
        commercialReg: '1010554422',
        specialty: 'حديد تسليح، خرسانة، ومواد بناء أساسية',
        active: true,
        createdAt: now,
      },
    ],
    ownerTargets: {
      annualNetProfitTarget: 18500000,
      monthlyOverheadTarget: 420000,
      minAcceptableMarginPct: 14,
      updatedAt: now,
    },
    sectorAssignments: {
      tnd_seed_1: 'commercial_buildings',
      tnd_seed_2: 'commercial_buildings',
      prj_seed_1: 'commercial_buildings',
      prj_seed_2: 'warehouses_industrial',
    },
    authorityChecklists: [],
    rateLibrary: [],
    tenderProfiles: {
      tnd_seed_1: {
        workNature: 'new_build',
        propertyType: 'commercial_buildings',
        finishGrade: 'standard',
        updatedAt: now,
      },
      tnd_seed_2: {
        workNature: 'new_build',
        propertyType: 'commercial_buildings',
        finishGrade: 'standard',
        updatedAt: now,
      },
    },
  };
}

export function readOpsStore(): OpsStore {
  const safePath = assertSafePath(OPS_STORE_PATH);
  if (!fs.existsSync(safePath)) {
    const initial = createInitialOpsStore();
    writeOpsStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<OpsStore>;
    const initial = createInitialOpsStore();
    return {
      boqItems: Array.isArray(parsed.boqItems) ? parsed.boqItems : initial.boqItems,
      priceMemory: Array.isArray(parsed.priceMemory) ? parsed.priceMemory : initial.priceMemory,
      tenderEvaluations: Array.isArray(parsed.tenderEvaluations)
        ? parsed.tenderEvaluations
        : initial.tenderEvaluations,
      dailyReports: Array.isArray(parsed.dailyReports) ? parsed.dailyReports : initial.dailyReports,
      changeOrders: Array.isArray(parsed.changeOrders) ? parsed.changeOrders : initial.changeOrders,
      handoverRequests: Array.isArray(parsed.handoverRequests)
        ? parsed.handoverRequests
        : initial.handoverRequests,
      inventoryItems: Array.isArray(parsed.inventoryItems)
        ? parsed.inventoryItems
        : initial.inventoryItems,
      purchaseRequests: Array.isArray(parsed.purchaseRequests)
        ? parsed.purchaseRequests
        : initial.purchaseRequests,
      purchaseOrders: Array.isArray(parsed.purchaseOrders)
        ? parsed.purchaseOrders
        : initial.purchaseOrders,
      parties: Array.isArray(parsed.parties) ? parsed.parties : initial.parties,
      ownerTargets: parsed.ownerTargets ?? initial.ownerTargets,
      sectorAssignments:
        parsed.sectorAssignments && typeof parsed.sectorAssignments === 'object'
          ? parsed.sectorAssignments
          : initial.sectorAssignments,
      authorityChecklists: Array.isArray(parsed.authorityChecklists)
        ? parsed.authorityChecklists
        : initial.authorityChecklists,
      rateLibrary: Array.isArray(parsed.rateLibrary)
        ? parsed.rateLibrary
        : initial.rateLibrary,
      tenderProfiles:
        parsed.tenderProfiles && typeof parsed.tenderProfiles === 'object'
          ? parsed.tenderProfiles
          : initial.tenderProfiles,
    };
  } catch {
    return createInitialOpsStore();
  }
}

export function writeOpsStore(store: OpsStore): void {
  const safePath = assertSafePath(OPS_STORE_PATH);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(safePath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
}

interface RegisterOpsDeps {
  requireAuth: (req: OpsAuthenticatedRequest, res: Response, next: NextFunction) => void;
  recordAuditEvent: (input: {
    category:
      | 'auth'
      | 'hr_access'
      | 'subcontractors'
      | 'approvals'
      | 'operations'
      | 'procurement'
      | 'projects_exec'
      | 'external_portal';
    severity?: 'info' | 'warning' | 'critical';
    actorName: string;
    actorUsername: string;
    actorRole: OpsAuthRole | 'system';
    action: string;
    details: string;
    ip?: string;
  }) => void;
  enqueueApproval: (input: {
    kind: 'purchase_request' | 'change_order';
    targetId: string;
    title: string;
    summary: string;
    requestedBy: string;
    amount?: number;
  }) => void;
}

function isInternalStaff(role: OpsAuthRole): boolean {
  return (
    role !== 'subcontractor' &&
    role !== 'client' &&
    role !== 'consultant' &&
    role !== 'supplier'
  );
}

function projectMatchesUser(
  user: OpsAuthUser,
  projectId?: string,
  projectName?: string
): boolean {
  const ids = user.assignedProjectIds ?? [];
  const names = user.assignedProjectNames ?? [];
  if (ids.length === 0 && names.length === 0) return false;
  if (projectId && ids.includes(projectId)) return true;
  if (projectName && names.includes(projectName)) return true;
  return false;
}

export function registerOpsRoutes(app: Express, deps: RegisterOpsDeps): void {
  const { requireAuth, recordAuditEvent, enqueueApproval } = deps;

  app.get('/api/ops/state', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const store = readOpsStore();

    if (user.role === 'subcontractor') {
      res.status(403).json({ error: 'غير مصرح لحساب مقاول الباطن بالوصول لبيانات التشغيل الداخلية.' });
      return;
    }

    if (user.role === 'client') {
      res.json({
        role: 'client',
        handoverRequests: store.handoverRequests.filter((h) =>
          projectMatchesUser(user, h.projectId, h.projectName)
        ),
        dailyReports: store.dailyReports
          .filter((r) => projectMatchesUser(user, r.projectId, r.projectName))
          .map((r) => ({
            id: r.id,
            projectId: r.projectId,
            projectName: r.projectName,
            reportDate: r.reportDate,
            weather: r.weather,
            workersCount: r.workersCount,
            workCompleted: r.workCompleted,
            locked: r.locked,
          })),
        changeOrders: store.changeOrders.filter(
          (c) => c.status === 'approved' && projectMatchesUser(user, c.projectId, c.projectName)
        ),
      });
      return;
    }

    if (user.role === 'consultant') {
      res.json({
        role: 'consultant',
        handoverRequests: store.handoverRequests.filter((h) =>
          projectMatchesUser(user, h.projectId, h.projectName)
        ),
        dailyReports: store.dailyReports.filter((r) =>
          projectMatchesUser(user, r.projectId, r.projectName)
        ),
        boqItems: store.boqItems
          .filter((b) => projectMatchesUser(user, b.projectId, undefined))
          .map((b) => ({
            id: b.id,
            projectId: b.projectId,
            code: b.code,
            description: b.description,
            category: b.category,
            unit: b.unit,
            estimatedQty: b.estimatedQty,
            actualQty: b.actualQty,
          })),
      });
      return;
    }

    if (user.role === 'supplier') {
      res.json({
        role: 'supplier',
        purchaseOrders: store.purchaseOrders.filter(
          (po) =>
            (user.partyId && po.supplierId === user.partyId) ||
            po.supplierName === user.name ||
            po.status === 'rfq'
        ),
      });
      return;
    }

    res.json({
      role: user.role,
      ...store,
    });
  });

  // -----------------------------------------------------------------------
  // BOQ, Unit Cost Analysis, Price Memory & Bid/No-Bid Evaluation
  // -----------------------------------------------------------------------
  app.post('/api/ops/boq', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (
      !isInternalStaff(user.role) ||
      (user.role !== 'general_manager' &&
        user.role !== 'tenders_director' &&
        user.role !== 'project_manager' &&
        user.role !== 'temp_specialist')
    ) {
      res.status(403).json({ error: 'إدارة جدول الكميات BOQ مقتصرة على التسعير والمشاريع والمدير العام.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(body.description, 2, 220) ||
      !isNonEmptyStr(body.unit, 1, 32) ||
      !VALID_BOQ_CATEGORIES.includes(body.category as BoqCategory)
    ) {
      res.status(400).json({ error: 'يرجى إدخال وصف البند والوحدة والتصنيف بشكل صحيح.' });
      return;
    }

    const store = readOpsStore();
    const now = new Date().toISOString();
    const existingId = isNonEmptyStr(body.id, 2, 80) ? body.id.trim() : undefined;

    const pricingMode =
      body.pricingMode === 'spec_pc_plus_install' || body.pricingMode === 'lump_sum'
        ? body.pricingMode
        : 'analyzed_unit';
    const rawSnapshot =
      body.analysisSnapshot && typeof body.analysisSnapshot === 'object'
        ? (body.analysisSnapshot as Record<string, unknown>)
        : undefined;

    const record: BoqItemRecord = {
      id: existingId ?? makeOpsId('boq'),
      tenderId: isNonEmptyStr(body.tenderId, 2, 80) ? body.tenderId.trim() : undefined,
      projectId: isNonEmptyStr(body.projectId, 2, 80) ? body.projectId.trim() : undefined,
      code: isNonEmptyStr(body.code, 1, 32)
        ? body.code.trim()
        : `BOQ-${store.boqItems.length + 1}`,
      description: body.description.trim(),
      category: body.category as BoqCategory,
      unit: body.unit.trim(),
      estimatedQty: Math.max(0, Number(body.estimatedQty) || 0),
      actualQty: Math.max(0, Number(body.actualQty) || 0),
      wastePct: Math.min(50, Math.max(0, Number(body.wastePct) || 0)),
      materialUnitCost: Math.max(0, Number(body.materialUnitCost) || 0),
      laborUnitCost: Math.max(0, Number(body.laborUnitCost) || 0),
      equipmentUnitCost: Math.max(0, Number(body.equipmentUnitCost) || 0),
      subcontractUnitCost: Math.max(0, Number(body.subcontractUnitCost) || 0),
      indirectPct: Math.min(60, Math.max(0, Number(body.indirectPct) || 0)),
      profitMarginPct: Math.min(80, Math.max(0, Number(body.profitMarginPct) || 0)),
      pricingMode,
      rateTemplateId: isNonEmptyStr(body.rateTemplateId, 2, 80)
        ? body.rateTemplateId.trim()
        : undefined,
      specSupplyRate: Math.max(0, Number(body.specSupplyRate) || 0),
      specSupplyWastePct: Math.min(50, Math.max(0, Number(body.specSupplyWastePct) || 0)),
      handlingPct: Math.min(40, Math.max(0, Number(body.handlingPct) || 0)),
      applyMarkupOnSpecSupply: Boolean(body.applyMarkupOnSpecSupply),
      lumpSumValue: Math.max(0, Number(body.lumpSumValue) || 0),
      siteLogisticsUnitCost: Math.max(0, Number(body.siteLogisticsUnitCost) || 0),
      riskPct: Math.min(50, Math.max(0, Number(body.riskPct) || 0)),
      analysisSnapshot: rawSnapshot
        ? {
            templateCode: isNonEmptyStr(rawSnapshot.templateCode, 1, 40)
              ? rawSnapshot.templateCode.trim()
              : undefined,
            templateTitle: isNonEmptyStr(rawSnapshot.templateTitle, 1, 200)
              ? rawSnapshot.templateTitle.trim()
              : undefined,
            scope: rawSnapshot.scope === 'central' || rawSnapshot.scope === 'sector'
              ? rawSnapshot.scope
              : undefined,
            executionMode:
              rawSnapshot.executionMode === 'own_crew' ||
              rawSnapshot.executionMode === 'subcontractor'
                ? rawSnapshot.executionMode
                : undefined,
            materialsDetail: isNonEmptyStr(rawSnapshot.materialsDetail, 1, 300)
              ? rawSnapshot.materialsDetail.trim()
              : undefined,
            siteLogisticsDetail: isNonEmptyStr(rawSnapshot.siteLogisticsDetail, 1, 300)
              ? rawSnapshot.siteLogisticsDetail.trim()
              : undefined,
            isPriced: typeof rawSnapshot.isPriced === 'boolean' ? rawSnapshot.isPriced : undefined,
          }
        : undefined,
      notes: isNonEmptyStr(body.notes, 1, 300) ? body.notes.trim() : undefined,
      updatedAt: now,
    };

    const idx = existingId ? store.boqItems.findIndex((i) => i.id === existingId) : -1;
    if (idx >= 0) {
      store.boqItems[idx] = record;
    } else {
      store.boqItems.unshift(record);
    }

    if (body.saveToMemory === true) {
      const memItem: PriceMemoryRecord = {
        id: makeOpsId('mem'),
        code: record.code,
        description: record.description,
        category: record.category,
        unit: record.unit,
        materialUnitCost: record.materialUnitCost,
        laborUnitCost: record.laborUnitCost,
        equipmentUnitCost: record.equipmentUnitCost,
        subcontractUnitCost: record.subcontractUnitCost,
        wastePct: record.wastePct,
        sourceRef: `مضاف بواسطة ${user.name}`,
        updatedAt: now,
      };
      store.priceMemory.unshift(memItem);
    }

    writeOpsStore(store);
    recordAuditEvent({
      category: 'operations',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: idx >= 0 ? 'تحديث بند في حصر الكميات BOQ' : 'إضافة بند تسعير BOQ جديد',
      details: `${record.code} · ${record.description} (${record.estimatedQty} ${record.unit})`,
      ip: req.ip,
    });
    res.status(idx >= 0 ? 200 : 201).json({ item: record, priceMemory: store.priceMemory });
  });

  app.delete('/api/ops/boq/:id', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const store = readOpsStore();
    store.boqItems = store.boqItems.filter((i) => i.id !== id);
    writeOpsStore(store);
    res.json({ deleted: true });
  });

  app.post('/api/ops/boq/batch', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (
      !isInternalStaff(user.role) ||
      (user.role !== 'general_manager' &&
        user.role !== 'tenders_director' &&
        user.role !== 'project_manager' &&
        user.role !== 'temp_specialist')
    ) {
      res.status(403).json({ error: 'إدارة جدول الكميات BOQ مقتصرة على التسعير والمشاريع والمدير العام.' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0 || rawItems.length > 60) {
      res.status(400).json({ error: 'يرجى إرسال قائمة صالحة من البنود (بين 1 و 60 بنداً).' });
      return;
    }

    const tenderId = isNonEmptyStr(body.tenderId, 2, 80) ? body.tenderId.trim() : undefined;
    const projectId = isNonEmptyStr(body.projectId, 2, 80) ? body.projectId.trim() : undefined;
    const sector = VALID_BUILDING_SECTORS.includes(body.sector as BuildingSector)
      ? (body.sector as BuildingSector)
      : undefined;
    const replaceExisting = body.replaceExisting === true;
    const saveToMemory = body.saveToMemory === true;

    const store = readOpsStore();
    const now = new Date().toISOString();

    if (replaceExisting && tenderId) {
      store.boqItems = store.boqItems.filter((i) => i.tenderId !== tenderId);
    } else if (replaceExisting && projectId) {
      store.boqItems = store.boqItems.filter((i) => i.projectId !== projectId);
    }

    if (sector && tenderId) {
      store.sectorAssignments[tenderId] = sector;
    } else if (sector && projectId) {
      store.sectorAssignments[projectId] = sector;
    }

    const inserted: BoqItemRecord[] = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      if (
        !isNonEmptyStr(item.description, 2, 220) ||
        !isNonEmptyStr(item.unit, 1, 32) ||
        !VALID_BOQ_CATEGORIES.includes(item.category as BoqCategory)
      ) {
        continue;
      }

      const itemPricingMode =
        item.pricingMode === 'spec_pc_plus_install' || item.pricingMode === 'lump_sum'
          ? item.pricingMode
          : 'analyzed_unit';
      const itemSnapshot =
        item.analysisSnapshot && typeof item.analysisSnapshot === 'object'
          ? (item.analysisSnapshot as Record<string, unknown>)
          : undefined;

      const rec: BoqItemRecord = {
        id: makeOpsId('boq'),
        tenderId: isNonEmptyStr(item.tenderId, 2, 80) ? item.tenderId.trim() : tenderId,
        projectId: isNonEmptyStr(item.projectId, 2, 80) ? item.projectId.trim() : projectId,
        code: isNonEmptyStr(item.code, 1, 32)
          ? item.code.trim()
          : `BOQ-${store.boqItems.length + inserted.length + 1}`,
        description: item.description.trim(),
        category: item.category as BoqCategory,
        unit: item.unit.trim(),
        estimatedQty: Math.max(0, Number(item.estimatedQty) || 0),
        actualQty: Math.max(0, Number(item.actualQty) || 0),
        wastePct: Math.min(50, Math.max(0, Number(item.wastePct) || 0)),
        materialUnitCost: Math.max(0, Number(item.materialUnitCost) || 0),
        laborUnitCost: Math.max(0, Number(item.laborUnitCost) || 0),
        equipmentUnitCost: Math.max(0, Number(item.equipmentUnitCost) || 0),
        subcontractUnitCost: Math.max(0, Number(item.subcontractUnitCost) || 0),
        indirectPct: Math.min(60, Math.max(0, Number(item.indirectPct) || 0)),
        profitMarginPct: Math.min(80, Math.max(0, Number(item.profitMarginPct) || 0)),
        pricingMode: itemPricingMode,
        rateTemplateId: isNonEmptyStr(item.rateTemplateId, 2, 80)
          ? item.rateTemplateId.trim()
          : undefined,
        specSupplyRate: Math.max(0, Number(item.specSupplyRate) || 0),
        specSupplyWastePct: Math.min(50, Math.max(0, Number(item.specSupplyWastePct) || 0)),
        handlingPct: Math.min(40, Math.max(0, Number(item.handlingPct) || 0)),
        applyMarkupOnSpecSupply: Boolean(item.applyMarkupOnSpecSupply),
        lumpSumValue: Math.max(0, Number(item.lumpSumValue) || 0),
        siteLogisticsUnitCost: Math.max(0, Number(item.siteLogisticsUnitCost) || 0),
        riskPct: Math.min(50, Math.max(0, Number(item.riskPct) || 0)),
        analysisSnapshot: itemSnapshot
          ? {
              templateCode: isNonEmptyStr(itemSnapshot.templateCode, 1, 40)
                ? itemSnapshot.templateCode.trim()
                : undefined,
              templateTitle: isNonEmptyStr(itemSnapshot.templateTitle, 1, 200)
                ? itemSnapshot.templateTitle.trim()
                : undefined,
              scope:
                itemSnapshot.scope === 'central' || itemSnapshot.scope === 'sector'
                  ? itemSnapshot.scope
                  : undefined,
              executionMode:
                itemSnapshot.executionMode === 'own_crew' ||
                itemSnapshot.executionMode === 'subcontractor'
                  ? itemSnapshot.executionMode
                  : undefined,
              materialsDetail: isNonEmptyStr(itemSnapshot.materialsDetail, 1, 300)
                ? itemSnapshot.materialsDetail.trim()
                : undefined,
              siteLogisticsDetail: isNonEmptyStr(itemSnapshot.siteLogisticsDetail, 1, 300)
                ? itemSnapshot.siteLogisticsDetail.trim()
                : undefined,
              isPriced: typeof itemSnapshot.isPriced === 'boolean' ? itemSnapshot.isPriced : undefined,
            }
          : undefined,
        notes: isNonEmptyStr(item.notes, 1, 300) ? item.notes.trim() : undefined,
        updatedAt: now,
      };
      inserted.push(rec);

      if (saveToMemory) {
        const existsInMemory = store.priceMemory.some(
          (m) => m.description === rec.description && m.unit === rec.unit
        );
        if (!existsInMemory) {
          store.priceMemory.unshift({
            id: makeOpsId('mem'),
            code: rec.code,
            description: rec.description,
            category: rec.category,
            unit: rec.unit,
            materialUnitCost: rec.materialUnitCost,
            laborUnitCost: rec.laborUnitCost,
            equipmentUnitCost: rec.equipmentUnitCost,
            subcontractUnitCost: rec.subcontractUnitCost,
            wastePct: rec.wastePct,
            sourceRef: `حصر تخصصي بواسطة ${user.name}`,
            updatedAt: now,
          });
        }
      }
    }

    store.boqItems = [...inserted, ...store.boqItems];
    writeOpsStore(store);

    recordAuditEvent({
      category: 'operations',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'اعتماد حزمة حصر هندسي للكميات BOQ',
      details: `تم إدراج ${inserted.length} بنداً${sector ? ` (${sector})` : ''}`,
      ip: req.ip,
    });

    res.status(201).json({
      insertedCount: inserted.length,
      items: inserted,
      priceMemory: store.priceMemory,
      sectorAssignments: store.sectorAssignments,
    });
  });

  app.post('/api/ops/authority/init', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const tenderId = isNonEmptyStr(body.tenderId, 2, 80) ? body.tenderId.trim() : undefined;
    const projectId = isNonEmptyStr(body.projectId, 2, 80) ? body.projectId.trim() : undefined;
    const sector = body.sector as BuildingSector;
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if ((!tenderId && !projectId) || !VALID_BUILDING_SECTORS.includes(sector)) {
      res.status(400).json({ error: 'معرف المشروع/المناقصة وتخصص البناء مطلوبان.' });
      return;
    }

    const store = readOpsStore();
    const now = new Date().toISOString();
    const targetKey = tenderId ?? projectId!;
    store.sectorAssignments[targetKey] = sector;

    // Replace checklist items for that target+previous seed so switching building sector stays clean
    if (tenderId) {
      store.authorityChecklists = store.authorityChecklists.filter((a) => a.tenderId !== tenderId);
    } else if (projectId) {
      store.authorityChecklists = store.authorityChecklists.filter((a) => a.projectId !== projectId);
    }

    const created: AuthorityComplianceRecord[] = [];
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const item = raw as Record<string, unknown>;
      if (!isNonEmptyStr(item.authorityName, 2, 120) || !isNonEmptyStr(item.requirementTitle, 2, 220)) {
        continue;
      }
      const stage =
        item.stage === 'before_start' || item.stage === 'during_execution' || item.stage === 'before_handover'
          ? item.stage
          : 'before_start';
      const status =
        item.status === 'pending' ||
        item.status === 'submitted' ||
        item.status === 'approved' ||
        item.status === 'not_applicable'
          ? item.status
          : 'pending';
      created.push({
        id: makeOpsId('authreq'),
        tenderId,
        projectId,
        sector,
        authorityName: item.authorityName.trim(),
        requirementTitle: item.requirementTitle.trim(),
        stage,
        mandatory: item.mandatory !== false,
        estimatedFee: Math.max(0, Number(item.estimatedFee) || 0),
        status,
        referenceNo: isNonEmptyStr(item.referenceNo, 1, 60) ? item.referenceNo.trim() : undefined,
        includedInBoq: Boolean(item.includedInBoq),
        notes: isNonEmptyStr(item.notes, 1, 300) ? item.notes.trim() : undefined,
        updatedAt: now,
      });
    }

    store.authorityChecklists = [...created, ...store.authorityChecklists];
    writeOpsStore(store);

    res.json({
      sectorAssignments: store.sectorAssignments,
      items: created,
    });
  });

  app.post('/api/ops/authority/item', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const existingId = isNonEmptyStr(body.id, 2, 80) ? body.id.trim() : undefined;
    const store = readOpsStore();
    const now = new Date().toISOString();

    if (existingId) {
      const idx = store.authorityChecklists.findIndex((a) => a.id === existingId);
      if (idx < 0) {
        res.status(404).json({ error: 'المتطلب غير موجود.' });
        return;
      }
      const cur = store.authorityChecklists[idx];
      const nextStatus =
        body.status === 'pending' ||
        body.status === 'submitted' ||
        body.status === 'approved' ||
        body.status === 'not_applicable'
          ? body.status
          : cur.status;
      store.authorityChecklists[idx] = {
        ...cur,
        status: nextStatus,
        estimatedFee:
          body.estimatedFee !== undefined ? Math.max(0, Number(body.estimatedFee) || 0) : cur.estimatedFee,
        referenceNo:
          typeof body.referenceNo === 'string' ? body.referenceNo.trim() || undefined : cur.referenceNo,
        includedInBoq:
          body.includedInBoq !== undefined ? Boolean(body.includedInBoq) : cur.includedInBoq,
        notes: typeof body.notes === 'string' ? body.notes.trim() || undefined : cur.notes,
        updatedAt: now,
      };
      writeOpsStore(store);
      res.json({ item: store.authorityChecklists[idx] });
      return;
    }

    const sector = VALID_BUILDING_SECTORS.includes(body.sector as BuildingSector)
      ? (body.sector as BuildingSector)
      : 'residential_villas';
    if (!isNonEmptyStr(body.authorityName, 2, 120) || !isNonEmptyStr(body.requirementTitle, 2, 220)) {
      res.status(400).json({ error: 'يرجى تحديد الجهة الحكومية واسم المتطلب.' });
      return;
    }
    const stage =
      body.stage === 'before_start' || body.stage === 'during_execution' || body.stage === 'before_handover'
        ? body.stage
        : 'before_start';

    const item: AuthorityComplianceRecord = {
      id: makeOpsId('authreq'),
      tenderId: isNonEmptyStr(body.tenderId, 2, 80) ? body.tenderId.trim() : undefined,
      projectId: isNonEmptyStr(body.projectId, 2, 80) ? body.projectId.trim() : undefined,
      sector,
      authorityName: body.authorityName.trim(),
      requirementTitle: body.requirementTitle.trim(),
      stage,
      mandatory: body.mandatory !== false,
      estimatedFee: Math.max(0, Number(body.estimatedFee) || 0),
      status: 'pending',
      referenceNo: isNonEmptyStr(body.referenceNo, 1, 60) ? body.referenceNo.trim() : undefined,
      includedInBoq: Boolean(body.includedInBoq),
      notes: isNonEmptyStr(body.notes, 1, 300) ? body.notes.trim() : undefined,
      updatedAt: now,
    };
    store.authorityChecklists.unshift(item);
    writeOpsStore(store);
    res.status(201).json({ item });
  });

  app.post('/api/ops/boq/copy-tender-to-project', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const { tenderId, projectId } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(tenderId, 2, 80) || !isNonEmptyStr(projectId, 2, 80)) {
      res.status(400).json({ error: 'بيانات المناقصة والمشروع غير مكتملة.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const tId = tenderId.trim();
    const pId = projectId.trim();

    const sourceItems = store.boqItems.filter((i) => i.tenderId === tId);
    const copied = sourceItems.map((src) => ({
      ...src,
      id: makeOpsId('boq'),
      tenderId: undefined,
      projectId: pId,
      actualQty: 0,
      updatedAt: now,
    }));
    store.boqItems = [...copied, ...store.boqItems];

    if (store.sectorAssignments[tId]) {
      store.sectorAssignments[pId] = store.sectorAssignments[tId];
    }
    if (store.tenderProfiles[tId]) {
      store.tenderProfiles[pId] = { ...store.tenderProfiles[tId], updatedAt: now };
    }
    const authSrc = store.authorityChecklists.filter((a) => a.tenderId === tId);
    const copiedAuth = authSrc.map((a) => ({
      ...a,
      id: makeOpsId('authreq'),
      tenderId: undefined,
      projectId: pId,
      updatedAt: now,
    }));
    store.authorityChecklists = [...copiedAuth, ...store.authorityChecklists];

    writeOpsStore(store);
    res.json({ copiedCount: copied.length, copiedAuthorityCount: copiedAuth.length, items: copied });
  });

  // -----------------------------------------------------------------------
  // Company Central & Project-Type Rate Analysis Library + Tender Profile
  // -----------------------------------------------------------------------
  const sanitizeCostLines = (raw: unknown, prefix: string): RateAnalysisCostLineRecord[] => {
    if (!Array.isArray(raw)) return [];
    const out: RateAnalysisCostLineRecord[] = [];
    raw.slice(0, 20).forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      if (!isNonEmptyStr(obj.name, 1, 160)) return;
      out.push({
        id: isNonEmptyStr(obj.id, 1, 60) ? obj.id.trim() : makeOpsId(`${prefix}_${idx}`),
        name: obj.name.trim(),
        costPerUnit: Math.max(0, Number(obj.costPerUnit) || 0),
      });
    });
    return out;
  };

  const sanitizeMaterialLines = (raw: unknown): RateAnalysisMaterialLineRecord[] => {
    if (!Array.isArray(raw)) return [];
    const out: RateAnalysisMaterialLineRecord[] = [];
    raw.slice(0, 25).forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const obj = entry as Record<string, unknown>;
      if (!isNonEmptyStr(obj.name, 1, 160)) return;
      const grade =
        obj.qualityGrade === 'economy' || obj.qualityGrade === 'high' ? obj.qualityGrade : 'standard';
      out.push({
        id: isNonEmptyStr(obj.id, 1, 60) ? obj.id.trim() : makeOpsId(`mat_${idx}`),
        name: obj.name.trim(),
        unit: isNonEmptyStr(obj.unit, 1, 32) ? obj.unit.trim() : 'وحدة',
        qualityGrade: grade,
        qtyPerUnit: Math.max(0, Number(obj.qtyPerUnit) || 0),
        unitRate: Math.max(0, Number(obj.unitRate) || 0),
        wastePct: Math.min(50, Math.max(0, Number(obj.wastePct) || 0)),
        reuseCycles: Math.max(1, Math.min(50, Math.round(Number(obj.reuseCycles) || 1))),
      });
    });
    return out;
  };

  const sanitizeRateTemplate = (
    body: Record<string, unknown>,
    now: string,
    fallbackId?: string
  ): RateAnalysisRecord | null => {
    if (
      !isNonEmptyStr(body.title, 2, 220) ||
      !isNonEmptyStr(body.unit, 1, 32) ||
      !VALID_BOQ_CATEGORIES.includes(body.category as BoqCategory)
    ) {
      return null;
    }
    const scope = body.scope === 'central' ? 'central' : 'sector';
    const workNature =
      body.workNature === 'all' || VALID_WORK_NATURES.includes(body.workNature as WorkNature)
        ? (body.workNature as WorkNature | 'all')
        : 'all';
    const propertyType =
      body.propertyType === 'all' ||
      VALID_BUILDING_SECTORS.includes(body.propertyType as BuildingSector)
        ? (body.propertyType as BuildingSector | 'all')
        : 'all';
    const pricingMode =
      body.pricingMode === 'spec_pc_plus_install' || body.pricingMode === 'lump_sum'
        ? body.pricingMode
        : 'analyzed_unit';
    const qualityGrade =
      body.qualityGrade === 'economy' || body.qualityGrade === 'high'
        ? body.qualityGrade
        : 'standard';

    return {
      id: isNonEmptyStr(body.id, 2, 80) ? body.id.trim() : fallbackId ?? makeOpsId('tpl'),
      code: isNonEmptyStr(body.code, 1, 32) ? body.code.trim() : `RATE-${Date.now().toString().slice(-4)}`,
      title: body.title.trim(),
      category: body.category as BoqCategory,
      unit: body.unit.trim(),
      scope,
      workNature: scope === 'central' ? 'all' : workNature,
      propertyType: scope === 'central' ? 'all' : propertyType,
      pricingMode,
      qualityGrade,
      materialLines: sanitizeMaterialLines(body.materialLines),
      executionMode: body.executionMode === 'subcontractor' ? 'subcontractor' : 'own_crew',
      laborLines: sanitizeCostLines(body.laborLines, 'lab'),
      subcontractorUnitCost: Math.max(0, Number(body.subcontractorUnitCost) || 0),
      subcontractorNote: isNonEmptyStr(body.subcontractorNote, 1, 200)
        ? body.subcontractorNote.trim()
        : undefined,
      equipmentLines: sanitizeCostLines(body.equipmentLines, 'eqp'),
      siteIndirectItems: sanitizeCostLines(body.siteIndirectItems, 'log'),
      defaultSpecSupplyRate: Math.max(0, Number(body.defaultSpecSupplyRate) || 0),
      specSupplyWastePct: Math.min(50, Math.max(0, Number(body.specSupplyWastePct) || 0)),
      applyMarkupOnSpecSupply: Boolean(body.applyMarkupOnSpecSupply),
      specHandlingPct: Math.min(40, Math.max(0, Number(body.specHandlingPct) || 0)),
      generalOverheadPct: Math.min(60, Math.max(0, Number(body.generalOverheadPct) || 0)),
      riskPct: Math.min(50, Math.max(0, Number(body.riskPct) || 0)),
      profitMarginPct: Math.min(80, Math.max(0, Number(body.profitMarginPct) || 0)),
      notes: isNonEmptyStr(body.notes, 1, 300) ? body.notes.trim() : undefined,
      updatedAt: now,
    };
  };

  app.post('/api/ops/rate-library', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (
      !isInternalStaff(user.role) ||
      (user.role !== 'general_manager' && user.role !== 'tenders_director')
    ) {
      res.status(403).json({
        error: 'تعديل مكتبة تحليل الأسعار مقتصر على المدير العام ومدير التسعير والمناقصات.',
      });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const now = new Date().toISOString();
    const record = sanitizeRateTemplate(body, now);
    if (!record) {
      res.status(400).json({ error: 'يرجى إدخال اسم البند ووحدة القياس والتصنيف بشكل صحيح.' });
      return;
    }

    const store = readOpsStore();
    const idx = store.rateLibrary.findIndex((t) => t.id === record.id);
    if (idx >= 0) {
      store.rateLibrary[idx] = record;
    } else {
      store.rateLibrary.unshift(record);
    }

    writeOpsStore(store);
    recordAuditEvent({
      category: 'operations',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: idx >= 0 ? 'تحديث تحليل سعر بند بالمكتبة' : 'إضافة تحليل سعر بند جديد',
      details: `${record.code} · ${record.title} (${record.scope === 'central' ? 'مركزي' : record.propertyType})`,
      ip: req.ip,
    });
    res.status(idx >= 0 ? 200 : 201).json({ template: record, rateLibrary: store.rateLibrary });
  });

  app.delete('/api/ops/rate-library/:id', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (
      !isInternalStaff(user.role) ||
      (user.role !== 'general_manager' && user.role !== 'tenders_director')
    ) {
      res.status(403).json({ error: 'غير مصرح بحذف بنود المكتبة.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const store = readOpsStore();
    store.rateLibrary = store.rateLibrary.filter((t) => t.id !== id);
    writeOpsStore(store);
    res.json({ deleted: true, rateLibrary: store.rateLibrary });
  });

  app.post('/api/ops/rate-library/seed-skeleton', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (
      !isInternalStaff(user.role) ||
      (user.role !== 'general_manager' && user.role !== 'tenders_director')
    ) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const rawTemplates = Array.isArray(body.templates) ? body.templates : [];
    const overwriteIds = body.overwriteSample === true;
    const now = new Date().toISOString();
    const store = readOpsStore();

    let added = 0;
    let updated = 0;
    for (const raw of rawTemplates.slice(0, 60)) {
      if (!raw || typeof raw !== 'object') continue;
      const sanitized = sanitizeRateTemplate(raw as Record<string, unknown>, now);
      if (!sanitized) continue;
      const idx = store.rateLibrary.findIndex(
        (t) => t.id === sanitized.id || t.code === sanitized.code
      );
      if (idx < 0) {
        store.rateLibrary.push(sanitized);
        added += 1;
      } else if (overwriteIds) {
        store.rateLibrary[idx] = { ...sanitized, id: store.rateLibrary[idx].id };
        updated += 1;
      }
    }

    writeOpsStore(store);
    res.status(201).json({ added, updated, rateLibrary: store.rateLibrary });
  });

  app.post('/api/ops/tender-profile', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const targetId = isNonEmptyStr(body.targetId, 2, 80) ? body.targetId.trim() : '';
    const workNature = VALID_WORK_NATURES.includes(body.workNature as WorkNature)
      ? (body.workNature as WorkNature)
      : null;
    const propertyType = VALID_BUILDING_SECTORS.includes(body.propertyType as BuildingSector)
      ? (body.propertyType as BuildingSector)
      : null;

    if (!targetId || !workNature || !propertyType) {
      res.status(400).json({ error: 'معرف المناقصة ونوع العمل ونوع العقار مطلوبون.' });
      return;
    }

    const store = readOpsStore();
    const profile: TenderProfileRecord = {
      workNature,
      propertyType,
      location: isNonEmptyStr(body.location, 1, 120) ? body.location.trim() : undefined,
      durationDays: body.durationDays ? Math.max(1, Number(body.durationDays) || 180) : undefined,
      finishGrade:
        body.finishGrade === 'economy' || body.finishGrade === 'luxury'
          ? body.finishGrade
          : 'standard',
      updatedAt: new Date().toISOString(),
    };
    store.tenderProfiles[targetId] = profile;
    store.sectorAssignments[targetId] = propertyType;
    writeOpsStore(store);
    res.json({ targetId, profile, tenderProfiles: store.tenderProfiles, sectorAssignments: store.sectorAssignments });
  });

  app.post('/api/ops/tender-eval', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(body.tenderId, 2, 80)) {
      res.status(400).json({ error: 'معرف المناقصة مطلوب.' });
      return;
    }
    const store = readOpsStore();
    const margin = Number(body.estimatedMarginPct) || 0;
    const cap = Math.min(100, Math.max(0, Number(body.capacityScore) || 70));
    const clientScore = Math.min(100, Math.max(0, Number(body.clientRatingScore) || 75));
    const rec: 'go' | 'caution' | 'no_go' =
      margin >= 14 && cap >= 65 && clientScore >= 65
        ? 'go'
        : margin >= 8 && cap >= 45
          ? 'caution'
          : 'no_go';
    const evalRec: TenderEvaluationRecord = {
      tenderId: body.tenderId.trim(),
      estimatedMarginPct: margin,
      liquidityRequired: Math.max(0, Number(body.liquidityRequired) || 0),
      capacityScore: cap,
      clientRatingScore: clientScore,
      recommendation: rec,
      notes: isNonEmptyStr(body.notes, 1, 400) ? body.notes.trim() : '',
      updatedAt: new Date().toISOString(),
    };
    const idx = store.tenderEvaluations.findIndex((e) => e.tenderId === evalRec.tenderId);
    if (idx >= 0) store.tenderEvaluations[idx] = evalRec;
    else store.tenderEvaluations.unshift(evalRec);
    writeOpsStore(store);
    res.json({ evaluation: evalRec });
  });

  // -----------------------------------------------------------------------
  // Daily Site Reports (Immutable after submission + Revision Trail)
  // -----------------------------------------------------------------------
  app.post('/api/ops/daily-reports', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'إرسال التقارير اليومية للموقع مقتصر على كوادر الشركة.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(body.projectId, 2, 80) ||
      !isNonEmptyStr(body.projectName, 2, 160) ||
      !isNonEmptyStr(body.workCompleted, 3, 600)
    ) {
      res.status(400).json({ error: 'يرجى تحديد المشروع ووصف الأعمال المنجزة.' });
      return;
    }

    const store = readOpsStore();
    const now = new Date().toISOString();
    const report: DailySiteReportRecord = {
      id: makeOpsId('drp'),
      projectId: body.projectId.trim(),
      projectName: body.projectName.trim(),
      reportDate: isNonEmptyStr(body.reportDate, 4, 32)
        ? body.reportDate.trim()
        : now.slice(0, 10),
      weather: isNonEmptyStr(body.weather, 1, 60) ? body.weather.trim() : 'صحو',
      workersCount: Math.max(0, Number(body.workersCount) || 0),
      equipmentSummary: isNonEmptyStr(body.equipmentSummary, 1, 200)
        ? body.equipmentSummary.trim()
        : 'معدات الموقع الأساسية',
      workCompleted: body.workCompleted.trim(),
      challenges: isNonEmptyStr(body.challenges, 1, 300)
        ? body.challenges.trim()
        : 'لا توجد عوائق مسجلة',
      authorName: user.name,
      authorRole: user.role,
      locked: true,
      revisionHistory: [],
      createdAt: now,
      updatedAt: now,
    };
    store.dailyReports.unshift(report);
    writeOpsStore(store);
    recordAuditEvent({
      category: 'projects_exec',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'اعتماد وإقفال تقرير يومي للموقع',
      details: `${report.projectName} · ${report.reportDate} · عمالة: ${report.workersCount}`,
      ip: req.ip,
    });
    res.status(201).json({ report });
  });

  app.post('/api/ops/daily-reports/:id/amend', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const { note } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(note, 3, 400)) {
      res.status(400).json({ error: 'يرجى كتابة نص الاستدراك الرسمي بوضوح.' });
      return;
    }
    const store = readOpsStore();
    const idx = store.dailyReports.findIndex((r) => r.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'التقرير غير موجود.' });
      return;
    }
    const now = new Date().toISOString();
    store.dailyReports[idx] = {
      ...store.dailyReports[idx],
      revisionHistory: [
        ...store.dailyReports[idx].revisionHistory,
        { revisedAt: now, revisedBy: user.name, note: note.trim() },
      ],
      updatedAt: now,
    };
    writeOpsStore(store);
    recordAuditEvent({
      category: 'projects_exec',
      severity: 'warning',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'إرفاق استدراك رسمي على تقرير موقع مقفل',
      details: `${store.dailyReports[idx].projectName} (${store.dailyReports[idx].reportDate}): ${note.trim()}`,
      ip: req.ip,
    });
    res.json({ report: store.dailyReports[idx] });
  });

  // -----------------------------------------------------------------------
  // Change Orders (أوامر التغيير)
  // -----------------------------------------------------------------------
  app.post('/api/ops/change-orders', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(body.projectId, 2, 80) ||
      !isNonEmptyStr(body.projectName, 2, 160) ||
      !isNonEmptyStr(body.title, 2, 160)
    ) {
      res.status(400).json({ error: 'يرجى إدخال المشروع وعنوان أمر التغيير.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const costDelta = Number(body.costDelta) || 0;
    const scheduleDeltaDays = Number(body.scheduleDeltaDays) || 0;
    const isGmAuto = user.role === 'general_manager';
    const co: ChangeOrderRecord = {
      id: makeOpsId('co'),
      projectId: body.projectId.trim(),
      projectName: body.projectName.trim(),
      code: isNonEmptyStr(body.code, 2, 24) ? body.code.trim() : `VO-${store.changeOrders.length + 1}`,
      title: body.title.trim(),
      reason: isNonEmptyStr(body.reason, 2, 400) ? body.reason.trim() : 'طلب تعديل هندسي معتمد',
      costDelta,
      scheduleDeltaDays,
      status: isGmAuto ? 'approved' : 'pending_gm',
      requestedBy: user.name,
      approvedBy: isGmAuto ? user.name : undefined,
      createdAt: now,
      decidedAt: isGmAuto ? now : undefined,
    };
    store.changeOrders.unshift(co);
    writeOpsStore(store);

    if (!isGmAuto) {
      enqueueApproval({
        kind: 'change_order',
        targetId: co.id,
        title: `أمر تغيير ${co.code}: ${co.title}`,
        summary: `المشروع: ${co.projectName} · أثر زمني: ${co.scheduleDeltaDays} يوم · السبب: ${co.reason}`,
        requestedBy: user.name,
        amount: co.costDelta,
      });
    }

    recordAuditEvent({
      category: 'projects_exec',
      severity: Math.abs(costDelta) >= 100000 ? 'warning' : 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: isGmAuto ? 'إصدار واعتماد أمر تغيير فوري' : 'رفع أمر تغيير للمالك باللوحة',
      details: `${co.code} · ${co.projectName} · الأثر المالي: ${co.costDelta}`,
      ip: req.ip,
    });
    res.status(201).json({ changeOrder: co, pendingApproval: !isGmAuto });
  });

  // -----------------------------------------------------------------------
  // Handover & Consultant Inspection Requests (الاستلام والضمان)
  // -----------------------------------------------------------------------
  app.post('/api/ops/handover', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'إنشاء طلبات الفحص والاستلام مقتصر على كوادر الشركة.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const validKinds = ['inspection', 'initial_handover', 'final_handover'];
    if (
      !isNonEmptyStr(body.projectId, 2, 80) ||
      !isNonEmptyStr(body.projectName, 2, 160) ||
      !isNonEmptyStr(body.title, 2, 160) ||
      !validKinds.includes(body.kind as string)
    ) {
      res.status(400).json({ error: 'بيانات طلب الاستلام أو الفحص غير مكتملة.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const record: HandoverRequestRecord = {
      id: makeOpsId('hnd'),
      projectId: body.projectId.trim(),
      projectName: body.projectName.trim(),
      kind: body.kind as HandoverRequestRecord['kind'],
      title: body.title.trim(),
      scopeSummary: isNonEmptyStr(body.scopeSummary, 2, 400)
        ? body.scopeSummary.trim()
        : 'الأعمال جاهزة للفحص الاستشاري.',
      requestedBy: user.name,
      consultantName: isNonEmptyStr(body.consultantName, 2, 120)
        ? body.consultantName.trim()
        : undefined,
      status: 'pending',
      warrantyMonths: Number(body.warrantyMonths) > 0 ? Number(body.warrantyMonths) : 12,
      createdAt: now,
    };
    store.handoverRequests.unshift(record);
    writeOpsStore(store);
    recordAuditEvent({
      category: 'projects_exec',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'توجيه طلب فحص/استلام للاستشاري',
      details: `${record.projectName} · ${record.title}`,
      ip: req.ip,
    });
    res.status(201).json({ handoverRequest: record });
  });

  app.post('/api/ops/handover/:id/decide', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (user.role !== 'consultant' && user.role !== 'general_manager') {
      res.status(403).json({ error: 'البت في محاضر الفحص والاستلام مقتصر على الاستشاري أو المالك.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const { decision, consultantNotes, warrantyMonths } = req.body as Record<string, unknown>;
    if (
      decision !== 'approved' &&
      decision !== 'modifications_required' &&
      decision !== 'rejected'
    ) {
      res.status(400).json({ error: 'حالة الاعتماد غير صالحة.' });
      return;
    }
    const store = readOpsStore();
    const idx = store.handoverRequests.findIndex((h) => h.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'الطلب غير موجود.' });
      return;
    }
    const target = store.handoverRequests[idx];
    if (user.role === 'consultant' && !projectMatchesUser(user, target.projectId, target.projectName)) {
      res.status(403).json({ error: 'هذا المشروع خارج نطاق المشاريع المسندة لحساب الاستشاري.' });
      return;
    }
    const now = new Date();
    const months = Math.max(0, Number(warrantyMonths) || target.warrantyMonths || 12);
    let warrantyEndDate = target.warrantyEndDate;
    if (decision === 'approved' && (target.kind === 'initial_handover' || target.kind === 'final_handover')) {
      const end = new Date(now.getTime());
      end.setMonth(end.getMonth() + months);
      warrantyEndDate = end.toISOString().slice(0, 10);
    }

    store.handoverRequests[idx] = {
      ...target,
      status: decision,
      consultantName: user.name,
      consultantNotes: isNonEmptyStr(consultantNotes, 1, 400)
        ? consultantNotes.trim()
        : decision === 'approved'
          ? 'معتمد ومطابق للمواصفات'
          : 'مرفوض / يتطلب استكمال ملاحظات',
      warrantyMonths: months,
      warrantyEndDate,
      decidedAt: now.toISOString(),
    };
    writeOpsStore(store);
    recordAuditEvent({
      category: user.role === 'consultant' ? 'external_portal' : 'projects_exec',
      severity: decision === 'approved' ? 'info' : 'warning',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action:
        decision === 'approved'
          ? 'اعتماد طلب فحص/استلام هندسي'
          : 'تسجيل ملاحظات/رفض على طلب الاستلام',
      details: `${target.projectName} · ${target.title}`,
      ip: req.ip,
    });
    res.json({ handoverRequest: store.handoverRequests[idx] });
  });

  // -----------------------------------------------------------------------
  // Inventory, QR Tags, Purchase Requests (with Stock Check) & Purchase Orders
  // -----------------------------------------------------------------------
  app.post('/api/ops/inventory', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'إدارة المخازن مقتصرة على كوادر الشركة.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(body.name, 2, 160) || !isNonEmptyStr(body.unit, 1, 32)) {
      res.status(400).json({ error: 'يرجى إدخال اسم الصنف ووحدة القياس.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const existingId = isNonEmptyStr(body.id, 2, 80) ? body.id.trim() : undefined;
    const seq = store.inventoryItems.length + 101;
    const item: InventoryItemRecord = {
      id: existingId ?? makeOpsId('inv'),
      sku: isNonEmptyStr(body.sku, 2, 32) ? body.sku.trim() : `MAT-${seq}`,
      qrTag: isNonEmptyStr(body.qrTag, 3, 40) ? body.qrTag.trim() : `QR-MAT-${seq}`,
      name: body.name.trim(),
      category: isNonEmptyStr(body.category, 2, 80) ? body.category.trim() : 'مواد عامة',
      unit: body.unit.trim(),
      quantity: Math.max(0, Number(body.quantity) || 0),
      minThreshold: Math.max(0, Number(body.minThreshold) || 0),
      unitCost: Math.max(0, Number(body.unitCost) || 0),
      location: isNonEmptyStr(body.location, 2, 120) ? body.location.trim() : 'المستودع المركزي',
      updatedAt: now,
    };
    const idx = existingId ? store.inventoryItems.findIndex((i) => i.id === existingId) : -1;
    if (idx >= 0) store.inventoryItems[idx] = item;
    else store.inventoryItems.unshift(item);
    writeOpsStore(store);
    res.status(idx >= 0 ? 200 : 201).json({ item });
  });

  app.post('/api/ops/inventory/:id/issue', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'صرف المخزون مقتصر على كوادر الشركة.' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const qty = Math.max(0, Number((req.body as Record<string, unknown>).quantity) || 0);
    const projectName = isNonEmptyStr((req.body as Record<string, unknown>).projectName, 2, 160)
      ? String((req.body as Record<string, unknown>).projectName).trim()
      : 'مشروع داخلي';
    const store = readOpsStore();
    const idx = store.inventoryItems.findIndex((i) => i.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'الصنف غير موجود بالمخزن.' });
      return;
    }
    if (qty <= 0 || qty > store.inventoryItems[idx].quantity) {
      res.status(400).json({ error: 'الكمية المطلوبة للصرف غير متوفرة أو غير صالحة.' });
      return;
    }
    store.inventoryItems[idx] = {
      ...store.inventoryItems[idx],
      quantity: store.inventoryItems[idx].quantity - qty,
      updatedAt: new Date().toISOString(),
    };
    writeOpsStore(store);
    recordAuditEvent({
      category: 'procurement',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'صرف مواد من المخزن لموقع عمل',
      details: `${store.inventoryItems[idx].name} · كمية ${qty} ${store.inventoryItems[idx].unit} إلى ${projectName}`,
      ip: req.ip,
    });
    res.json({ item: store.inventoryItems[idx] });
  });

  app.post('/api/ops/purchase-requests', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const qty = Number(body.quantity) || 0;
    const estimatedCost = Number(body.estimatedCost) || 0;
    if (
      !isNonEmptyStr(body.projectName, 2, 160) ||
      !isNonEmptyStr(body.itemName, 2, 160) ||
      qty <= 0 ||
      estimatedCost < 0
    ) {
      res.status(400).json({ error: 'يرجى تحديد المشروع، الصنف، والكمية المطلوبة.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const matchedInv = store.inventoryItems.find(
      (i) =>
        (isNonEmptyStr(body.inventoryItemId, 2, 80) && i.id === String(body.inventoryItemId).trim()) ||
        i.name.trim() === String(body.itemName).trim()
    );
    const stockAvailableQty = matchedInv ? matchedInv.quantity : 0;
    const fulfillFromStock = body.fulfillFromStock === true && matchedInv && matchedInv.quantity >= qty;

    if (fulfillFromStock && matchedInv) {
      const invIdx = store.inventoryItems.findIndex((i) => i.id === matchedInv.id);
      store.inventoryItems[invIdx] = {
        ...matchedInv,
        quantity: matchedInv.quantity - qty,
        updatedAt: now,
      };
    }

    const needsGmApproval =
      !fulfillFromStock && user.role !== 'general_manager' && estimatedCost > (user.approvalLimit || 0);
    const autoOrdered = !fulfillFromStock && !needsGmApproval;

    const pr: PurchaseRequestRecord = {
      id: makeOpsId('pr'),
      code: `PR-${new Date().getFullYear()}-${String(store.purchaseRequests.length + 12).padStart(3, '0')}`,
      projectId: isNonEmptyStr(body.projectId, 2, 80) ? body.projectId.trim() : undefined,
      projectName: body.projectName.trim(),
      itemName: body.itemName.trim(),
      inventoryItemId: matchedInv?.id,
      quantity: qty,
      unit: isNonEmptyStr(body.unit, 1, 32) ? body.unit.trim() : matchedInv?.unit || 'وحدة',
      estimatedCost: Math.round(estimatedCost),
      stockAvailableQty,
      stockWarningAck: Boolean(body.stockWarningAck),
      requestedBy: user.name,
      status: fulfillFromStock
        ? 'fulfilled_from_stock'
        : needsGmApproval
          ? 'pending_gm'
          : 'ordered',
      notes: isNonEmptyStr(body.notes, 1, 300) ? body.notes.trim() : undefined,
      createdAt: now,
      decidedAt: needsGmApproval ? undefined : now,
    };
    store.purchaseRequests.unshift(pr);

    let createdPo: PurchaseOrderRecord | undefined;
    if (autoOrdered) {
      const supplier = store.parties.find((p) => p.kind === 'supplier');
      createdPo = {
        id: makeOpsId('po'),
        poNumber: `PO-${new Date().getFullYear()}-${String(store.purchaseOrders.length + 90).padStart(3, '0')}`,
        purchaseRequestId: pr.id,
        supplierId: isNonEmptyStr(body.supplierId, 2, 80) ? body.supplierId.trim() : supplier?.id,
        supplierName: isNonEmptyStr(body.supplierName, 2, 120)
          ? body.supplierName.trim()
          : supplier?.organization || 'مورد معتمد',
        projectName: pr.projectName,
        itemSummary: pr.itemName,
        quantity: pr.quantity,
        unit: pr.unit,
        quotedAmount: pr.estimatedCost,
        status: 'approved',
        createdAt: now,
        updatedAt: now,
      };
      store.purchaseOrders.unshift(createdPo);
    }

    writeOpsStore(store);

    if (needsGmApproval) {
      enqueueApproval({
        kind: 'purchase_request',
        targetId: pr.id,
        title: `طلب شراء ${pr.code}: ${pr.itemName}`,
        summary: `المشروع: ${pr.projectName} · الكمية: ${pr.quantity} ${pr.unit} · متاح بالمخزن: ${stockAvailableQty}`,
        requestedBy: user.name,
        amount: pr.estimatedCost,
      });
    }

    recordAuditEvent({
      category: 'procurement',
      severity: needsGmApproval ? 'warning' : 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: fulfillFromStock
        ? 'صرف داخلي من المخزن بدل الشراء'
        : needsGmApproval
          ? 'رفع طلب شراء يتجاوز حد الصلاحية للمالك'
          : 'إصدار طلب وأمر شراء مباشر',
      details: `${pr.code} · ${pr.itemName} (${pr.quantity} ${pr.unit}) · ${pr.estimatedCost}`,
      ip: req.ip,
    });

    res.status(201).json({
      purchaseRequest: pr,
      purchaseOrder: createdPo,
      pendingApproval: needsGmApproval,
      inventoryItems: store.inventoryItems,
    });
  });

  app.post('/api/ops/purchase-orders/:id/action', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    const id = String(req.params.id || '').trim();
    const { action, quotedAmount, deliveryDate, notes } = req.body as Record<string, unknown>;
    const store = readOpsStore();
    const idx = store.purchaseOrders.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'أمر الشراء غير موجود.' });
      return;
    }
    const po = store.purchaseOrders[idx];
    const now = new Date().toISOString();

    if (user.role === 'supplier') {
      if (action === 'quote') {
        const amt = Number(quotedAmount) || po.quotedAmount;
        store.purchaseOrders[idx] = {
          ...po,
          quotedAmount: Math.max(0, Math.round(amt)),
          deliveryDate: isNonEmptyStr(deliveryDate, 4, 32) ? deliveryDate.trim() : po.deliveryDate,
          notes: isNonEmptyStr(notes, 1, 300) ? notes.trim() : po.notes,
          status: 'quoted',
          updatedAt: now,
        };
      } else if (action === 'dispatch') {
        store.purchaseOrders[idx] = {
          ...po,
          status: 'dispatched',
          deliveryDate: isNonEmptyStr(deliveryDate, 4, 32) ? deliveryDate.trim() : po.deliveryDate,
          notes: isNonEmptyStr(notes, 1, 300) ? notes.trim() : 'تم الشحن من مستودع المورّد',
          updatedAt: now,
        };
      } else {
        res.status(403).json({ error: 'إجراء غير متاح لحساب المورّد.' });
        return;
      }
      writeOpsStore(store);
      recordAuditEvent({
        category: 'external_portal',
        severity: 'info',
        actorName: user.name,
        actorUsername: user.username,
        actorRole: user.role,
        action: action === 'quote' ? 'تقديم تسعير من المورّد' : 'تحديث حالة شحن أمر شراء',
        details: `${po.poNumber} · ${po.itemSummary}`,
        ip: req.ip,
      });
      res.json({ purchaseOrder: store.purchaseOrders[idx] });
      return;
    }

    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }

    if (action === 'approve_quote') {
      store.purchaseOrders[idx] = { ...po, status: 'approved', updatedAt: now };
    } else if (action === 'receive') {
      if (po.status === 'delivered') {
        res.status(400).json({ error: 'تم تسجيل استلام هذا الأمر مسبقاً.' });
        return;
      }
      store.purchaseOrders[idx] = { ...po, status: 'delivered', updatedAt: now };
      const invIdx = store.inventoryItems.findIndex(
        (i) => i.name.trim() === po.itemSummary.trim()
      );
      if (invIdx >= 0) {
        store.inventoryItems[invIdx] = {
          ...store.inventoryItems[invIdx],
          quantity: store.inventoryItems[invIdx].quantity + po.quantity,
          updatedAt: now,
        };
      }
    } else {
      res.status(400).json({ error: 'إجراء غير معروف.' });
      return;
    }

    writeOpsStore(store);
    recordAuditEvent({
      category: 'procurement',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: action === 'receive' ? 'استلام توريد مواد وتحديث المخزون' : 'اعتماد عرض سعر مورّد',
      details: `${po.poNumber} · ${po.itemSummary} (${po.quantity} ${po.unit})`,
      ip: req.ip,
    });
    res.json({
      purchaseOrder: store.purchaseOrders[idx],
      inventoryItems: store.inventoryItems,
      receivedAmount: action === 'receive' ? store.purchaseOrders[idx].quotedAmount : 0,
    });
  });

  // -----------------------------------------------------------------------
  // External Parties Directory (Clients, Consultants, Suppliers) & Targets
  // -----------------------------------------------------------------------
  app.post('/api/ops/parties', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (!isInternalStaff(user.role)) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const validKinds = ['client', 'consultant', 'supplier'];
    if (
      !validKinds.includes(body.kind as string) ||
      !isNonEmptyStr(body.name, 2, 120) ||
      !isNonEmptyStr(body.organization, 2, 160)
    ) {
      res.status(400).json({ error: 'يرجى تحديد نوع الجهة، اسم المسؤول، واسم المنشأة.' });
      return;
    }
    const store = readOpsStore();
    const now = new Date().toISOString();
    const party: ExternalPartyRecord = {
      id: makeOpsId('pty'),
      kind: body.kind as ExternalPartyRecord['kind'],
      name: body.name.trim(),
      organization: body.organization.trim(),
      phone: isNonEmptyStr(body.phone, 4, 40) ? body.phone.trim() : '-',
      email: isNonEmptyStr(body.email, 4, 120) ? body.email.trim() : '-',
      commercialReg: isNonEmptyStr(body.commercialReg, 2, 64) ? body.commercialReg.trim() : undefined,
      specialty: isNonEmptyStr(body.specialty, 2, 120) ? body.specialty.trim() : undefined,
      assignedProjectIds: Array.isArray(body.assignedProjectIds)
        ? body.assignedProjectIds.filter((v): v is string => typeof v === 'string')
        : undefined,
      assignedProjectNames: Array.isArray(body.assignedProjectNames)
        ? body.assignedProjectNames.filter((v): v is string => typeof v === 'string')
        : undefined,
      active: true,
      createdAt: now,
    };
    store.parties.unshift(party);
    writeOpsStore(store);
    recordAuditEvent({
      category: 'operations',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: user.role,
      action: 'إضافة جهة خارجية للسجل الموحد',
      details: `${party.organization} (${party.kind}) · ${party.name}`,
      ip: req.ip,
    });
    res.status(201).json({ party });
  });

  app.post('/api/ops/targets', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (user.role !== 'general_manager') {
      res.status(403).json({ error: 'تعديل أهداف الربحية السنوية مقتصر على المالك / المدير العام.' });
      return;
    }
    const body = req.body as Record<string, unknown>;
    const store = readOpsStore();
    store.ownerTargets = {
      annualNetProfitTarget: Math.max(0, Number(body.annualNetProfitTarget) || store.ownerTargets.annualNetProfitTarget),
      monthlyOverheadTarget: Math.max(0, Number(body.monthlyOverheadTarget) || store.ownerTargets.monthlyOverheadTarget),
      minAcceptableMarginPct: Math.min(80, Math.max(1, Number(body.minAcceptableMarginPct) || store.ownerTargets.minAcceptableMarginPct)),
      updatedAt: new Date().toISOString(),
    };
    writeOpsStore(store);
    res.json({ ownerTargets: store.ownerTargets });
  });

  app.post('/api/ops/client-note', requireAuth, (req: OpsAuthenticatedRequest, res: Response) => {
    const user = req.authUser!;
    if (user.role !== 'client') {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }
    const { projectName, note } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(projectName, 2, 160) || !isNonEmptyStr(note, 2, 400)) {
      res.status(400).json({ error: 'يرجى تحديد المشروع وكتابة الملاحظة.' });
      return;
    }
    recordAuditEvent({
      category: 'external_portal',
      severity: 'info',
      actorName: user.name,
      actorUsername: user.username,
      actorRole: 'client',
      action: 'ملاحظة عميل من البوابة الخارجية',
      details: `${projectName.trim()}: ${note.trim()}`,
      ip: req.ip,
    });
    res.status(201).json({ recorded: true });
  });
}
