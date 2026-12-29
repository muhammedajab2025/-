import type { CountryCode, CountryProfile } from './countries';
import type {
  AuthorityRequirementStage,
  BoqCategory,
  BuildingSector,
} from '../types/erp';

export interface GeneratedBoqLine {
  code: string;
  description: string;
  category: BoqCategory;
  unit: string;
  estimatedQty: number;
  wastePct: number;
  materialUnitCost: number;
  laborUnitCost: number;
  equipmentUnitCost: number;
  subcontractUnitCost: number;
  indirectPct: number;
  profitMarginPct: number;
  notes: string;
}

export interface AuthorityBlueprintItem {
  authorityName: string;
  requirementTitle: string;
  stage: AuthorityRequirementStage;
  mandatory: boolean;
  estimatedFee: number;
  notes: string;
}

export interface SectorTakeoffParams {
  sector: BuildingSector;
  // Villas & Residential/Commercial Buildings
  plotAreaSqm: number;
  footprintSqm: number;
  floorsCount: number;
  floorHeightM: number;
  hasBasement: boolean;
  hasAnnex: boolean;
  perimeterM: number;
  finishGrade: 'economy' | 'standard' | 'luxury';
  hasElevator: boolean;
  // Warehouses & Industrial
  warehouseLengthM: number;
  warehouseWidthM: number;
  eaveHeightM: number;
  slabThicknessCm: number;
  dockDoorsCount: number;
  adminOfficeSqm: number;
  // Fit-Out
  fitOutAreaSqm: number;
  fitOutSubtype: 'offices' | 'retail' | 'restaurant' | 'clinic';
  partitionLengthM: number;
  fitOutRoomsCount: number;
  // General Maintenance
  maintAreaSqm: number;
  maintUnitsCount: number;
  maintScope: 'comprehensive' | 'waterproofing_concrete' | 'mep_overhaul' | 'facade_finishes';
  // Common Commercial Settings
  indirectPct: number;
  profitMarginPct: number;
}

export const DEFAULT_TAKEOFF_PARAMS: SectorTakeoffParams = {
  sector: 'residential_villas',
  plotAreaSqm: 500,
  footprintSqm: 280,
  floorsCount: 2,
  floorHeightM: 3.4,
  hasBasement: false,
  hasAnnex: true,
  perimeterM: 90,
  finishGrade: 'standard',
  hasElevator: false,
  warehouseLengthM: 60,
  warehouseWidthM: 30,
  eaveHeightM: 9,
  slabThicknessCm: 20,
  dockDoorsCount: 4,
  adminOfficeSqm: 180,
  fitOutAreaSqm: 260,
  fitOutSubtype: 'offices',
  partitionLengthM: 48,
  fitOutRoomsCount: 6,
  maintAreaSqm: 1200,
  maintUnitsCount: 8,
  maintScope: 'comprehensive',
  indirectPct: 12,
  profitMarginPct: 18,
};

function scaleSar(sarAmount: number, country: CountryProfile): number {
  const val = sarAmount * country.rateFromSar;
  if (val >= 1000) return Math.round(val / 10) * 10;
  if (val >= 100) return Math.round(val);
  if (val >= 10) return Math.round(val * 10) / 10;
  return Math.round(val * 100) / 100;
}

function roundQty(qty: number): number {
  return Math.max(1, Math.round(qty * 10) / 10);
}

interface CountryAuthorities {
  municipality: string;
  civilDefense: string;
  powerWater: string;
  insuranceOrWarranty: string;
  industrialEnv: string;
  laborOrSafety: string;
}

const COUNTRY_AUTHORITIES: Record<CountryCode, CountryAuthorities> = {
  SA: {
    municipality: 'منصة بلدي / أمانة المنطقة',
    civilDefense: 'الدفاع المدني — منصة سلامة',
    powerWater: 'الشركة السعودية للكهرباء (SEC) وشركة المياه الوطنية (NWC)',
    insuranceOrWarranty: 'التأمين الإلزامي للعيوب الخفية (ملاذ) + مكتب هندسي مشرف',
    industrialEnv: 'الهيئة السعودية للمدن الصناعية (مدن) والمركز الوطني للرقابة البيئية',
    laborOrSafety: 'برنامج التخلص من مخلفات البناء + التأمينات والسلامة الميدانية',
  },
  AE: {
    municipality: 'البلدية / دائرة التخطيط العمراني (بوابة التراخيص)',
    civilDefense: 'هيئة الدفاع المدني الإماراتية (DCD / ADCD)',
    powerWater: 'هيئة الكهرباء والمياه (DEWA / ADDC / SEWA)',
    insuranceOrWarranty: 'تأمين جميع مخاطر المقاولين (CAR) واعتماد الاستشاري',
    industrialEnv: 'دائرة التنمية الاقتصادية + المناطق الحرة وهيئة البيئة',
    laborOrSafety: 'تصاريح النقل الثقيل وإدارة النفايات الإنشائية (تدوير)',
  },
  KW: {
    municipality: 'بلدية الكويت — قطاع التنظيم العمراني والتراخيص',
    civilDefense: 'قوة الإطفاء العام — قطاع الوقاية',
    powerWater: 'وزارة الكهرباء والماء والطاقة المتجددة (MEW)',
    insuranceOrWarranty: 'إشراف مكتب هندسي مرخص وشهادة أوصاف البناء',
    industrialEnv: 'الهيئة العامة للصناعة والهيئة العامة للبيئة',
    laborOrSafety: 'فحوصات التربة ومختبرات وزارة الأشغال العامة',
  },
  QA: {
    municipality: 'وزارة البلدية — مجمع رخص البناء',
    civilDefense: 'الإدارة العامة للدفاع المدني — قطر',
    powerWater: 'المؤسسة العامة القطرية للكهرباء والماء (كهرماء)',
    insuranceOrWarranty: 'اعتماد الاستشاري وشهادة إتمام البناء',
    industrialEnv: 'وزارة التجارة والصناعة (مناطق) ووزارة البيئة',
    laborOrSafety: 'اعتماد مخلفات البناء وفق مواصفات قطر (QCS)',
  },
  BH: {
    municipality: 'شؤون البلديات والتخطيط العمراني — نظام بنايات',
    civilDefense: 'الإدارة العامة للدفاع المدني — البحرين',
    powerWater: 'هيئة الكهرباء والماء (EWA)',
    insuranceOrWarranty: 'إشراف المكتب الهندسي وتأمين المسؤولية المدنية',
    industrialEnv: 'وزارة الصناعة والتجارة والمجلس الأعلى للبيئة',
    laborOrSafety: 'تصريح الحفر والطرق (وزارة الأشغال)',
  },
  OM: {
    municipality: 'بلدية مسقط / البلديات الإقليمية — استثمر بسهولة',
    civilDefense: 'هيئة الدفاع المدني والإسعاف',
    powerWater: 'مجموعة نما لخدمات الكهرباء والمياه',
    insuranceOrWarranty: 'تأمين أخطار المقاولات واعتماد الإشراف الهندسي',
    industrialEnv: 'المؤسسة العامة للمناطق الصناعية (مدائن) وهيئة البيئة',
    laborOrSafety: 'تصاريح نقل المخلفات والسلامة المرورية',
  },
  SD: {
    municipality: 'وزارة التخطيط العمراني والأراضي والمحلية',
    civilDefense: 'قوات الدفاع المدني — الوقاية والسلامة',
    powerWater: 'الشركة السودانية لتوزيع الكهرباء وهيئة المياه',
    insuranceOrWarranty: 'إشراف مهندس استشاري مسجل لدى المجلس الهندسي',
    industrialEnv: 'وزارة الصناعة والتجارة والمجلس الأعلى للبيئة',
    laborOrSafety: 'فحص التربة والخرسانة بالمختبر المركزي للمباني',
  },
};

export function buildCountryAuthorityRequirements(
  sector: BuildingSector,
  country: CountryProfile
): AuthorityBlueprintItem[] {
  const auth = COUNTRY_AUTHORITIES[country.code];
  const s = (sar: number) => scaleSar(sar, country);

  if (sector === 'residential_villas') {
    return [
      {
        authorityName: auth.municipality,
        requirementTitle: 'إصدار رخصة البناء السكنية + الرفع المساحي وتحديد الحدود',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(4800),
        notes: 'تتطلب مخطط معماري وإنشائي وكهربائي معتمد من مكتب هندسي.',
      },
      {
        authorityName: auth.insuranceOrWarranty,
        requirementTitle: 'تقرير فحص التربة الجيوتقني + بوليصة التأمين الإلزامي للعيوب الخفية',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(11500),
        notes: 'إلزامي قبل صب النظافة لضمان توصية التأسيس والتأمين العشري.',
      },
      {
        authorityName: auth.laborOrSafety,
        requirementTitle: 'عقد حاوية ونقل مخلفات البناء + تسوير الموقع الوقائي',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(3200),
        notes: 'يشمل لوحة تعريف الرخصة وشهادة التخلص النظامي من الأنقاض.',
      },
      {
        authorityName: auth.powerWater,
        requirementTitle: 'طلب إيصال عداد الكهرباء والمياه (العزل الحراري مطبق)',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(8500),
        notes: 'فحص تطبيق العزل الحراري للبلوك والأسطح والزجاج المزدوج قبل الإيصال.',
      },
      {
        authorityName: auth.municipality,
        requirementTitle: 'شهادة إتمام البناء والإشغال ومطابقة الارتدادات والواجهات',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(2500),
        notes: 'تُرفق بتقارير اختبارات مكعبات الخرسانة والإشراف الهندسي.',
      },
    ];
  }

  if (sector === 'residential_buildings') {
    return [
      {
        authorityName: auth.municipality,
        requirementTitle: 'رخصة إنشاء مبنى سكني متعدد الأدوار + اعتماد مواقف السيارات',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(14000),
        notes: 'مراجعة معامل التغطية، الارتدادات، وعدد المواقف لكل وحدة سكنية.',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'اعتماد مخططات السلامة ومكافحة الحريق (أدراج طوارئ + خراطيم + إنذار)',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(9500),
        notes: 'مراجعة من مكتب سلامة معتمد لنظام الإنذار وصناديق الحريق ومقاومة الحريق للأبواب.',
      },
      {
        authorityName: auth.insuranceOrWarranty,
        requirementTitle: 'فحص تربة (2-3 جَسّات) + تأمين العيوب الخفية ومختبر الخرسانة والحديد',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(28000),
        notes: 'أخذ عينات مكعبات لكل صبة واختبار شد لحديد التسليح ومضخات المياه.',
      },
      {
        authorityName: auth.powerWater,
        requirementTitle: 'تمديد لوحة العدادات المجمعة (Meter Bank) + خزان وصرف رئيسي',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(22000),
        notes: 'تنسيق موافقة الأحمال الكهربائية وتخصيص مسار الكابل من الشبكة.',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'معاينة الدفاع المدني النهائية وشهادة كفاءة المصاعد والإنذار',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(5500),
        notes: 'شرط أساسي قبل إصدار شهادة الإشغال من البلدية.',
      },
    ];
  }

  if (sector === 'commercial_buildings') {
    return [
      {
        authorityName: auth.municipality,
        requirementTitle: 'رخصة البناء التجاري + اعتماد الواجهات التجارية واللوحات والمواقف',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(24000),
        notes: 'يشمل متطلبات الوصول الشامل لذوي الإعاقة (رامبات ومصاعد ومواقف).',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'رخصة واعتماد أنظمة الإطفاء بالرش الآلي (Sprinklers) والإنذار المعنون',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(18500),
        notes: 'عقد صيانة وتشغيل مع جهة معتمدة واختبار ضغط الشبكة ومضخات الحريق.',
      },
      {
        authorityName: auth.powerWater,
        requirementTitle: 'غرفة محول كهربائي (Substation) / رفع الأحمال التجارية والمياه',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(48000),
        notes: 'توفير غرفة المحول على حدود العقار وفق اشتراطات شركة الكهرباء.',
      },
      {
        authorityName: auth.insuranceOrWarranty,
        requirementTitle: 'فحص التربة والاختبارات الميكانيكية والكيميائية + التأمين الشامل للمشروع',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(32000),
        notes: 'تغطية تأمينية طوال مدة البناء واختبارات فحص جودة الواجهات (Water/Wind Test).',
      },
      {
        authorityName: auth.municipality,
        requirementTitle: 'شهادة الإتمام النهائية وربط أنظمة المراقبة والأمن التجاري',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(6500),
        notes: 'تأهيل المبنى لإصدار الرخص التجارية للمستأجرين.',
      },
    ];
  }

  if (sector === 'warehouses_industrial') {
    return [
      {
        authorityName: auth.industrialEnv,
        requirementTitle: 'رخصة الإنشاء الصناعية / اللوجستية + دراسة الأثر البيئي والتهوية',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(26000),
        notes: 'اعتماد نوع التخزين/التصنيع، المساحات الارتدادية لشاحنات التفريغ، ومناطق التهوية.',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'تصميم واعتماد منظومة خطورة التخزين العالية (UL/FM Pumps + ESFR Sprinklers)',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(34000),
        notes: 'إلزامي لجميع المستودعات والمصانع: خزان حريق مستقل + طلاء مقاوم للحريق للحديد عند اللزوم.',
      },
      {
        authorityName: auth.insuranceOrWarranty,
        requirementTitle: 'اختبارات التربة الثقيلة + فحص لحامات الهيكل الحديدي (NDT / UT) والأرضيات',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(22000),
        notes: 'فحص الشد على مسامير التثبيت (Anchor Bolts) وفحص مكعبات الخرسانة للأرضية الصناعية.',
      },
      {
        authorityName: auth.powerWater,
        requirementTitle: 'اعتماد أحمال الثلاثة فاز الصناعية (3-Phase) + معالجة الصرف الصناعي / الزيوت',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(42000),
        notes: 'تركيب مصائد زيوت وشحوم قبل الربط بالشبكة العامة أو الصناعية.',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'تفتيش وتجربة الضخ والرش النهائي + تصريح التشغيل الصناعي',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(9000),
        notes: 'تسليم شهادات مطابقة الساندوتش بانل غير القابل للاشتعال (PIR / Rockwool).',
      },
    ];
  }

  if (sector === 'fit_out') {
    return [
      {
        authorityName: 'إدارة المول / إدارة البرج والمجمع التجاري',
        requirementTitle: 'موافقة المخططات التنفيذية + تأمين الأعمال والعمل الليلي (Fit-Out Deposit)',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(12000),
        notes: 'يشمل حواجز الحماية (Hoarding) وتصاريح دخول العمالة والمواد خارج أوقات الذروة.',
      },
      {
        authorityName: auth.municipality,
        requirementTitle: 'تصريح تعديل/تأهيل داخلي (Renovation / Fit-Out Permit)',
        stage: 'before_start',
        mandatory: true,
        estimatedFee: s(4500),
        notes: 'ضمان عدم المساس بأي عناصر إنشائية وتطابق النشاط التجاري.',
      },
      {
        authorityName: auth.civilDefense,
        requirementTitle: 'تعديل وتمديد شبكة الرشاشات والإنذار وكواشف الدخان وخطة الإخلاء',
        stage: 'during_execution',
        mandatory: true,
        estimatedFee: s(8500),
        notes: 'مطلوب لأي تعديل في القواطع أو الأسقف المستعارة — مع مطابقة المواد المقاومة للحريق.',
      },
      {
        authorityName: auth.industrialEnv,
        requirementTitle: 'اعتماد التهوية والشفط ومصيدة الشحوم / اشتراطات الصحة (للمطاعم والعيادات)',
        stage: 'during_execution',
        mandatory: false,
        estimatedFee: s(7500),
        notes: 'يفعّل في مشاريع الضيافة والمقاهي والعيادات الطبية ومكافحة العدوى.',
      },
      {
        authorityName: 'شهادة الإتمام ومطابقة الدفاع المدني وإدارة المبنى',
        requirementTitle: 'تقرير الموازنة الهوائية للتكييف (TAB) + المخططات المنفذة As-Built',
        stage: 'before_handover',
        mandatory: true,
        estimatedFee: s(3800),
        notes: 'لازم لاسترداد مبلغ التأمين لدى إدارة المبنى وافتتاح النشاط.',
      },
    ];
  }

  // general_maintenance
  return [
    {
      authorityName: auth.municipality,
      requirementTitle: 'رخصة ترميم / صيانة واجهات وتشغيل سقالات على الرصيف العام',
      stage: 'before_start',
      mandatory: true,
      estimatedFee: s(3500),
      notes: 'مطلوبة عند وجود أعمال خارجية، سقالات على الشارع، أو معالجة هيكلية.',
    },
    {
      authorityName: auth.laborOrSafety,
      requirementTitle: 'تصريح العمل والسلامة المهنية وإدارة مخلفات الصيانة والأنقاض',
      stage: 'during_execution',
      mandatory: true,
      estimatedFee: s(2800),
      notes: 'تأمين منطقة العمل، فحص السقالات، وتأمين المسارات للمستخدمين أثناء الصيانة.',
    },
    {
      authorityName: auth.civilDefense,
      requirementTitle: 'فحص وإعادة تأهيل لوحات الإنذار ومضخات الحريق وطفايات الموقع',
      stage: 'before_handover',
      mandatory: true,
      estimatedFee: s(4200),
      notes: 'إصدار شهادة سلامة وصلاحية الأنظمة بعد أعمال الصيانة الشاملة.',
    },
    {
      authorityName: auth.insuranceOrWarranty,
      requirementTitle: 'شهادة اختبار الغمر للعزل المائي + فحص الكوابل الحراري وضمان الصيانة',
      stage: 'before_handover',
      mandatory: true,
      estimatedFee: s(2400),
      notes: 'توثيق اختبارات جودة العزل (48 ساعة غمر) والقدرة الكهربائية قبل التسليم.',
    },
  ];
}

export function computeSectorTakeoff(
  params: SectorTakeoffParams,
  country: CountryProfile
): GeneratedBoqLine[] {
  const s = (sar: number) => scaleSar(sar, country);
  const ind = params.indirectPct;
  const prof = params.profitMarginPct;
  const gradeMult =
    params.finishGrade === 'luxury' ? 1.45 : params.finishGrade === 'economy' ? 0.78 : 1;

  if (
    params.sector === 'residential_villas' ||
    params.sector === 'residential_buildings' ||
    params.sector === 'commercial_buildings'
  ) {
    const isVilla = params.sector === 'residential_villas';
    const isCommercial = params.sector === 'commercial_buildings';
    const totalFloorsFactor =
      params.floorsCount + (params.hasBasement ? 1 : 0) + (params.hasAnnex ? 0.5 : 0);
    const bua = Math.max(40, params.footprintSqm * totalFloorsFactor);
    const excavDepth = params.hasBasement ? 3.8 : 1.75;
    const excavVol = roundQty(params.footprintSqm * 1.15 * excavDepth);
    const backfillVol = roundQty(excavVol * 0.55);
    const concreteRatioPerSqm = isCommercial ? 0.44 : isVilla ? 0.37 : 0.41;
    const steelKgPerM3 = isCommercial ? 135 : isVilla ? 115 : 128;
    const concreteVol = roundQty(bua * concreteRatioPerSqm);
    const steelTons = roundQty((concreteVol * steelKgPerM3) / 1000);
    const blockArea = roundQty(bua * (isCommercial ? 1.15 : 1.45));
    const plasterArea = roundQty(blockArea * 1.9);
    const waterproofArea = roundQty(params.footprintSqm * 1.25 + params.floorsCount * 45);
    const flooringArea = roundQty(bua * 0.88 + Math.max(0, params.plotAreaSqm - params.footprintSqm) * 0.75);
    const paintArea = roundQty(plasterArea * 0.92);
    const aluminumArea = roundQty(bua * (isCommercial ? 0.28 : 0.14));
    const fenceLength = roundQty(params.perimeterM);

    const lines: GeneratedBoqLine[] = [
      {
        code: 'SITE-01',
        description: 'فحص التربة والرفع المساحي وتحديد المناسيب + مكافحة النمل الأبيض (الدفان)',
        category: 'site_enabling',
        unit: 'مقطوعية',
        estimatedQty: 1,
        wastePct: 0,
        materialUnitCost: s(isVilla ? 4500 : 12000),
        laborUnitCost: s(isVilla ? 2500 : 6000),
        equipmentUnitCost: s(isVilla ? 2000 : 5000),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `مساحة الأرض ${params.plotAreaSqm} م² · معامل أمان التأسيس`,
      },
      {
        code: 'SITE-02',
        description: 'أعمال الحفر للمناسيب التصميمية والردم على طبقات مرصوصة + ترحيل الفائض',
        category: 'site_enabling',
        unit: 'م3',
        estimatedQty: roundQty(excavVol + backfillVol * 0.35),
        wastePct: 5,
        materialUnitCost: s(14),
        laborUnitCost: s(8),
        equipmentUnitCost: s(22),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `${params.footprintSqm} م² × عمق ${excavDepth} م + ردم مدموك 95%`,
      },
      {
        code: 'STR-01',
        description: 'خرسانة النظافة والأساسات والأعمدة والأسقف (جاهزة بمضخة + هزاز)',
        category: 'structural',
        unit: 'م3',
        estimatedQty: concreteVol,
        wastePct: 5,
        materialUnitCost: s(275),
        laborUnitCost: s(95),
        equipmentUnitCost: s(42),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `مسطح مباني ${Math.round(bua)} م² × معامل ${concreteRatioPerSqm} م³/م²`,
      },
      {
        code: 'STR-02',
        description: 'توريد وتقطيع وتشكيل وتركيب حديد التسليح عالي المقاومة Grade 60',
        category: 'structural',
        unit: 'طن',
        estimatedQty: steelTons,
        wastePct: 4,
        materialUnitCost: s(2850),
        laborUnitCost: s(580),
        equipmentUnitCost: s(110),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `معدل ${steelKgPerM3} كجم/م³ خرسانة (${concreteVol} م³)`,
      },
      {
        code: 'STR-03',
        description: 'أعمال المباني بالبلوك المعزول للواجهات والبلوك الأسمنتي للقواطع الداخلية',
        category: 'structural',
        unit: 'م2',
        estimatedQty: blockArea,
        wastePct: 6,
        materialUnitCost: s(48),
        laborUnitCost: s(28),
        equipmentUnitCost: s(6),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تطابق العزل الحراري للمبنى وفق اشتراطات كفاءة الطاقة',
      },
      {
        code: 'WPR-01',
        description: 'العزل المائي والحراري (الأساسات + الحمامات + الخزان + السطح المقلوب)',
        category: 'waterproofing_insulation',
        unit: 'م2',
        estimatedQty: waterproofArea,
        wastePct: 5,
        materialUnitCost: s(62),
        laborUnitCost: s(26),
        equipmentUnitCost: s(6),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'رولات بيتومين 4 مم + عازل حراري 5 سم + حماية واختبار غمر 48 ساعة',
      },
      {
        code: 'ARC-01',
        description: 'أعمال اللياسة الداخلية والخارجية مع الشبك المجلفن وزوايا الفواصل',
        category: 'architectural',
        unit: 'م2',
        estimatedQty: plasterArea,
        wastePct: 7,
        materialUnitCost: s(16),
        laborUnitCost: s(22),
        equipmentUnitCost: s(4),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'طرطشة مسمارية + بؤج وأوتار وضبط الاستقامة بالقدة',
      },
      {
        code: 'ARC-02',
        description: 'توريد وتركيب الأرضيات والبورسلين والرخام وحوائط دورات المياه والحوش',
        category: 'architectural',
        unit: 'م2',
        estimatedQty: flooringArea,
        wastePct: 8,
        materialUnitCost: s(Math.round(95 * gradeMult)),
        laborUnitCost: s(42),
        equipmentUnitCost: s(8),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `مستوى تشطيب: ${params.finishGrade === 'luxury' ? 'فاخر' : params.finishGrade === 'economy' ? 'اقتصادي' : 'قياسي'}`,
      },
      {
        code: 'ARC-03',
        description: 'الدهانات الداخلية البلاستيكية ومعجون الأساس + دهان الواجهات / بروفايل',
        category: 'architectural',
        unit: 'م2',
        estimatedQty: paintArea,
        wastePct: 5,
        materialUnitCost: s(Math.round(18 * gradeMult)),
        laborUnitCost: s(19),
        equipmentUnitCost: s(3),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'وجه أساس + طبقتين معجون + وجهين دهان نهائي',
      },
      {
        code: 'ARC-04',
        description:
          isCommercial
            ? 'واجهات زجاج ستركشرال دبل جلاس عازل للحرارة + كلادينج ألمنيوم مقاوم للحريق'
            : 'أعمال الألمنيوم للنوافذ دبل جلاس عازل للحرارة + الأبواب الخشبية والحديدية',
        category: isCommercial ? 'architectural' : 'fitout_joinery',
        unit: 'م2',
        estimatedQty: aluminumArea,
        wastePct: 3,
        materialUnitCost: s(isCommercial ? 540 : Math.round(420 * gradeMult)),
        laborUnitCost: s(110),
        equipmentUnitCost: s(35),
        subcontractUnitCost: s(120),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'مقاطع عازلة حرارياً مع إكسسوارات أصلية وضمان التسرب',
      },
      {
        code: 'MEP-01',
        description: 'الأعمال الكهربائية المتكاملة (تأسيس، كابلات رئيسية، لوحات توزيع، إنارة، تيار خفيف)',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(bua),
        wastePct: 4,
        materialUnitCost: s(isCommercial ? 145 : Math.round(98 * gradeMult)),
        laborUnitCost: s(isCommercial ? 68 : 48),
        equipmentUnitCost: s(12),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `يشمل لوحات التوزيع الرئيسية والفرعية والتأريض لكل ${Math.round(bua)} م²`,
      },
      {
        code: 'MEP-02',
        description: 'أعمال السباكة والتغذية والصرف الصحي ومضخات المياه والمضخة الغاطسة والأطقم',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(bua),
        wastePct: 4,
        materialUnitCost: s(Math.round(82 * gradeMult)),
        laborUnitCost: s(42),
        equipmentUnitCost: s(8),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'اختبار ضغط المواسير الحرارية قبل الإغلاق',
      },
      {
        code: 'MEP-03',
        description: isCommercial
          ? 'منظومة التكييف المركزي / VRF + تمديدات مكافحة الحريق والإنذار وفق الدفاع المدني'
          : 'أعمال التكييف (سبليت / مخفي دكت) والتأسيس النحاسي والعزل والتهوية',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(bua),
        wastePct: 3,
        materialUnitCost: s(isCommercial ? 210 : Math.round(125 * gradeMult)),
        laborUnitCost: s(isCommercial ? 75 : 40),
        equipmentUnitCost: s(18),
        subcontractUnitCost: s(isCommercial ? 45 : 0),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: isCommercial ? 'شامل خزان ومضخة ورشاشات الحريق المعتمدة' : 'حساب الأحمال الحرارية حسب المساحة',
      },
      {
        code: 'EXT-01',
        description: 'بناء الأسوار الخارجية مع الميدات والأعمدة والتلييس والبوابات والإنترلوك',
        category: 'external_site',
        unit: 'م.ط',
        estimatedQty: fenceLength,
        wastePct: 5,
        materialUnitCost: s(680),
        laborUnitCost: s(310),
        equipmentUnitCost: s(75),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `محيط السور ${fenceLength} م.ط شامل الميده والدهان والإنارة الخارجية`,
      },
    ];

    if (params.hasElevator || !isVilla) {
      lines.push({
        code: 'MEP-ELV',
        description: `توريد وتركيب وفحص مصعد ${isCommercial ? 'تجاري/بانورامي' : 'ركاب'} (${params.floorsCount + (params.hasBasement ? 1 : 0) + (params.hasAnnex ? 1 : 0)} وقفات)`,
        category: 'mep',
        unit: 'مقطوعية',
        estimatedQty: 1,
        wastePct: 0,
        materialUnitCost: s(isCommercial ? 115000 : 88000),
        laborUnitCost: s(22000),
        equipmentUnitCost: s(8000),
        subcontractUnitCost: s(15000),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'شامل شهادة السلامة وفحص الحبال وأنظمة الطوارئ',
      });
    }

    return lines;
  }

  if (params.sector === 'warehouses_industrial') {
    const area = Math.max(100, params.warehouseLengthM * params.warehouseWidthM);
    const perimeter = 2 * (params.warehouseLengthM + params.warehouseWidthM);
    const roofArea = roundQty(area * 1.05);
    const steelWallHeight = Math.max(2, params.eaveHeightM - 2.4);
    const wallCladdingArea = roundQty(perimeter * steelWallHeight);
    const dadoWallArea = roundQty(perimeter * 2.4);
    const steelKgPerSqm = params.eaveHeightM >= 10 ? 46 : 36;
    const steelTons = roundQty((area * steelKgPerSqm) / 1000);
    const slabConcrete = roundQty(area * (params.slabThicknessCm / 100));
    const footingsConcrete = roundQty(area * 0.09);

    return [
      {
        code: 'IND-SITE',
        description: 'تسوية وتمهيد الموقع الصناعي + الحفر للقواعد المنفصلة + الدفان والدمك على طبقات',
        category: 'site_enabling',
        unit: 'م2',
        estimatedQty: roundQty(area * 1.35),
        wastePct: 5,
        materialUnitCost: s(22),
        laborUnitCost: s(10),
        equipmentUnitCost: s(26),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'مساحة الهنجر + ساحات التحميل والارتدادات',
      },
      {
        code: 'IND-STR',
        description: 'قواعد خرسانية مسلحة + رقاب + ميدات محيطية + تثبيت Anchor Bolts بالمساحة',
        category: 'structural',
        unit: 'م3',
        estimatedQty: footingsConcrete,
        wastePct: 5,
        materialUnitCost: s(520),
        laborUnitCost: s(190),
        equipmentUnitCost: s(70),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'خرسانة مقاومة للأملاح مع حديد التسليح والتمبليت الدقيق',
      },
      {
        code: 'PEB-01',
        description: 'تصنيع وتوريد وتركيب الهيكل المعدني (PEB Steel Frames & Purlins) مع الطلاء الإيبوكسي',
        category: 'steel_peb',
        unit: 'طن',
        estimatedQty: steelTons,
        wastePct: 3,
        materialUnitCost: s(4950),
        laborUnitCost: s(1350),
        equipmentUnitCost: s(420),
        subcontractUnitCost: s(450),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `أبعاد ${params.warehouseLengthM}×${params.warehouseWidthM} م بارتفاع ${params.eaveHeightM} م (${steelKgPerSqm} كجم/م²)`,
      },
      {
        code: 'PEB-02',
        description: 'توريد وتركيب ألواح ساندوتش بانل عازل للحرارة ومقاوم للحريق للسقف مع فتحات إضاءة وتهوية',
        category: 'steel_peb',
        unit: 'م2',
        estimatedQty: roofArea,
        wastePct: 5,
        materialUnitCost: s(138),
        laborUnitCost: s(38),
        equipmentUnitCost: s(16),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'ساندوتش بانل سماكة 50-75 مم مع إكسسوارات الجملون والمزاريب',
      },
      {
        code: 'PEB-03',
        description: 'ساندوتش بانل للجدران + جدار بلوك مسلح بارتفاع 2.4 م سفلي (Dado Wall) للحماية',
        category: 'steel_peb',
        unit: 'م2',
        estimatedQty: roundQty(wallCladdingArea + dadoWallArea),
        wastePct: 4,
        materialUnitCost: s(118),
        laborUnitCost: s(42),
        equipmentUnitCost: s(14),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `بانل جداري ${wallCladdingArea} م² + بلوك وميده سفلية ${dadoWallArea} م²`,
      },
      {
        code: 'IND-SLAB',
        description: `أرضية صناعية خرسانية مسلحة بسمك ${params.slabThicknessCm} سم مع ألياف + هليكوبتر + فواصل قص`,
        category: 'structural',
        unit: 'م3',
        estimatedQty: slabConcrete,
        wastePct: 4,
        materialUnitCost: s(390),
        laborUnitCost: s(130),
        equipmentUnitCost: s(65),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تسوية ليزرية لتحمل الأرفف والرافعات الشوكية',
      },
      {
        code: 'IND-EPX',
        description: 'معالجة وتجهيز سطح الأرضية الصناعية + دهان إيبوكسي / هاردنر مقاوم للاحتكاك والزيوت',
        category: 'waterproofing_insulation',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 5,
        materialUnitCost: s(36),
        laborUnitCost: s(18),
        equipmentUnitCost: s(8),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تخطيط مسارات السلامة ومناطق التخزين باللون الأصفر',
      },
      {
        code: 'IND-DOCK',
        description: 'بوابات تحميل أوتوماتيكية (Sectional Overhead Doors) ومنصات تسوية Dock Levelers',
        category: 'fitout_joinery',
        unit: 'عدد',
        estimatedQty: Math.max(1, params.dockDoorsCount),
        wastePct: 0,
        materialUnitCost: s(24500),
        laborUnitCost: s(5200),
        equipmentUnitCost: s(2200),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'شامل مصدات المطاط ومواتير التشغيل الصناعية',
      },
      {
        code: 'IND-FIRE',
        description: 'منظومة الحماية من الحريق الصناعية (خزان حريق + مضخات UL/FM + شبكة رشاشات + إنذار)',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 3,
        materialUnitCost: s(92),
        laborUnitCost: s(34),
        equipmentUnitCost: s(14),
        subcontractUnitCost: s(25),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'مصممة ومعتمدة وفق خطورة التخزين ومتطلبات الدفاع المدني',
      },
      {
        code: 'IND-ELC',
        description: 'الأعمال الكهربائية الصناعية 3-Phase + كشافات High-Bay LED + اللوحات الرئيسية',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 4,
        materialUnitCost: s(68),
        laborUnitCost: s(28),
        equipmentUnitCost: s(10),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'توزيع أحمال صناعي + إنارة طوارئ ومخارج هروب',
      },
      {
        code: 'IND-ADM',
        description: 'مبنى الإدارة والمكاتب والخدمات والسباكة داخل المستودع (تشطيب متكامل)',
        category: 'fitout_joinery',
        unit: 'م2',
        estimatedQty: Math.max(20, params.adminOfficeSqm),
        wastePct: 5,
        materialUnitCost: s(980),
        laborUnitCost: s(420),
        equipmentUnitCost: s(80),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'يشمل الحمامات، البوفيه، الجبس بورد، والتكييف الإداري',
      },
      {
        code: 'IND-EXT',
        description: 'سفلتة ساحة الشاحنات الخارجية + الأرصفة + السور الصناعي وشبكة صرف الأمطار',
        category: 'external_site',
        unit: 'م2',
        estimatedQty: roundQty(area * 0.45),
        wastePct: 5,
        materialUnitCost: s(95),
        laborUnitCost: s(35),
        equipmentUnitCost: s(45),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'طبقة بيس كورس 25 سم + أسفلت سماكة 7 سم للحمولات الثقيلة',
      },
    ];
  }

  if (params.sector === 'fit_out') {
    const area = Math.max(25, params.fitOutAreaSqm);
    const partArea = roundQty(params.partitionLengthM * params.floorHeightM);
    const isRestaurant = params.fitOutSubtype === 'restaurant';
    const isClinic = params.fitOutSubtype === 'clinic';
    const isRetail = params.fitOutSubtype === 'retail';

    const lines: GeneratedBoqLine[] = [
      {
        code: 'FIT-01',
        description: 'تجهيز وحواجز الحماية (Hoarding) + الإزالة والتكسير والترحيل الليلي حسب نظام المبنى',
        category: 'site_enabling',
        unit: 'مقطوعية',
        estimatedQty: 1,
        wastePct: 0,
        materialUnitCost: s(Math.round(area * 32)),
        laborUnitCost: s(Math.round(area * 42)),
        equipmentUnitCost: s(Math.round(area * 18)),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تسوير الواجهة وتغطية الممرات وحماية الأنظمة القائمة',
      },
      {
        code: 'FIT-02',
        description: 'قواطع الجبس بورد المزدوجة مع عزل صوف صخري + قواطع زجاج سيكوريت 12 مم للمكاتب',
        category: 'fitout_joinery',
        unit: 'م2',
        estimatedQty: partArea,
        wastePct: 7,
        materialUnitCost: s(Math.round(165 * gradeMult)),
        laborUnitCost: s(82),
        equipmentUnitCost: s(12),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: `${params.partitionLengthM} م.ط × ارتفاع ${params.floorHeightM} م (${params.fitOutRoomsCount} فراغات/غرف)`,
      },
      {
        code: 'FIT-03',
        description: 'الأسقف المستعارة (جبس بورد مقاوم / بلاطات أكوستيك) مع معالجات الإضاءة المخفية',
        category: 'fitout_joinery',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 6,
        materialUnitCost: s(Math.round(92 * gradeMult)),
        laborUnitCost: s(58),
        equipmentUnitCost: s(10),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تجهيز فتحات الصيانة والتكييف والرشاشات بالليزر',
      },
      {
        code: 'FIT-04',
        description: isClinic
          ? 'أرضيات فينيل طبي معالج ضد البكتيريا (Seamless Vinyl) مع نعلات منحنية'
          : 'تجهيز وتوريد وتركيب الأرضيات (بورسلين / باركيه / موكيت مربعات / إيبوكسي)',
        category: 'architectural',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 8,
        materialUnitCost: s(Math.round(135 * gradeMult)),
        laborUnitCost: s(55),
        equipmentUnitCost: s(12),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تسوية الأرضية بالسكريد أو مونة التسوية الذاتية قبل التركيب',
      },
      {
        code: 'FIT-05',
        description: 'أعمال النجارة الديكورية، كاونتر الاستقبال، الخزائن، والأبواب المصفحة/الخشبية',
        category: 'fitout_joinery',
        unit: 'عدد',
        estimatedQty: Math.max(1, params.fitOutRoomsCount + 2),
        wastePct: 4,
        materialUnitCost: s(Math.round(4200 * gradeMult)),
        laborUnitCost: s(1450),
        equipmentUnitCost: s(350),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تشمل الكاونتر، أبواب الفراغات، والتجاليد الديكورية',
      },
      {
        code: 'FIT-ELC',
        description: 'أعمال الكهرباء والإنارة الديكورية والخطية ونقاط القوى وشبكة الداتا والكاميرات (ELV)',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 4,
        materialUnitCost: s(Math.round(195 * gradeMult)),
        laborUnitCost: s(88),
        equipmentUnitCost: s(16),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'لوحات فرعية + كابلات محكومة + شبكات Cat6 ونظام تحكم الإضاءة',
      },
      {
        code: 'FIT-HVAC',
        description: 'تعديل مخارج التكييف والدكت ومصافي الهواء وتغيير نقاط رشاشات الحريق والإنذار',
        category: 'mep',
        unit: 'م2',
        estimatedQty: roundQty(area),
        wastePct: 4,
        materialUnitCost: s(165),
        laborUnitCost: s(85),
        equipmentUnitCost: s(20),
        subcontractUnitCost: s(40),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'تطابق مخطط الدفاع المدني وإدارة المبنى مع تقرير الموازنة الهوائية',
      },
    ];

    if (isRestaurant) {
      lines.push({
        code: 'FIT-KIT',
        description: 'تأسيس المطبخ التجاري: عزل أرضيات + مصيدة شحوم + مدخنة وهود شفط + قاطع غاز آمن',
        category: 'mep',
        unit: 'مقطوعية',
        estimatedQty: 1,
        wastePct: 2,
        materialUnitCost: s(48000),
        laborUnitCost: s(16500),
        equipmentUnitCost: s(4500),
        subcontractUnitCost: s(12000),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'متطلب إلزامي لإدارة المول والدفاع المدني والبلدية للمطاعم والكافيهات',
      });
    } else if (isClinic) {
      lines.push({
        code: 'FIT-MED',
        description: 'تجهيزات العيادات التخصصية (سباكة معالجة، مغاسل حساسات، وتأسيس غازات طبية/عزل أشعة)',
        category: 'mep',
        unit: 'مقطوعية',
        estimatedQty: 1,
        wastePct: 2,
        materialUnitCost: s(42000),
        laborUnitCost: s(15000),
        equipmentUnitCost: s(4000),
        subcontractUnitCost: s(9000),
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'اشتراطات وزارة الصحة ومكافحة العدوى',
      });
    } else if (isRetail) {
      lines.push({
        code: 'FIT-FAC',
        description: 'واجهة المحل الزجاجية الكاملة (Shopfront Tempered Glass) + اللوحة المضيئة (Signage)',
        category: 'fitout_joinery',
        unit: 'م2',
        estimatedQty: roundQty(Math.sqrt(area) * params.floorHeightM * 1.1),
        wastePct: 3,
        materialUnitCost: s(680),
        laborUnitCost: s(190),
        equipmentUnitCost: s(60),
        subcontractUnitCost: 0,
        indirectPct: ind,
        profitMarginPct: prof,
        notes: 'بوابة زجاجية مزدوجة أو ستارة هوائية مع اعتماد تصميم الواجهة',
      });
    }

    return lines;
  }

  // general_maintenance
  const mArea = Math.max(50, params.maintAreaSqm);
  const units = Math.max(1, params.maintUnitsCount);
  const lines: GeneratedBoqLine[] = [
    {
      code: 'MNT-STR',
      description: 'معالجة التصدعات الإنشائية وحقن الإيبوكسي وتنظيف ودهان صدأ الحديد بمونة غير منكمشة',
      category: 'renovation_maintenance',
      unit: 'م2',
      estimatedQty: roundQty(mArea * 0.25),
      wastePct: 6,
      materialUnitCost: s(145),
      laborUnitCost: s(95),
      equipmentUnitCost: s(32),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: 'تكسير الغطاء التالف + زنك بريمر للحديد + مونة جراوت/إصلاح معتمدة',
    },
    {
      code: 'MNT-WPR',
      description: 'إزالة العزل التالف وإعادة تطبيق العزل المائي للأسطح ودورات المياه والخزانات مع اختبار غمر',
      category: 'waterproofing_insulation',
      unit: 'م2',
      estimatedQty: roundQty(mArea * 0.45),
      wastePct: 5,
      materialUnitCost: s(74),
      laborUnitCost: s(36),
      equipmentUnitCost: s(12),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: 'توريد مواد عزل إيبوكسي غذائي للخزانات وبولي يوريثان/لفائف للأسطح',
    },
    {
      code: 'MNT-ARC',
      description: 'أعمال الدهانات والترميمات للمعجون واللياسة واستبدال البلاط التالف والجبس المتضرر',
      category: 'renovation_maintenance',
      unit: 'م2',
      estimatedQty: roundQty(mArea * 0.85),
      wastePct: 6,
      materialUnitCost: s(28),
      laborUnitCost: s(32),
      equipmentUnitCost: s(6),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: `تأهيل تشطيبات ${units} وحدات / أقسام قائمة`,
    },
    {
      code: 'MNT-MEP',
      description: 'صيانة شاملة وفحص حراري للوحات الكهرباء وتجديد القواطع والسباكة ومضخات المياه',
      category: 'mep',
      unit: 'وحدة/قسم',
      estimatedQty: units,
      wastePct: 3,
      materialUnitCost: s(3400),
      laborUnitCost: s(1950),
      equipmentUnitCost: s(450),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: 'يشمل استبدال التوالف وضبط التوازن الكهربائي والصحي',
    },
    {
      code: 'MNT-HVAC',
      description: 'صيانة وتنظيف دكت التكييف وفحص الفريون والمحركات ومعايرة أنظمة الإنذار والطفايات',
      category: 'renovation_maintenance',
      unit: 'وحدة/قسم',
      estimatedQty: units,
      wastePct: 2,
      materialUnitCost: s(1850),
      laborUnitCost: s(1350),
      equipmentUnitCost: s(320),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: 'تنظيف كيماوي للفلاتر والمكثفات وشهادة جاهزية السلامة',
    },
  ];

  if (params.maintScope === 'facade_finishes') {
    lines.push({
      code: 'MNT-FAC',
      description: 'نصب سقالات خارجية + تنظيف بالضغط العالي وترميم الواجهات وإعادة الدهان/السيلكون',
      category: 'renovation_maintenance',
      unit: 'م2',
      estimatedQty: roundQty(mArea * 0.6),
      wastePct: 5,
      materialUnitCost: s(48),
      laborUnitCost: s(44),
      equipmentUnitCost: s(26),
      subcontractUnitCost: 0,
      indirectPct: ind,
      profitMarginPct: prof,
      notes: 'يشمل معالجة فواصل التمدد وموانع التسرب للزجاج والواجهات',
    });
  }

  return lines;
}

export type QuickFormulaType =
  | 'concrete_element'
  | 'masonry_wall'
  | 'slab_waterproofing'
  | 'flooring_tiles'
  | 'peb_cladding'
  | 'gypsum_ceiling_partition';

export const QUICK_FORMULA_LABELS: Record<QuickFormulaType, string> = {
  concrete_element: 'عنصر خرساني + حديد تسليح (قواعد / أعمدة / سقف)',
  masonry_wall: 'جدار بلوك + لياسة وجهين + دهان (حصر مركب)',
  slab_waterproofing: 'عزل أسطح أو خزان أو حمامات (مع وزرة التداخل)',
  flooring_tiles: 'أرضيات سيراميك / بورسلين / إيبوكسي (+ النعلات)',
  peb_cladding: 'ساندوتش بانل سقف/جدار لمستودع',
  gypsum_ceiling_partition: 'أسقف أو قواطع جبس بورد + صوف صخري (فت أوت)',
};

export interface QuickFormulaResult {
  primaryQty: number;
  primaryUnit: string;
  secondaryLabel?: string;
  secondaryQty?: number;
  secondaryUnit?: string;
  formulaTrace: string;
}

export function computeQuickElementFormula(input: {
  type: QuickFormulaType;
  lengthM: number;
  widthM: number;
  heightOrThicknessM: number;
  count: number;
  openingsSqm: number;
  rebarKgPerM3: number;
}): QuickFormulaResult {
  const L = Math.max(0, input.lengthM);
  const W = Math.max(0, input.widthM);
  const H = Math.max(0, input.heightOrThicknessM);
  const N = Math.max(1, input.count);
  const open = Math.max(0, input.openingsSqm);

  if (input.type === 'concrete_element') {
    const vol = Math.max(0, L * W * H * N);
    const tons = (vol * Math.max(60, input.rebarKgPerM3)) / 1000;
    return {
      primaryQty: Math.round(vol * 100) / 100,
      primaryUnit: 'م3',
      secondaryLabel: 'كمية حديد التسليح التقديرية',
      secondaryQty: Math.round(tons * 100) / 100,
      secondaryUnit: 'طن',
      formulaTrace: `${L} × ${W} × ${H} × ${N} = ${vol.toFixed(2)} م³ · (${input.rebarKgPerM3} كجم/م³ حديد)`,
    };
  }

  if (input.type === 'masonry_wall') {
    const grossArea = L * H * N;
    const netArea = Math.max(0, grossArea - open);
    const plasterBothFaces = netArea * 2;
    return {
      primaryQty: Math.round(netArea * 10) / 10,
      primaryUnit: 'م2',
      secondaryLabel: 'مساحة اللياسة والدهان (وجهين)',
      secondaryQty: Math.round(plasterBothFaces * 10) / 10,
      secondaryUnit: 'م2',
      formulaTrace: `(${L} × ${H} × ${N}) - ${open} فتحات = ${netArea.toFixed(1)} م² بلوك`,
    };
  }

  if (input.type === 'slab_waterproofing') {
    const flat = L * W * N;
    const skirting = 2 * (L + W) * 0.25 * N;
    const total = flat + skirting;
    return {
      primaryQty: Math.round(total * 10) / 10,
      primaryUnit: 'م2',
      secondaryLabel: 'المسطح الصافي قبل الوزرة (25 سم)',
      secondaryQty: Math.round(flat * 10) / 10,
      secondaryUnit: 'م2',
      formulaTrace: `(${L} × ${W} × ${N}) + وزرة تداخل 25 سم (${skirting.toFixed(1)} م²)`,
    };
  }

  if (input.type === 'flooring_tiles') {
    const area = L * W * N;
    const skirtingM = 2 * (L + W) * N;
    return {
      primaryQty: Math.round(area * 10) / 10,
      primaryUnit: 'م2',
      secondaryLabel: 'طول النعلات/الوزرة المحيطية',
      secondaryQty: Math.round(skirtingM * 10) / 10,
      secondaryUnit: 'م.ط',
      formulaTrace: `${L} × ${W} × ${N} = ${area.toFixed(1)} م² + ${skirtingM.toFixed(1)} م.ط نعلات`,
    };
  }

  if (input.type === 'peb_cladding') {
    const slopeFactor = 1.05;
    const area = L * W * N * slopeFactor;
    return {
      primaryQty: Math.round(area * 10) / 10,
      primaryUnit: 'م2',
      formulaTrace: `${L} × ${W} × ${N} × معامل ميول/تراكب 1.05 = ${area.toFixed(1)} م²`,
    };
  }

  // gypsum_ceiling_partition
  const area = Math.max(0, L * (H > 0 ? H : W) * N - open);
  return {
    primaryQty: Math.round(area * 10) / 10,
    primaryUnit: 'م2',
    formulaTrace: `(${L} × ${H > 0 ? H : W} × ${N}) - ${open} فتحات = ${area.toFixed(1)} م²`,
  };
}
