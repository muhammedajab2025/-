export type CountryCode = 'SA' | 'AE' | 'KW' | 'QA' | 'BH' | 'OM' | 'SD';

export interface CountryProfile {
  code: CountryCode;
  name: string;
  currencySymbol: string;
  currencyCode: string;
  currencyName: string;
  /** Multiplier from SAR baseline to keep benchmark magnitudes realistic per currency */
  rateFromSar: number;
  vatRate: number;
  defaultBidBondPct: number;
  tenderAuthority: string;
  tenderPlatform: string;
  contractorGrade: string;
  buildingCode: string;
  laborAuthority: string;
  cities: [string, string, string];
  sampleClients: [string, string, string];
  sampleProjects: [string, string, string, string, string, string];
  sampleTenders: [string, string, string, string];
}

export const COUNTRY_PROFILES: Record<CountryCode, CountryProfile> = {
  SA: {
    code: 'SA',
    name: 'المملكة العربية السعودية',
    currencySymbol: 'ر.س',
    currencyCode: 'SAR',
    currencyName: 'ريال سعودي',
    rateFromSar: 1,
    vatRate: 15,
    defaultBidBondPct: 2,
    tenderAuthority: 'نظام المنافسات والمشتريات الحكومية',
    tenderPlatform: 'منصة اعتماد',
    contractorGrade: 'تصنيف الدرجة الأولى — بلدي',
    buildingCode: 'كود البناء السعودي (SBC)',
    laborAuthority: 'التأمينات الاجتماعية (GOSI)',
    cities: ['الرياض · حي العليا', 'الدمام · الواجهة البحرية', 'جدة · الشاطئ'],
    sampleClients: ['دار الأركان للتطوير', 'أمانة المنطقة الشرقية', 'شركة العليا العقارية'],
    sampleProjects: [
      'مجمع النخيل السكني',
      'جسر الخليج البحري',
      'برج العليا الإداري',
      'مركز الملك عبدالله اللوجستي',
      'مبنى العيادات التخصصية',
      'تطوير محطة المياه الجنوبية',
    ],
    sampleTenders: [
      'إنشاء مبنى بلدية القطاع الشمالي',
      'توسعة الميناء الشرقي',
      'تطوير الواجهة البحرية بالخبر',
      'مجمع المدارس النموذجية',
    ],
  },
  AE: {
    code: 'AE',
    name: 'الإمارات العربية المتحدة',
    currencySymbol: 'د.إ',
    currencyCode: 'AED',
    currencyName: 'درهم إماراتي',
    rateFromSar: 0.98,
    vatRate: 5,
    defaultBidBondPct: 5,
    tenderAuthority: 'لائحة المشتريات الاتحادية',
    tenderPlatform: 'منصة المشتريات الرقمية',
    contractorGrade: 'رخصة مقاولات الفئة الأولى',
    buildingCode: 'كود البناء الإماراتي الموحد',
    laborAuthority: 'وزارة الموارد البشرية والتوطين (MOHRE)',
    cities: ['دبي · الخليج التجاري', 'أبوظبي · جزيرة الريم', 'الشارقة · الجادة'],
    sampleClients: ['شركة إعمار للتطوير', 'دائرة البلديات والنقل', 'الدار العقارية'],
    sampleProjects: [
      'أبراج الخليج التجاري',
      'جسر جزيرة الريم البحري',
      'المجمع الإداري الذكي بأبوظبي',
      'مركز دبي اللوجستي الجنوبي',
      'مستشفى الجادة التخصصي',
      'محطة تحلية المياه الشرقية',
    ],
    sampleTenders: [
      'توسعة ميناء خليفة — الرصيف الثالث',
      'تطوير واجهة الكورنيش البحرية',
      'إنشاء مركز خدمات البلدية بالشارقة',
      'مجمع المدارس المستدامة',
    ],
  },
  KW: {
    code: 'KW',
    name: 'دولة الكويت',
    currencySymbol: 'د.ك',
    currencyCode: 'KWD',
    currencyName: 'دينار كويتي',
    rateFromSar: 0.082,
    vatRate: 0,
    defaultBidBondPct: 2,
    tenderAuthority: 'قانون المناقصات العامة رقم 49/2016',
    tenderPlatform: 'الجهاز المركزي للمناقصات العامة',
    contractorGrade: 'تصنيف الدرجة الأولى — لجنة التصنيف',
    buildingCode: 'مواصفات وزارة الأشغال العامة (MPW)',
    laborAuthority: 'المؤسسة العامة للتأمينات الاجتماعية',
    cities: ['مدينة الكويت · شرق', 'الأحمدي · ميناء عبدالله', 'الجهراء · المطلاع'],
    sampleClients: ['وزارة الأشغال العامة', 'شركة البترول الوطنية', 'المؤسسة العامة للرعاية السكنية'],
    sampleProjects: [
      'مدينة المطلاع السكنية — القطاع N4',
      'تطوير جسر الصبية البحري',
      'برج الأعمال المركزي — شرق',
      'المستودعات اللوجستية بالأحمدي',
      'مركز الرعاية الصحية التخصصي',
      'محطة الضخ والمعالجة الشمالية',
    ],
    sampleTenders: [
      'إنشاء مبنى مركز الخدمات الحكومي',
      'توسعة رصيف ميناء الشويخ',
      'تأهيل الواجهة البحرية بالسالمية',
      'مجمع المدارس الحديثة بالجهراء',
    ],
  },
  QA: {
    code: 'QA',
    name: 'دولة قطر',
    currencySymbol: 'ر.ق',
    currencyCode: 'QAR',
    currencyName: 'ريال قطري',
    rateFromSar: 0.97,
    vatRate: 0,
    defaultBidBondPct: 2,
    tenderAuthority: 'قانون تنظيم المناقصات والمزايدات 24/2015',
    tenderPlatform: 'منصة المناقصات الحكومية (مناقصات)',
    contractorGrade: 'تصنيف الفئة الأولى — وزارة المالية',
    buildingCode: 'مواصفات قطر للإنشاءات (QCS)',
    laborAuthority: 'وزارة العمل والهيئة العامة للتقاعد',
    cities: ['الدوحة · لوسيل', 'الوكرة · المنطقة اللوجستية', 'الخور · الواجهة الشمالية'],
    sampleClients: ['أشغال — هيئة الأشغال العامة', 'شركة الديار القطرية', 'مواني قطر'],
    sampleProjects: [
      'مجمع لوسيل السكني الفاخر',
      'تقاطع الوكرة البحري',
      'برج الخليج الإداري بالدفنة',
      'مركز راس لفان اللوجستي',
      'العيادات التخصصية بالدوحة',
      'محطة مياه الخور الاستراتيجية',
    ],
    sampleTenders: [
      'تطوير البنية التحتية بالمنطقة الحرة',
      'توسعة محطة الحاويات بميناء حمد',
      'تأهيل كورنيش الخور البحري',
      'مجمع المدارس النموذجية بالريان',
    ],
  },
  BH: {
    code: 'BH',
    name: 'مملكة البحرين',
    currencySymbol: 'د.ب',
    currencyCode: 'BHD',
    currencyName: 'دينار بحريني',
    rateFromSar: 0.1,
    vatRate: 10,
    defaultBidBondPct: 1,
    tenderAuthority: 'مرسوم تنظيم المناقصات والمزايدات الحكومية',
    tenderPlatform: 'مجلس المناقصات والمزايدات',
    contractorGrade: 'تصنيف الفئة الممتازة (AA)',
    buildingCode: 'اشتراطات التخطيط العمراني البحرينية',
    laborAuthority: 'الهيئة العامة للتأمين الاجتماعي (SIO)',
    cities: ['المنامة · خليج البحرين', 'المحرق · ديار المحرق', 'الرفاع · المدينة الجنوبية'],
    sampleClients: ['وزارة الأشغال البحرينية', 'شركة ديار المحرق', 'ممتلكات البحرين'],
    sampleProjects: [
      'حي ديار المحرق السكني',
      'تطوير جسر المحرق الشمالي',
      'برج خليج البحرين الإداري',
      'المنطقة اللوجستية بالحد',
      'مركز الرفاع الطبي التخصصي',
      'محطة تحلية الدور — المرحلة الثالثة',
    ],
    sampleTenders: [
      'إنشاء مبنى بلدية المنامة المركزي',
      'توسعة رصيف ميناء خليفة بن سلمان',
      'تطوير الواجهة البحرية بالمحرق',
      'مجمع المدارس الحكومية بمدينة سلمان',
    ],
  },
  OM: {
    code: 'OM',
    name: 'سلطنة عُمان',
    currencySymbol: 'ر.ع',
    currencyCode: 'OMR',
    currencyName: 'ريال عُماني',
    rateFromSar: 0.103,
    vatRate: 5,
    defaultBidBondPct: 1,
    tenderAuthority: 'قانون المناقصات العُماني',
    tenderPlatform: 'منصة إسناد — مجلس المناقصات',
    contractorGrade: 'تصنيف الدرجة الممتازة — مجلس المناقصات',
    buildingCode: 'اللائحة التنظيمية للبناء بمسقط',
    laborAuthority: 'صندوق الحماية الاجتماعية',
    cities: ['مسقط · الخوير', 'صحار · المنطقة الحرة', 'صلالة · الميناء الجنوبي'],
    sampleClients: ['وزارة النقل والاتصالات وتقنية المعلومات', 'مجموعة عمران', 'أسياد للموانئ'],
    sampleProjects: [
      'مجمع مدينة السلطان هيثم السكني',
      'جسر صحار الساحلي',
      'برج الأعمال المركزي بالخوير',
      'المركز اللوجستي بميناء صلالة',
      'مبنى العيادات التخصصية بمسقط',
      'تطوير شبكة مياه محافظة ظفار',
    ],
    sampleTenders: [
      'إنشاء مركز الخدمات البلدية بنزوى',
      'توسعة أرصفة ميناء الدقم التجاري',
      'تطوير الكورنيش البحري بمطرح',
      'مجمع المدارس النموذجية بصحار',
    ],
  },
  SD: {
    code: 'SD',
    name: 'جمهورية السودان',
    currencySymbol: 'ج.س',
    currencyCode: 'SDG',
    currencyName: 'جنيه سوداني',
    rateFromSar: 160,
    vatRate: 17,
    defaultBidBondPct: 2,
    tenderAuthority: 'قانون الشراء والتعاقد والتخلص من الفائض',
    tenderPlatform: 'وحدة الشراء والتعاقد القومية',
    contractorGrade: 'تصنيف الفئة الأولى — اتحاد المقاولين السودانيين',
    buildingCode: 'مواصفات وزارة التخطيط العمراني والمرافق',
    laborAuthority: 'الصندوق القومي للتأمين الاجتماعي',
    cities: ['الخرطوم · المقرن', 'بورتسودان · الميناء الجنوبي', 'ود مدني · طريق النيل'],
    sampleClients: ['هيئة الموانئ البحرية السودانية', 'وزارة البنى التحتية والنقل', 'مجموعة دال العقارية'],
    sampleProjects: [
      'مجمع المقرن السكني والتجاري',
      'تأهيل جسر النيل الأزرق',
      'برج النيلين الإداري',
      'المنطقة اللوجستية ببورتسودان',
      'مركز الرعاية التخصصي بمدني',
      'محطة مياه بحري الكبرى',
    ],
    sampleTenders: [
      'إنشاء مجمع الخدمات الإدارية بالخرطوم',
      'توسعة محطة الحاويات بميناء بورتسودان',
      'تأهيل طريق النيل السريع — المرحلة الثانية',
      'مجمع المدارس النموذجية بولاية الجزيرة',
    ],
  },
};

export const COUNTRY_LIST: CountryProfile[] = [
  COUNTRY_PROFILES.SA,
  COUNTRY_PROFILES.AE,
  COUNTRY_PROFILES.KW,
  COUNTRY_PROFILES.QA,
  COUNTRY_PROFILES.BH,
  COUNTRY_PROFILES.OM,
  COUNTRY_PROFILES.SD,
];

export function formatCompactCurrency(amount: number, country: CountryProfile): string {
  if (!Number.isFinite(amount)) return `0 ${country.currencySymbol}`;
  const abs = Math.abs(amount);
  if (abs >= 1_000_000_000) {
    const b = amount / 1_000_000_000;
    return `${b.toFixed(b >= 10 ? 1 : 2).replace(/\.0+$/, '')}B ${country.currencySymbol}`;
  }
  if (abs >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${m.toFixed(m >= 10 ? 1 : 2).replace(/\.0+$/, '')}M ${country.currencySymbol}`;
  }
  if (abs >= 1_000) {
    return `${Math.round(amount / 1_000)}K ${country.currencySymbol}`;
  }
  return `${Math.round(amount).toLocaleString('en-US')} ${country.currencySymbol}`;
}

export function formatFullCurrency(amount: number, country: CountryProfile): string {
  if (!Number.isFinite(amount)) return `0 ${country.currencySymbol}`;
  const decimals = country.code === 'KW' || country.code === 'BH' || country.code === 'OM' ? 0 : 0;
  return `${Number(amount.toFixed(decimals)).toLocaleString('en-US')} ${country.currencySymbol}`;
}
