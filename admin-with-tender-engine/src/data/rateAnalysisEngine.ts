import type { CountryProfile } from './countries';
import {
  buildCountryAuthorityRequirements,
  type AuthorityBlueprintItem,
} from './boqTakeoffEngine';
import type {
  BoqAnalysisSnapshot,
  BoqCategory,
  BoqItem,
  BoqPricingMode,
  BuildingSector,
  MaterialQualityGrade,
  RateAnalysisTemplate,
  WorkNature,
} from '../types/erp';

export const QUALITY_GRADE_LABELS: Record<MaterialQualityGrade, string> = {
  economy: 'اقتصادي / قياسي أولي',
  standard: 'متوسط / قياسي معتمد',
  high: 'عالي الجودة / مواصفات خاصة',
};

export const PRICING_MODE_LABELS: Record<BoqPricingMode, string> = {
  analyzed_unit: 'تحليل وحدة متكامل (من مكتبة الشركة)',
  spec_pc_plus_install: 'توريد من كراسة المواصفات (PC) + مواد مساعدة وتشوين وتركيب',
  lump_sum: 'قيمة مقطوعة من الكراسة (Lump Sum)',
};

export interface RateAnalysisBreakdown {
  materialsUnit: number;
  logisticsUnit: number;
  executionLaborOrSubUnit: number;
  equipmentUnit: number;
  contractorExecutionCostUnit: number;
  pcSupplyNetUnit: number;
  pcSupplyWithWasteUnit: number;
  lumpSumUnit: number;
  overheadAmountUnit: number;
  riskAmountUnit: number;
  profitAmountUnit: number;
  handlingAmountUnit: number;
  unitCostWithoutProfit: number;
  sellingUnitPrice: number;
  isPriced: boolean;
}

export function computeRateAnalysisBreakdown(
  tpl: RateAnalysisTemplate,
  overrides?: {
    specSupplyRate?: number;
    lumpSumValue?: number;
  }
): RateAnalysisBreakdown {
  const materialsUnit = (tpl.materialLines ?? []).reduce((sum, line) => {
    const qty = Math.max(0, Number(line.qtyPerUnit) || 0);
    const rate = Math.max(0, Number(line.unitRate) || 0);
    const waste = Math.max(0, Number(line.wastePct) || 0);
    const reuse = Math.max(1, Number(line.reuseCycles) || 1);
    return sum + (qty * rate * (1 + waste / 100)) / reuse;
  }, 0);

  const logisticsUnit = (tpl.siteIndirectItems ?? []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.costPerUnit) || 0),
    0
  );

  const laborSum = (tpl.laborLines ?? []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.costPerUnit) || 0),
    0
  );
  const executionLaborOrSubUnit =
    tpl.executionMode === 'subcontractor'
      ? Math.max(0, Number(tpl.subcontractorUnitCost) || 0)
      : laborSum;

  const equipmentUnit = (tpl.equipmentLines ?? []).reduce(
    (sum, item) => sum + Math.max(0, Number(item.costPerUnit) || 0),
    0
  );

  const contractorExecutionCostUnit =
    materialsUnit + logisticsUnit + executionLaborOrSubUnit + equipmentUnit;

  const effectiveSpecRate =
    overrides?.specSupplyRate !== undefined
      ? Math.max(0, Number(overrides.specSupplyRate) || 0)
      : Math.max(0, Number(tpl.defaultSpecSupplyRate) || 0);

  const specWastePct = Math.max(0, Number(tpl.specSupplyWastePct) || 0);
  const pcSupplyNetUnit = tpl.pricingMode === 'spec_pc_plus_install' ? effectiveSpecRate : 0;
  const pcSupplyWithWasteUnit =
    tpl.pricingMode === 'spec_pc_plus_install'
      ? pcSupplyNetUnit * (1 + specWastePct / 100)
      : 0;

  const lumpSumUnit =
    tpl.pricingMode === 'lump_sum'
      ? overrides?.lumpSumValue !== undefined
        ? Math.max(0, Number(overrides.lumpSumValue) || 0)
        : effectiveSpecRate
      : 0;

  const overheadPct = Math.max(0, Number(tpl.generalOverheadPct) || 0);
  const riskPct = Math.max(0, Number(tpl.riskPct) || 0);
  const profitPct = Math.max(0, Number(tpl.profitMarginPct) || 0);
  const handlingPct = Math.max(0, Number(tpl.specHandlingPct) || 0);

  let markupBase = contractorExecutionCostUnit;
  let handlingAmountUnit = 0;

  if (tpl.pricingMode === 'spec_pc_plus_install') {
    if (tpl.applyMarkupOnSpecSupply) {
      markupBase += pcSupplyWithWasteUnit;
    } else {
      handlingAmountUnit = pcSupplyWithWasteUnit * (handlingPct / 100);
    }
  } else if (tpl.pricingMode === 'lump_sum') {
    if (tpl.applyMarkupOnSpecSupply) {
      markupBase += lumpSumUnit;
    } else {
      handlingAmountUnit = lumpSumUnit * (handlingPct / 100);
    }
  }

  const overheadAmountUnit = markupBase * (overheadPct / 100);
  const riskAmountUnit = markupBase * (riskPct / 100);
  const profitAmountUnit = markupBase * (profitPct / 100);

  const baseDirectAndPc =
    contractorExecutionCostUnit + pcSupplyWithWasteUnit + lumpSumUnit;
  const unitCostWithoutProfit =
    baseDirectAndPc + overheadAmountUnit + riskAmountUnit;
  const sellingUnitPrice =
    unitCostWithoutProfit + profitAmountUnit + handlingAmountUnit;

  const isPriced =
    tpl.pricingMode === 'lump_sum'
      ? lumpSumUnit > 0 || contractorExecutionCostUnit > 0
      : contractorExecutionCostUnit > 0;

  return {
    materialsUnit,
    logisticsUnit,
    executionLaborOrSubUnit,
    equipmentUnit,
    contractorExecutionCostUnit,
    pcSupplyNetUnit,
    pcSupplyWithWasteUnit,
    lumpSumUnit,
    overheadAmountUnit,
    riskAmountUnit,
    profitAmountUnit,
    handlingAmountUnit,
    unitCostWithoutProfit,
    sellingUnitPrice,
    isPriced,
  };
}

export interface BoqItemComputedBreakdown {
  rawDirectUnit: number;
  logisticsUnit: number;
  pcSupplyWithWasteUnit: number;
  lumpSumUnit: number;
  directWithWasteUnit: number;
  overheadUnit: number;
  riskUnit: number;
  handlingUnit: number;
  costWithIndirectUnit: number;
  profitUnit: number;
  sellingUnitPrice: number;
  totalDirectCost: number;
  totalCostWithIndirect: number;
  totalSellingPrice: number;
  expectedProfit: number;
}

export function computeBoqItemBreakdown(
  item: Pick<
    BoqItem,
    | 'estimatedQty'
    | 'wastePct'
    | 'materialUnitCost'
    | 'laborUnitCost'
    | 'equipmentUnitCost'
    | 'subcontractUnitCost'
    | 'indirectPct'
    | 'profitMarginPct'
    | 'pricingMode'
    | 'specSupplyRate'
    | 'specSupplyWastePct'
    | 'handlingPct'
    | 'applyMarkupOnSpecSupply'
    | 'lumpSumValue'
    | 'siteLogisticsUnitCost'
    | 'riskPct'
  >
): BoqItemComputedBreakdown {
  const qty = Math.max(0, Number(item.estimatedQty) || 0);
  const wastePct = Math.max(0, Number(item.wastePct) || 0);
  const logisticsUnit = Math.max(0, Number(item.siteLogisticsUnitCost) || 0);
  const rawDirectUnit =
    Math.max(0, Number(item.materialUnitCost) || 0) +
    Math.max(0, Number(item.laborUnitCost) || 0) +
    Math.max(0, Number(item.equipmentUnitCost) || 0) +
    Math.max(0, Number(item.subcontractUnitCost) || 0);

  // If created via rate analysis snapshot or detailed form, material waste applies cleanly to materials & auxiliary costs
  // while keeping backward compatibility when wastePct is set on standard BOQ rows.
  const executionWithWasteUnit =
    rawDirectUnit * (1 + wastePct / 100) + logisticsUnit;

  const mode: BoqPricingMode = item.pricingMode ?? 'analyzed_unit';
  const pcSupplyNet =
    mode === 'spec_pc_plus_install'
      ? Math.max(0, Number(item.specSupplyRate) || 0)
      : 0;
  const pcSupplyWaste = Math.max(0, Number(item.specSupplyWastePct) || 0);
  const pcSupplyWithWasteUnit =
    mode === 'spec_pc_plus_install'
      ? pcSupplyNet * (1 + pcSupplyWaste / 100)
      : 0;
  const lumpSumUnit =
    mode === 'lump_sum' ? Math.max(0, Number(item.lumpSumValue) || 0) : 0;

  const overheadPct = Math.max(0, Number(item.indirectPct) || 0);
  const riskPct = Math.max(0, Number(item.riskPct) || 0);
  const profitPct = Math.max(0, Number(item.profitMarginPct) || 0);
  const handlingPct = Math.max(0, Number(item.handlingPct) || 0);
  const applyMarkupOnPc = Boolean(item.applyMarkupOnSpecSupply);

  let markupBase = executionWithWasteUnit;
  let handlingUnit = 0;

  if (mode === 'spec_pc_plus_install') {
    if (applyMarkupOnPc) {
      markupBase += pcSupplyWithWasteUnit;
    } else {
      handlingUnit = pcSupplyWithWasteUnit * (handlingPct / 100);
    }
  } else if (mode === 'lump_sum') {
    if (applyMarkupOnPc) {
      markupBase += lumpSumUnit;
    } else {
      handlingUnit = lumpSumUnit * (handlingPct / 100);
    }
  }

  const overheadUnit = markupBase * (overheadPct / 100);
  const riskUnit = markupBase * (riskPct / 100);
  const profitUnit = markupBase * (profitPct / 100);

  const directWithWasteUnit =
    executionWithWasteUnit + pcSupplyWithWasteUnit + lumpSumUnit;
  const costWithIndirectUnit = directWithWasteUnit + overheadUnit + riskUnit;
  const sellingUnitPrice = costWithIndirectUnit + profitUnit + handlingUnit;

  return {
    rawDirectUnit,
    logisticsUnit,
    pcSupplyWithWasteUnit,
    lumpSumUnit,
    directWithWasteUnit,
    overheadUnit,
    riskUnit,
    handlingUnit,
    costWithIndirectUnit,
    profitUnit,
    sellingUnitPrice,
    totalDirectCost: directWithWasteUnit * qty,
    totalCostWithIndirect: costWithIndirectUnit * qty,
    totalSellingPrice: sellingUnitPrice * qty,
    expectedProfit: (sellingUnitPrice - costWithIndirectUnit) * qty,
  };
}

export function buildTemplateAnalysisSnapshot(
  tpl: RateAnalysisTemplate,
  isPriced: boolean
): BoqAnalysisSnapshot {
  const matSummary = (tpl.materialLines ?? [])
    .map(
      (m) =>
        `${m.name} (${QUALITY_GRADE_LABELS[m.qualityGrade]}${
          m.reuseCycles && m.reuseCycles > 1 ? ` · ${m.reuseCycles} استخدامات` : ''
        })`
    )
    .slice(0, 4)
    .join(' + ');
  const logisticsSummary = (tpl.siteIndirectItems ?? [])
    .map((l) => `${l.name}: ${l.costPerUnit}`)
    .join(' + ');

  return {
    templateCode: tpl.code,
    templateTitle: tpl.title,
    scope: tpl.scope,
    executionMode: tpl.executionMode,
    materialsDetail: matSummary || undefined,
    siteLogisticsDetail: logisticsSummary || undefined,
    isPriced,
  };
}

export function templateToBoqPayload(
  tpl: RateAnalysisTemplate,
  estimatedQty: number,
  overrides?: {
    specSupplyRate?: number;
    lumpSumValue?: number;
    notes?: string;
  }
) {
  const b = computeRateAnalysisBreakdown(tpl, overrides);
  return {
    code: tpl.code,
    description: tpl.title,
    category: tpl.category,
    unit: tpl.unit,
    estimatedQty: Math.max(0, estimatedQty),
    wastePct: 0, // Already computed cleanly inside materialLines and specSupplyWastePct
    materialUnitCost: Math.round(b.materialsUnit * 100) / 100,
    laborUnitCost:
      tpl.executionMode === 'own_crew'
        ? Math.round(b.executionLaborOrSubUnit * 100) / 100
        : 0,
    equipmentUnitCost: Math.round(b.equipmentUnit * 100) / 100,
    subcontractUnitCost:
      tpl.executionMode === 'subcontractor'
        ? Math.round(b.executionLaborOrSubUnit * 100) / 100
        : 0,
    indirectPct: tpl.generalOverheadPct,
    profitMarginPct: tpl.profitMarginPct,
    pricingMode: tpl.pricingMode,
    rateTemplateId: tpl.id,
    specSupplyRate:
      tpl.pricingMode === 'spec_pc_plus_install'
        ? overrides?.specSupplyRate ?? tpl.defaultSpecSupplyRate
        : 0,
    specSupplyWastePct: tpl.specSupplyWastePct,
    handlingPct: tpl.specHandlingPct,
    applyMarkupOnSpecSupply: tpl.applyMarkupOnSpecSupply,
    lumpSumValue:
      tpl.pricingMode === 'lump_sum'
        ? overrides?.lumpSumValue ?? tpl.defaultSpecSupplyRate
        : 0,
    siteLogisticsUnitCost: Math.round(b.logisticsUnit * 100) / 100,
    riskPct: tpl.riskPct,
    analysisSnapshot: buildTemplateAnalysisSnapshot(tpl, b.isPriced),
    notes: overrides?.notes ?? tpl.notes ?? undefined,
  };
}

export function matchRateTemplatesForClassification(
  library: RateAnalysisTemplate[],
  workNature: WorkNature,
  propertyType: BuildingSector
): {
  centralItems: RateAnalysisTemplate[];
  sectorItems: RateAnalysisTemplate[];
} {
  const centralItems = library.filter((t) => t.scope === 'central');
  const sectorItems = library.filter((t) => {
    if (t.scope !== 'sector') return false;
    const matchesNature = t.workNature === 'all' || t.workNature === workNature;
    const matchesProp = t.propertyType === 'all' || t.propertyType === propertyType;
    return matchesNature && matchesProp;
  });
  return { centralItems, sectorItems };
}

export function buildSectorAuthorityRequirements(
  workNature: WorkNature,
  propertyType: BuildingSector,
  country: CountryProfile
): AuthorityBlueprintItem[] {
  // Base requirements mapped from propertyType (while respecting fit_out / maintenance workNature)
  const effectiveSector: BuildingSector =
    workNature === 'fit_out'
      ? 'fit_out'
      : workNature === 'general_maintenance'
        ? 'general_maintenance'
        : propertyType;

  const base = buildCountryAuthorityRequirements(effectiveSector, country);

  if (workNature !== 'completion') {
    return base;
  }

  // Additional mandatory statutory requirements specifically for stalled/incomplete projects ("استكمال مشروع متوقف")
  const s = (sar: number) => Math.round(sar * country.rateFromSar);
  const completionItems: AuthorityBlueprintItem[] = [
    {
      authorityName: 'مكتب هندسي استشاري معتمد ومختبر مواد',
      requirementTitle:
        'فحص وتقييم السلامة الإنشائية للهيكل القائم (اختبار القلب الخرساني Core Test وفحص صدأ الحديد)',
      stage: 'before_start',
      mandatory: true,
      estimatedFee: s(16500),
      notes:
        'متطلب أساسي قبل استئناف أي مشروع متوقف للتأكد من سلامة العناصر المنفذة سابقاً وإخلاء المسؤولية الفنية.',
    },
    {
      authorityName: 'البلدية / الأمانة المختصة',
      requirementTitle:
        'تجديد أو نقل رخصة البناء القائمة واعتماد الإشراف الهندسي الجديد + حصر المخالفات السابقة',
      stage: 'before_start',
      mandatory: true,
      estimatedFee: s(5200),
      notes: 'يشمل تحديث المخططات المعتمدة ومطابقة الأعمال المنفذة قبل توقف المشروع.',
    },
    {
      authorityName: 'الدفاع المدني / التأمين الهندسي',
      requirementTitle:
        'فحص التمديدات القائمة ومطابقة متطلبات السلامة والوقاية من الحريق قبل الاستكمال',
      stage: 'during_execution',
      mandatory: true,
      estimatedFee: s(4800),
      notes: 'إعادة اعتماد مخططات السلامة وفق التحديثات النظامية السارية حالياً.',
    },
  ];

  return [...completionItems, ...base];
}

function makeLineId(prefix: string, idx: number): string {
  return `${prefix}_${idx}`;
}

export function buildStandardSkeletonTemplates(nowIso = new Date().toISOString()): RateAnalysisTemplate[] {
  const mk = (
    partial: Omit<RateAnalysisTemplate, 'updatedAt'>
  ): RateAnalysisTemplate => ({
    ...partial,
    updatedAt: nowIso,
  });

  return [
    // =====================================================
    // 1. CENTRAL RATE ANALYSIS LIBRARY (Shared Cross-Project)
    // =====================================================
    mk({
      id: 'tpl_cen_fence',
      code: 'CEN-FENCE',
      title: 'توريد وتركيب وصيانة السور المؤقت المحيطي للموقع',
      category: 'site_enabling',
      unit: 'م.ط',
      scope: 'central',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 1),
          name: 'ألواح صاج مجلفن مموج ارتفاع 2.4م (إعادة استخدام)',
          unit: 'م.ط',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 5,
          reuseCycles: 3,
        },
        {
          id: makeLineId('m', 2),
          name: 'قوائم تيوبات حديدية ومرابط وتثبيت (إعادة استخدام)',
          unit: 'م.ط',
          qualityGrade: 'standard',
          qtyPerUnit: 0.5,
          unitRate: 0,
          wastePct: 3,
          reuseCycles: 3,
        },
        {
          id: makeLineId('m', 3),
          name: 'قواعد خرسانية مسبقة الصب / خرسانة تثبيت سفلية',
          unit: 'م.ط',
          qualityGrade: 'standard',
          qtyPerUnit: 0.5,
          unitRate: 0,
          wastePct: 2,
          reuseCycles: 2,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [
        { id: makeLineId('l', 1), name: 'أجور عمال التركيب والشد والتثبيت للمتر الطولي', costPerUnit: 0 },
        { id: makeLineId('l', 2), name: 'فك وإعادة تحميل السور عند تسليم المشروع', costPerUnit: 0 },
      ],
      subcontractorUnitCost: 0,
      equipmentLines: [
        { id: makeLineId('e', 1), name: 'معدة تثبيت / مولد لحام محمول', costPerUnit: 0 },
      ],
      siteIndirectItems: [
        { id: makeLineId('s', 1), name: 'نقل وتشوين السور والمواد للموقع', costPerUnit: 0 },
        { id: makeLineId('s', 2), name: 'صيانة دورية ونظافة واستبدال تالف أثناء التنفيذ', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
      notes: 'يظهر في جدول الكميات المقدم للاستشاري والمالك كسعر م.ط صافي مستخلص من هذا التحليل.',
    }),
    mk({
      id: 'tpl_cen_mob',
      code: 'CEN-MOB',
      title: 'تجهيز الموقع، لوحة تعريف المشروع، الحراسة والنظافة الدورية',
      category: 'site_enabling',
      unit: 'مقطوعية',
      scope: 'central',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 4),
          name: 'لوحة المشروع الإعلانية والنظامية + لافتات السلامة',
          unit: 'مقطوعية',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 0,
          reuseCycles: 1,
        },
        {
          id: makeLineId('m', 5),
          name: 'تأسيس كرفان المكتب الهندسي ومرافق الموقع المؤقتة',
          unit: 'مقطوعية',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 0,
          reuseCycles: 2,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [
        { id: makeLineId('l', 3), name: 'عمالة تنظيف الموقع والحراسة طوال مدة التجهيز', costPerUnit: 0 },
      ],
      subcontractorUnitCost: 0,
      equipmentLines: [
        { id: makeLineId('e', 2), name: 'حاويات مخلفات ونقل دوري للبلدية', costPerUnit: 0 },
      ],
      siteIndirectItems: [
        { id: makeLineId('s', 3), name: 'مياه وكهرباء مؤقتة أثناء التجهيز ونظافة عامة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
      notes: 'بند مركزي مشترك يُسعّر حسب حجم ومدة المشروع.',
    }),
    mk({
      id: 'tpl_cen_excav',
      code: 'CEN-EXC',
      title: 'أعمال الحفر للمناسيب التصميمية والترحيل للمقلب العمومي',
      category: 'site_enabling',
      unit: 'م3',
      scope: 'central',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [],
      executionMode: 'subcontractor',
      laborLines: [],
      subcontractorUnitCost: 0,
      subcontractorNote: 'أو تسعير ذاتي بالمعدة والقلاب',
      equipmentLines: [
        { id: makeLineId('e', 3), name: 'ساعات حفار + قلاب ترحيل ناتج الحفر', costPerUnit: 0 },
      ],
      siteIndirectItems: [
        { id: makeLineId('s', 4), name: 'رش مياه لتثبيت الغبار + مساح وضبط مناسيب', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 6,
      profitMarginPct: 15,
      notes: 'مراجعة تقرير التربة لمعرفة إن كانت التربة صخرية أو رملية قبل اعتماد السعر.',
    }),
    mk({
      id: 'tpl_cen_backfill',
      code: 'CEN-BCK',
      title: 'أعمال الردم والدفان بتربة مختارة على طبقات مع الدمك والاختبار',
      category: 'site_enabling',
      unit: 'م3',
      scope: 'central',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 6),
          name: 'توريد تربة دفان نظيفة / صبيز معتمدة (معامل الانتفاش والدمك)',
          unit: 'م3',
          qualityGrade: 'standard',
          qtyPerUnit: 1.15,
          unitRate: 0,
          wastePct: 5,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 4), name: 'عمالة التسوية والدمك اليدوي حول الرقاب', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 4), name: 'بوب كات + رصاصة / دكاكة تربة', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 5), name: 'صهريج رش مياه للدمك + اختبار كثافة تربة FDT', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
    }),

    // =====================================================
    // 2. PROJECT-TYPE SPECIFIC RATE LIBRARY (Editable by Company)
    // =====================================================
    mk({
      id: 'tpl_sec_concrete',
      code: 'STR-CONC',
      title: 'توريد وصب خرسانة جاهزة مسلحة للأساسات والأعمدة والأسقف (شامل الشدة)',
      category: 'structural',
      unit: 'م3',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'residential_villas',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 7),
          name: 'خرسانة جاهزة بمضخة عيار حسب المخطط',
          unit: 'م3',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 4,
          reuseCycles: 1,
        },
        {
          id: makeLineId('m', 8),
          name: 'استهلاك أخشاب شدة ومسامير وزيوت قوالب',
          unit: 'م3',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 5,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [
        { id: makeLineId('l', 5), name: 'مصنعية نجارة وصب ومعالجة للمتر المكعب', costPerUnit: 0 },
      ],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 5), name: 'هزاز خرسانة + فحص مكعبات المختبر', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 6), name: 'رش مياه وخيش للمعالجة 7 أيام + نظافة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 16,
    }),
    mk({
      id: 'tpl_sec_rebar',
      code: 'STR-REB',
      title: 'توريد وتقطيع وتشكيل وتركيب حديد التسليح عالي المقاومة',
      category: 'structural',
      unit: 'طن',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'residential_villas',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 9),
          name: 'حديد تسليح مشرشر مع سلك الرباط والبسكوت',
          unit: 'طن',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 4,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 6), name: 'مصنعية حدادة وتشكيل وتركيب للطن', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 6), name: 'مقص وثناية حديد + ونش رفع', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 7), name: 'تشوين وتفريغ الحديد بالموقع وحماية من الصدأ', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 6,
      profitMarginPct: 15,
    }),
    mk({
      id: 'tpl_sec_tiles_pc',
      code: 'ARC-TILE-PC',
      title: 'توريد وتركيب بلاط أرضيات (بورسلين/رخام/سيراميك) حسب سعر الكراسة PC',
      category: 'architectural',
      unit: 'م2',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'spec_pc_plus_install',
      qualityGrade: 'high',
      materialLines: [
        {
          id: makeLineId('m', 10),
          name: 'مواد مساعدة للتثبيت (رمل دفان + أسمنت/غراء عالي الجودة + ترويبة + فواصل تسوية)',
          unit: 'م2',
          qualityGrade: 'high',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 6,
          reuseCycles: 1,
        },
      ],
      executionMode: 'subcontractor',
      laborLines: [{ id: makeLineId('l', 7), name: 'تكلفة مبلط ومساعد (في حال التنفيذ بطاقم الشركة)', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      subcontractorNote: 'أجرة معلم البلاط / مقاول الباطن للمتر المربع شامل النعلات',
      equipmentLines: [{ id: makeLineId('e', 7), name: 'مناشير قص بلاط وليزر تسوية', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 8), name: 'تشوين وتعتيق ورفع البلاط ومونة التبليط للأدوار', costPerUnit: 0 },
        { id: makeLineId('s', 9), name: 'رش مياه ومعالجة + تنظيف وحماية السطح بعد التركيب', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 7,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 5,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 16,
      notes: 'سعر توريد البلاط نفسه يُدخل في خانة سعر الكراسة (PC) دون تكراره في قائمة المواد المساعدة.',
    }),
    mk({
      id: 'tpl_sec_lighting_pc',
      code: 'MEP-LGT-PC',
      title: 'توريد وتركيب معلقات ووحدات الإنارة الديكورية (تأسيس + سعر الكراسة PC)',
      category: 'mep',
      unit: 'عدد',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'spec_pc_plus_install',
      qualityGrade: 'high',
      materialLines: [
        {
          id: makeLineId('m', 11),
          name: 'مواد تثبيت وتوصيل مساعدة (حوامل فولاذية + رول بولت + كونكترات + شريط عزل)',
          unit: 'عدد',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 4,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 8), name: 'كهربائي تثبيت وفحص وتجربة التشغيل للوحدة', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 8), name: 'سقالة متحركة / عدة تركيب كهرباء', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 10), name: 'تشوين وفحص العبوات الزجاجية الحساسة + نظافة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 3,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 5,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
      notes: 'سعر وحدة الإنارة أو الثريا يُحدد من مواصفات الكراسة في خانة PC.',
    }),
    mk({
      id: 'tpl_sec_sanitary_pc',
      code: 'MEP-SAN-PC',
      title: 'توريد وتركيب الأطقم الصحية والخلاطات والإكسسوارات (تركيب + سعر الكراسة PC)',
      category: 'mep',
      unit: 'طقم',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'all',
      pricingMode: 'spec_pc_plus_install',
      qualityGrade: 'high',
      materialLines: [
        {
          id: makeLineId('m', 12),
          name: 'لوازم التثبيت المساعدة (سليكون مضاد للفطريات + هوز مرن + جلب نحاس + صواميل)',
          unit: 'طقم',
          qualityGrade: 'high',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 4,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 9), name: 'سباك تركيب وضبط واختبار ضغط وتسرب للطقم', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [],
      siteIndirectItems: [
        { id: makeLineId('s', 11), name: 'تشوين الأطقم وتغليفها بعد التركيب + نظافة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 2,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 5,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
    }),
    mk({
      id: 'tpl_sec_elev_ls',
      code: 'MEP-ELV-LS',
      title: 'توريد وتركيب وفحص المصعد أو الأنظمة المقطوعة المعتمدة بالكراسة',
      category: 'mep',
      unit: 'مقطوعية',
      scope: 'sector',
      workNature: 'all',
      propertyType: 'residential_buildings',
      pricingMode: 'lump_sum',
      qualityGrade: 'standard',
      materialLines: [],
      executionMode: 'subcontractor',
      laborLines: [],
      subcontractorUnitCost: 0,
      equipmentLines: [],
      siteIndirectItems: [
        { id: makeLineId('s', 12), name: 'تنسيق بئر المصعد + تيار مؤقت + نظافة وحراسة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 5,
      generalOverheadPct: 8,
      riskPct: 4,
      profitMarginPct: 10,
      notes: 'قيمة مقطوعة من الكراسة أو عرض المورد المعتمد مضافاً إليها نسبة التنسيق والإشراف.',
    }),
    // Completion ("استكمال مشروع متوقف") Specialized Templates
    mk({
      id: 'tpl_cmp_rehab',
      code: 'CMP-REHAB',
      title: 'تنظيف ومعالجة صدأ حديد التسليح وترميم الخرسانة المتضررة من التوقف',
      category: 'renovation_maintenance',
      unit: 'م2',
      scope: 'sector',
      workNature: 'completion',
      propertyType: 'all',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'high',
      materialLines: [
        {
          id: makeLineId('m', 13),
          name: 'مادة إيبوكسي ربط الخرسانة + دهان زنك مقاوم للصدأ + مونة إصلاح غير منكمشة',
          unit: 'م2',
          qualityGrade: 'high',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 8,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 10), name: 'عمال تكسير الغطاء التالف وصنفرة الحديد ومعالجة', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 9), name: 'ماكينة رمل / ضغط هواء وكومبريسر تكسير', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 13), name: 'تشوين المواد الكيميائية + رش ومعالجة + ترحيل مخلفات التكسير', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 12,
      riskPct: 8,
      profitMarginPct: 18,
      notes: 'مخصص لمشاريع الاستكمال المتوقفة لتأهيل الهيكل القائم قبل استئناف الصب.',
    }),
    mk({
      id: 'tpl_cmp_core',
      code: 'CMP-TEST',
      title: 'فحص واختبارات السلامة الإنشائية للهيكل القائم (Core Test + Ultrasonic) وتقارير استشارية',
      category: 'authority_fees',
      unit: 'مقطوعية',
      scope: 'sector',
      workNature: 'completion',
      propertyType: 'all',
      pricingMode: 'lump_sum',
      qualityGrade: 'high',
      materialLines: [],
      executionMode: 'subcontractor',
      laborLines: [],
      subcontractorUnitCost: 0,
      equipmentLines: [],
      siteIndirectItems: [{ id: makeLineId('s', 14), name: 'سقالات وصول للعينات وإغلاق فتحات الكور بمونة غير منكمشة', costPerUnit: 0 }],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: true,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 12,
    }),
    // Warehouse PEB Templates
    mk({
      id: 'tpl_peb_steel',
      code: 'PEB-STL',
      title: 'تصنيع وتوريد وتركيب الهيكل المعدني (PEB Steel Frames & Purlins)',
      category: 'steel_peb',
      unit: 'طن',
      scope: 'sector',
      workNature: 'new_build',
      propertyType: 'warehouses_industrial',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 14),
          name: 'مقاطع حديد مصنعة ومطلية إيبوكسي + مسامير عالية الشد',
          unit: 'طن',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 3,
          reuseCycles: 1,
        },
      ],
      executionMode: 'subcontractor',
      laborLines: [],
      subcontractorUnitCost: 0,
      subcontractorNote: 'أجرة تركيب الطن مع الرافعة (Mobile Crane)',
      equipmentLines: [{ id: makeLineId('e', 10), name: 'ونش رفع + مان لفت (Man-Lift)', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 15), name: 'نقل وتشوين الجملونات بالموقع + فحص لحامات NDT', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 6,
      profitMarginPct: 15,
    }),
    mk({
      id: 'tpl_peb_panel',
      code: 'PEB-PNL',
      title: 'توريد وتركيب ألواح الساندوتش بانل للسقف والجدران (PIR / Rockwool)',
      category: 'steel_peb',
      unit: 'م2',
      scope: 'sector',
      workNature: 'new_build',
      propertyType: 'warehouses_industrial',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 15),
          name: 'ساندوتش بانل سماكة معتمدة + فلاشنج ومزاريب وبراغي',
          unit: 'م2',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 5,
          reuseCycles: 1,
        },
      ],
      executionMode: 'subcontractor',
      laborLines: [],
      subcontractorUnitCost: 0,
      equipmentLines: [],
      siteIndirectItems: [{ id: makeLineId('s', 16), name: 'تشوين الألواح وحمايتها + نظافة وجمع قصاصات', costPerUnit: 0 }],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 10,
      riskPct: 5,
      profitMarginPct: 15,
    }),
    // Fit-out Template
    mk({
      id: 'tpl_fit_gyp',
      code: 'FIT-GYP',
      title: 'أعمال قواطع وأسقف الجبس بورد مع العزل الصوتي والمعجون والتأسيس',
      category: 'fitout_joinery',
      unit: 'م2',
      scope: 'sector',
      workNature: 'fit_out',
      propertyType: 'fit_out',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'standard',
      materialLines: [
        {
          id: makeLineId('m', 16),
          name: 'ألواح جبس بورد + جسور أوميجا وستاندرد + صوف صخري + معجون وشريط',
          unit: 'م2',
          qualityGrade: 'standard',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 7,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 11), name: 'أجور فني جبس ومساعدين للمتر المربع', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 11), name: 'سقالات داخلية + ليزر ومفكات', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 17), name: 'تشوين ألواح الجبس خارج أوقات الذروة (عمل ليلي) + نظافة', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 12,
      riskPct: 6,
      profitMarginPct: 18,
    }),
    // General Maintenance Template
    mk({
      id: 'tpl_mnt_wpr',
      code: 'MNT-WPR',
      title: 'إزالة العزل التالف وإعادة العزل المائي للأسطح واختبار الغمر 48 ساعة',
      category: 'waterproofing_insulation',
      unit: 'م2',
      scope: 'sector',
      workNature: 'general_maintenance',
      propertyType: 'general_maintenance',
      pricingMode: 'analyzed_unit',
      qualityGrade: 'high',
      materialLines: [
        {
          id: makeLineId('m', 17),
          name: 'بريمر بيتومين + لفائف عزل 4مم / بولي يوريثان + مونة أرجل زاوية',
          unit: 'م2',
          qualityGrade: 'high',
          qtyPerUnit: 1,
          unitRate: 0,
          wastePct: 6,
          reuseCycles: 1,
        },
      ],
      executionMode: 'own_crew',
      laborLines: [{ id: makeLineId('l', 12), name: 'فني عزل وتجهيز السطح واختبار الغمر', costPerUnit: 0 }],
      subcontractorUnitCost: 0,
      equipmentLines: [{ id: makeLineId('e', 12), name: 'صاروخ جلي + شعلة غاز تسخين', costPerUnit: 0 }],
      siteIndirectItems: [
        { id: makeLineId('s', 18), name: 'رفع وتنظيف الأنقاض + مياه اختبار الغمر', costPerUnit: 0 },
      ],
      defaultSpecSupplyRate: 0,
      specSupplyWastePct: 0,
      applyMarkupOnSpecSupply: false,
      specHandlingPct: 0,
      generalOverheadPct: 12,
      riskPct: 6,
      profitMarginPct: 18,
    }),
  ];
}

// Strictly OPT-IN sample breakdown filler (never applied automatically without user clicking)
export function applyOptInSampleGuideToTemplate(
  tpl: RateAnalysisTemplate,
  country: CountryProfile
): RateAnalysisTemplate {
  const s = (sar: number) => Math.round(sar * country.rateFromSar * 100) / 100;

  if (tpl.code === 'CEN-FENCE') {
    return {
      ...tpl,
      materialLines: [
        { ...tpl.materialLines[0], unitRate: s(135) },
        { ...tpl.materialLines[1], unitRate: s(90) },
        { ...tpl.materialLines[2], unitRate: s(60) },
      ],
      laborLines: [
        { ...tpl.laborLines[0], costPerUnit: s(28) },
        { ...tpl.laborLines[1], costPerUnit: s(12) },
      ],
      equipmentLines: [{ ...tpl.equipmentLines[0], costPerUnit: s(8) }],
      siteIndirectItems: [
        { ...tpl.siteIndirectItems[0], costPerUnit: s(14) },
        { ...tpl.siteIndirectItems[1], costPerUnit: s(10) },
      ],
      notes: 'نموذج استرشادي للسور المؤقت (تكلفة الصاج والقوائم مقسمة على 3 مشاريع) — عدّل وفق أسعارك.',
    };
  }

  if (tpl.code === 'ARC-TILE-PC') {
    return {
      ...tpl,
      materialLines: [{ ...tpl.materialLines[0], unitRate: s(24) }],
      executionMode: 'subcontractor',
      subcontractorUnitCost: s(38),
      equipmentLines: [{ ...tpl.equipmentLines[0], costPerUnit: s(4) }],
      siteIndirectItems: [
        { ...tpl.siteIndirectItems[0], costPerUnit: s(7) },
        { ...tpl.siteIndirectItems[1], costPerUnit: s(5) },
      ],
      defaultSpecSupplyRate: 0,
      notes: 'نموذج استرشادي لبند البلاط: سعر البلاط نفسه يُدخل عند تسعير المناقصة من كراسة المواصفات (PC).',
    };
  }

  if (tpl.code === 'STR-CONC') {
    return {
      ...tpl,
      materialLines: [
        { ...tpl.materialLines[0], unitRate: s(245) },
        { ...tpl.materialLines[1], unitRate: s(35) },
      ],
      laborLines: [{ ...tpl.laborLines[0], costPerUnit: s(85) }],
      equipmentLines: [{ ...tpl.equipmentLines[0], costPerUnit: s(22) }],
      siteIndirectItems: [{ ...tpl.siteIndirectItems[0], costPerUnit: s(15) }],
      notes: 'نموذج استرشادي لتحليل المتر المكعب خرسانة — عدّل وفق عرض محطة الخرسانة.',
    };
  }

  return tpl;
}

export interface TakeoffDimensionPreset {
  plotAreaSqm: number;
  footprintSqm: number;
  floorsCount: number;
  floorHeightM: number;
  hasBasement: boolean;
  hasAnnex: boolean;
  perimeterM: number;
  warehouseLengthM: number;
  warehouseWidthM: number;
  eaveHeightM: number;
  slabThicknessCm: number;
  dockDoorsCount: number;
  adminOfficeSqm: number;
  fitOutAreaSqm: number;
  partitionLengthM: number;
  fitOutRoomsCount: number;
  maintAreaSqm: number;
  maintUnitsCount: number;
}

export function estimateQuantityForTemplate(
  tpl: RateAnalysisTemplate,
  dims: TakeoffDimensionPreset,
  workNature: WorkNature,
  propertyType: BuildingSector
): { qty: number; trace: string } {
  const isIndustrial = propertyType === 'warehouses_industrial';
  const isFitOut = workNature === 'fit_out' || propertyType === 'fit_out';
  const isMaint = workNature === 'general_maintenance' || propertyType === 'general_maintenance';

  const totalFloors =
    dims.floorsCount + (dims.hasBasement ? 1 : 0) + (dims.hasAnnex ? 0.5 : 0);
  const bua = Math.max(40, dims.footprintSqm * totalFloors);
  const whArea = Math.max(80, dims.warehouseLengthM * dims.warehouseWidthM);
  const whPerim = 2 * (dims.warehouseLengthM + dims.warehouseWidthM);

  const r1 = (n: number) => Math.max(1, Math.round(n * 10) / 10);

  if (tpl.code === 'CEN-FENCE') {
    const perim = isIndustrial ? whPerim + 24 : dims.perimeterM;
    return {
      qty: r1(perim),
      trace: `محيط السور المؤقت للموقع = ${perim} م.ط`,
    };
  }
  if (tpl.unit === 'مقطوعية') {
    return { qty: 1, trace: 'مقطوعية كاملة للمشروع' };
  }
  if (tpl.code === 'CEN-EXC') {
    const depth = dims.hasBasement ? 3.8 : 1.7;
    const baseArea = isIndustrial ? whArea * 0.25 : dims.footprintSqm * 1.15;
    return {
      qty: r1(baseArea * depth),
      trace: `${Math.round(baseArea)} م² × عمق ${depth} م`,
    };
  }
  if (tpl.code === 'CEN-BCK') {
    const baseArea = isIndustrial ? whArea * 0.2 : dims.footprintSqm * 0.85;
    return { qty: r1(baseArea * 1.1), trace: `حجم ردم ودفان مضغوط حول الأساسات` };
  }
  if (tpl.code === 'STR-CONC') {
    const ratio = propertyType === 'commercial_buildings' ? 0.44 : propertyType === 'residential_villas' ? 0.37 : 0.41;
    return { qty: r1(bua * ratio), trace: `مسطح ${Math.round(bua)} م² × ${ratio} م³/م²` };
  }
  if (tpl.code === 'STR-REB') {
    const ratio = propertyType === 'commercial_buildings' ? 0.44 : 0.38;
    const kgPerM3 = propertyType === 'commercial_buildings' ? 135 : 120;
    return { qty: r1((bua * ratio * kgPerM3) / 1000), trace: `${kgPerM3} كجم/م³ حديد على الخرسانة` };
  }
  if (tpl.code === 'ARC-TILE-PC') {
    const area = isFitOut
      ? dims.fitOutAreaSqm
      : isMaint
        ? dims.maintAreaSqm * 0.4
        : bua * 0.85;
    return { qty: r1(area), trace: `مساحة تبليط صافية التقدير` };
  }
  if (tpl.code === 'MEP-LGT-PC') {
    const pts = isFitOut
      ? Math.max(8, Math.round(dims.fitOutAreaSqm / 6))
      : Math.max(12, Math.round(bua / 8));
    return { qty: pts, trace: `تقدير ~1 نقطة إنارة لكل 6–8 م²` };
  }
  if (tpl.code === 'MEP-SAN-PC') {
    const sets = isFitOut
      ? Math.max(2, Math.round(dims.fitOutRoomsCount / 2))
      : Math.max(4, totalFloors * 3);
    return { qty: sets, trace: `تقدير عدد دورات المياه والمغاسل` };
  }
  if (tpl.code === 'PEB-STL') {
    const tons = (whArea * (dims.eaveHeightM >= 10 ? 45 : 36)) / 1000;
    return { qty: r1(tons), trace: `هنجر ${whArea} م² × معدل الحديد` };
  }
  if (tpl.code === 'PEB-PNL') {
    return {
      qty: r1(whArea * 1.05 + whPerim * Math.max(2, dims.eaveHeightM - 2.4)),
      trace: `سقف 1.05 + جدران علوية`,
    };
  }
  if (tpl.code === 'FIT-GYP') {
    return {
      qty: r1(dims.fitOutAreaSqm + dims.partitionLengthM * dims.floorHeightM),
      trace: `أسقف ${dims.fitOutAreaSqm} م² + قواطع ${Math.round(dims.partitionLengthM * dims.floorHeightM)} م²`,
    };
  }
  if (tpl.code === 'MNT-WPR' || tpl.category === 'waterproofing_insulation') {
    const a = isMaint ? dims.maintAreaSqm * 0.45 : dims.footprintSqm * 1.25;
    return { qty: r1(a), trace: `مساحة السطح ودورات المياه` };
  }

  return {
    qty: r1(isFitOut ? dims.fitOutAreaSqm : isMaint ? dims.maintAreaSqm * 0.3 : bua * 0.5),
    trace: 'تقدير هندسي قياسي — عدّل الكمية حسب المخطط',
  };
}

export function categoryLabel(cat: BoqCategory): string {
  return cat;
}
