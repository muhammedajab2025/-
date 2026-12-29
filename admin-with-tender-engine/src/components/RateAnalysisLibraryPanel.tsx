import { useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calculator,
  CheckCircle2,
  CopyPlus,
  Layers,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import {
  PRICING_MODE_LABELS,
  QUALITY_GRADE_LABELS,
  applyOptInSampleGuideToTemplate,
  buildStandardSkeletonTemplates,
  computeRateAnalysisBreakdown,
} from '../data/rateAnalysisEngine';
import {
  BOQ_CATEGORY_LABELS,
  BUILDING_SECTOR_LABELS,
  WORK_NATURE_LABELS,
  type BoqCategory,
  type BoqPricingMode,
  type BuildingSector,
  type MaterialQualityGrade,
  type RateAnalysisCostLine,
  type RateAnalysisMaterialLine,
  type RateAnalysisScope,
  type RateAnalysisTemplate,
  type WorkNature,
} from '../types/erp';

interface RateAnalysisLibraryPanelProps {
  country: CountryProfile;
  rateLibrary: RateAnalysisTemplate[];
  canManage: boolean;
  onUpsertTemplate: (tpl: RateAnalysisTemplate) => Promise<void>;
  onDeleteTemplate: (id: string) => Promise<void>;
  onSeedSkeleton: (
    templates: RateAnalysisTemplate[],
    overwriteExisting?: boolean
  ) => Promise<void>;
}

const WORK_NATURE_OPTIONS: WorkNature[] = [
  'new_build',
  'completion',
  'fit_out',
  'general_maintenance',
];

const PROPERTY_TYPE_OPTIONS: BuildingSector[] = [
  'residential_villas',
  'residential_buildings',
  'commercial_buildings',
  'warehouses_industrial',
  'fit_out',
  'general_maintenance',
];

const BOQ_CATEGORY_OPTIONS: BoqCategory[] = [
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

const UNIT_SUGGESTIONS = ['م.ط', 'م2', 'م3', 'كجم', 'طن', 'نقطة', 'حبة', 'طقم', 'مقطوعية'];

const QUICK_LOGISTICS_SUGGESTIONS = [
  'تشوين ونقل ومناولة داخل الموقع',
  'رش مياه ومعالجة خرسانة/لياسة',
  'نظافة وتنظيف وتجميع مخلفات البند',
  'تجهيز سقالات وحماية أعمال مجاورة',
];

function createEmptyTemplate(): RateAnalysisTemplate {
  const id = `tpl_co_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    code: '',
    title: '',
    category: 'site_enabling',
    unit: 'م2',
    scope: 'sector',
    workNature: 'new_build',
    propertyType: 'residential_villas',
    pricingMode: 'analyzed_unit',
    qualityGrade: 'standard',
    materialLines: [
      {
        id: `m_${Date.now().toString(36)}`,
        name: '',
        unit: 'م2',
        qualityGrade: 'standard',
        qtyPerUnit: 1,
        unitRate: 0,
        wastePct: 5,
        reuseCycles: 1,
      },
    ],
    executionMode: 'own_crew',
    laborLines: [
      {
        id: `l_${Date.now().toString(36)}`,
        name: 'أجور طاقم التنفيذ والتركيب',
        costPerUnit: 0,
      },
    ],
    subcontractorUnitCost: 0,
    subcontractorNote: '',
    equipmentLines: [],
    siteIndirectItems: [
      {
        id: `s_${Date.now().toString(36)}`,
        name: 'تشوين ونقل للموقع + نظافة',
        costPerUnit: 0,
      },
    ],
    defaultSpecSupplyRate: 0,
    specSupplyWastePct: 5,
    applyMarkupOnSpecSupply: false,
    specHandlingPct: 5,
    generalOverheadPct: 10,
    riskPct: 5,
    profitMarginPct: 15,
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function RateAnalysisLibraryPanel({
  country,
  rateLibrary,
  canManage,
  onUpsertTemplate,
  onDeleteTemplate,
  onSeedSkeleton,
}: RateAnalysisLibraryPanelProps) {
  const [activeScope, setActiveScope] = useState<'all' | RateAnalysisScope>('all');
  const [filterWorkNature, setFilterWorkNature] = useState<'all' | WorkNature>('all');
  const [filterPropertyType, setFilterPropertyType] = useState<'all' | BuildingSector>('all');
  const [onlyUnpriced, setOnlyUnpriced] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [editorDraft, setEditorDraft] = useState<RateAnalysisTemplate | null>(null);
  const [editorError, setEditorError] = useState('');

  const enrichedList = useMemo(() => {
    return rateLibrary.map((tpl) => ({
      tpl,
      breakdown: computeRateAnalysisBreakdown(tpl),
    }));
  }, [rateLibrary]);

  const stats = useMemo(() => {
    const centralCount = rateLibrary.filter((t) => t.scope === 'central').length;
    const sectorCount = rateLibrary.filter((t) => t.scope === 'sector').length;
    const pricedCount = enrichedList.filter((x) => x.breakdown.isPriced).length;
    const unpricedCount = rateLibrary.length - pricedCount;
    return { centralCount, sectorCount, pricedCount, unpricedCount };
  }, [rateLibrary, enrichedList]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return enrichedList.filter(({ tpl, breakdown }) => {
      if (activeScope !== 'all' && tpl.scope !== activeScope) return false;
      if (
        filterWorkNature !== 'all' &&
        tpl.workNature !== 'all' &&
        tpl.workNature !== filterWorkNature
      ) {
        return false;
      }
      if (
        filterPropertyType !== 'all' &&
        tpl.propertyType !== 'all' &&
        tpl.propertyType !== filterPropertyType
      ) {
        return false;
      }
      if (onlyUnpriced && breakdown.isPriced) return false;
      if (!q) return true;
      return (
        tpl.code.toLowerCase().includes(q) ||
        tpl.title.toLowerCase().includes(q) ||
        (tpl.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [
    enrichedList,
    activeScope,
    filterWorkNature,
    filterPropertyType,
    onlyUnpriced,
    searchTerm,
  ]);

  const liveBreakdown = useMemo(
    () => (editorDraft ? computeRateAnalysisBreakdown(editorDraft) : null),
    [editorDraft]
  );

  const handleSeedSkeleton = async () => {
    setBusyAction(true);
    try {
      await onSeedSkeleton(buildStandardSkeletonTemplates(), false);
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplySampleGuide = async (tpl: RateAnalysisTemplate) => {
    setBusyAction(true);
    try {
      const guided = applyOptInSampleGuideToTemplate(tpl, country);
      await onUpsertTemplate(guided);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSeedAllSampleGuides = async () => {
    setBusyAction(true);
    try {
      const base =
        rateLibrary.length > 0 ? rateLibrary : buildStandardSkeletonTemplates();
      const guided = base.map((tpl) =>
        applyOptInSampleGuideToTemplate(tpl, country)
      );
      await onSeedSkeleton(guided, true);
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveEditor = async () => {
    if (!editorDraft) return;
    setEditorError('');
    if (!editorDraft.code.trim() || !editorDraft.title.trim()) {
      setEditorError('يرجى إدخال كود البند ووصفه الواضح قبل الحفظ.');
      return;
    }
    setBusyAction(true);
    try {
      await onUpsertTemplate({
        ...editorDraft,
        code: editorDraft.code.trim().toUpperCase(),
        title: editorDraft.title.trim(),
        materialLines: editorDraft.materialLines.filter((m) => m.name.trim()),
        laborLines: editorDraft.laborLines.filter((l) => l.name.trim()),
        equipmentLines: editorDraft.equipmentLines.filter((e) => e.name.trim()),
        siteIndirectItems: editorDraft.siteIndirectItems.filter((s) => s.name.trim()),
        updatedAt: new Date().toISOString(),
      });
      setEditorDraft(null);
    } catch (err) {
      setEditorError(err instanceof Error ? err.message : 'تعذر حفظ تحليل السعر.');
    } finally {
      setBusyAction(false);
    }
  };

  const updateMaterialLine = (
    idx: number,
    patch: Partial<RateAnalysisMaterialLine>
  ) => {
    if (!editorDraft) return;
    setEditorDraft({
      ...editorDraft,
      materialLines: editorDraft.materialLines.map((m, i) =>
        i === idx ? { ...m, ...patch } : m
      ),
    });
  };

  const updateCostLine = (
    field: 'laborLines' | 'equipmentLines' | 'siteIndirectItems',
    idx: number,
    patch: Partial<RateAnalysisCostLine>
  ) => {
    if (!editorDraft) return;
    setEditorDraft({
      ...editorDraft,
      [field]: editorDraft[field].map((line, i) =>
        i === idx ? { ...line, ...patch } : line
      ),
    });
  };

  const addCostLine = (
    field: 'laborLines' | 'equipmentLines' | 'siteIndirectItems',
    defaultName = ''
  ) => {
    if (!editorDraft) return;
    const prefix = field === 'laborLines' ? 'l' : field === 'equipmentLines' ? 'e' : 's';
    setEditorDraft({
      ...editorDraft,
      [field]: [
        ...editorDraft[field],
        {
          id: `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
          name: defaultName,
          costPerUnit: 0,
        },
      ],
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Zero-Guesswork Banner */}
      <div className="border border-sand-border rounded-2xl bg-travertine p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-ink-dark">
              <Calculator className="w-5 h-5 text-pine shrink-0" />
              <h3 className="text-lg font-extrabold">
                مكتبة تحليل الأسعار المركزية والتخصصية للشركة
              </h3>
            </div>
            <p className="text-xs text-ink-mid mt-1 leading-relaxed">
              تُبنى هذه المكتبة من أسعار مورّدي وعمالة الشركة الفعلية (صفر تخمين). يتم استخلاص سعر الوحدة الصافي في جدول الكميات تلقائياً من: المواد + التشوين والرش والنظافة + التركيب والمعدات + الإدارية + المخاطر + الربح.
            </p>
          </div>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSeedSkeleton()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-sand-border bg-ivory-card hover:border-pine text-ink-dark text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <CopyPlus className="w-3.5 h-3.5 text-pine" />
                <span>تهيئة القوالب القياسية (صفرية)</span>
              </button>
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSeedAllSampleGuides()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-ochre/40 bg-ochre-tint hover:border-ochre text-ochre text-xs font-bold whitespace-nowrap shrink-0 disabled:opacity-60"
                title="تعبئة استرشادية اختيارية لأرقام مرجعية قابلة للتعديل"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تعبئة نموذج استرشادي قابل للتعديل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditorError('');
                  setEditorDraft(createEmptyTemplate());
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-pine hover:bg-pine-hover text-white text-xs font-bold whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>تحليل بند جديد</span>
              </button>
            </div>
          )}
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-sand-soft">
          <div className="rounded-xl bg-ivory-card border border-sand-soft p-3">
            <div className="text-[11px] font-semibold text-ink-soft">المكتبة المركزية المشتركة</div>
            <div className="text-lg font-extrabold text-ink-dark font-mono tabular-nums mt-0.5">
              {stats.centralCount} بنود
            </div>
            <div className="text-[11px] text-ink-mid">سور مؤقت، تجهيز، حفر، دفان</div>
          </div>
          <div className="rounded-xl bg-ivory-card border border-sand-soft p-3">
            <div className="text-[11px] font-semibold text-ink-soft">التحليلات التخصصية للمشاريع</div>
            <div className="text-lg font-extrabold text-ink-dark font-mono tabular-nums mt-0.5">
              {stats.sectorCount} بنود
            </div>
            <div className="text-[11px] text-ink-mid">فلل، مباني، مستودعات، استكمال، فت أوت</div>
          </div>
          <div className="rounded-xl bg-pine-tint border border-pine/30 p-3">
            <div className="text-[11px] font-semibold text-pine">بنود مسعرة ومعتمدة</div>
            <div className="text-lg font-extrabold text-pine font-mono tabular-nums mt-0.5">
              {stats.pricedCount} جاهز
            </div>
            <div className="text-[11px] text-ink-mid">مستخلصة من مدخلات الشركة</div>
          </div>
          <div className="rounded-xl bg-ochre-tint border border-ochre/30 p-3">
            <div className="text-[11px] font-semibold text-ochre">بانتظار تسعير الشركة</div>
            <div className="text-lg font-extrabold text-ochre font-mono tabular-nums mt-0.5">
              {stats.unpricedCount} قوالب
            </div>
            <div className="text-[11px] text-ink-mid">مفكّكة وجاهزة لإدخال الأسعار</div>
          </div>
        </div>
      </div>

      {/* Mode Switch + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 border border-sand-border bg-travertine rounded-xl p-1">
          {(
            [
              ['all', `الكل (${rateLibrary.length})`],
              ['central', `المكتبة المركزية المشتركة (${stats.centralCount})`],
              ['sector', `المكتبة التخصصية حسب المشروع (${stats.sectorCount})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveScope(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                activeScope === key
                  ? 'bg-pine text-white'
                  : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="تصفية حسب نوع العمل"
            value={filterWorkNature}
            onChange={(e) => setFilterWorkNature(e.target.value as 'all' | WorkNature)}
            className="px-2.5 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
          >
            <option value="all">كل أنواع العمل (إنشاء / استكمال / فت أوت / صيانة)</option>
            {WORK_NATURE_OPTIONS.map((wn) => (
              <option key={wn} value={wn}>
                {WORK_NATURE_LABELS[wn]}
              </option>
            ))}
          </select>

          <select
            aria-label="تصفية حسب نوع العقار"
            value={filterPropertyType}
            onChange={(e) => setFilterPropertyType(e.target.value as 'all' | BuildingSector)}
            className="px-2.5 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
          >
            <option value="all">كل أنواع العقار</option>
            {PROPERTY_TYPE_OPTIONS.map((pt) => (
              <option key={pt} value={pt}>
                {BUILDING_SECTOR_LABELS[pt]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyUnpriced((prev) => !prev)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 ${
              onlyUnpriced
                ? 'border-ochre bg-ochre-tint text-ochre'
                : 'border-sand-border bg-travertine text-ink-mid hover:border-pine'
            }`}
          >
            {onlyUnpriced ? 'غير المسعرة فقط ✓' : 'عرض بانتظار التسعير'}
          </button>

          <div className="relative w-full sm:w-56">
            <Search className="w-4 h-4 text-ink-soft absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالكود أو البند..."
              className="w-full pr-9 pl-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs text-ink-dark focus:outline-none focus:border-pine"
            />
          </div>
        </div>
      </div>

      {/* Empty Library Onboarding */}
      {rateLibrary.length === 0 && (
        <div className="border border-dashed border-pine/40 rounded-2xl bg-ivory-card p-8 text-center flex flex-col items-center gap-3">
          <BookOpen className="w-8 h-8 text-pine" />
          <div className="text-base font-bold text-ink-dark">
            لم يتم بناء مكتبة تحليل الأسعار الخاصة بالشركة بعد
          </div>
          <p className="text-xs text-ink-mid max-w-xl leading-relaxed">
            ابدأ بتهيئة القوالب القياسية الصفرية (مثل: السور المؤقت م.ط بعدد مرات إعادة الاستخدام، الحفر، الدفان، الخرسانة، توريد وتركيب البلاط من كراسة المواصفات PC، فحوصات استكمال المشاريع المتوقفة Core Test، وهنجر المستودعات PEB) لتقوم بتعبئة أسعار مورّديك وعمالك دون أي أرقام مفروضة.
          </p>
          {canManage && (
            <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={() => void handleSeedSkeleton()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-pine hover:bg-pine-hover text-white text-xs font-bold"
              >
                <CopyPlus className="w-4 h-4" />
                <span>تهيئة القوالب القياسية الصفرية الآن</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorDraft(createEmptyTemplate())}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-sand-border bg-travertine text-ink-dark text-xs font-bold"
              >
                <Plus className="w-4 h-4" />
                <span>بناء بند من الصفر</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Structured Editor Panel */}
      {editorDraft && liveBreakdown && (
        <div className="border-2 border-pine rounded-2xl bg-ivory-card p-5 flex flex-col gap-5 shadow-sm">
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-sand-soft">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-pine" />
              <div>
                <h4 className="text-base font-extrabold text-ink-dark">
                  {rateLibrary.some((t) => t.id === editorDraft.id)
                    ? `تعديل تحليل البند: ${editorDraft.code}`
                    : 'إنشاء تحليل سعر بند جديد'}
                </h4>
                <p className="text-[11px] text-ink-mid">
                  تُحسب وحدة البند تلقائياً بالمعادلة التفصيلية: (المواد ÷ مرات إعادة الاستخدام) + تشوين/رش/نظافة + تنفيذ/معدات + كراسة PC + إدارية + مخاطر + ربح
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditorDraft(null)}
              className="p-1.5 rounded-lg text-ink-soft hover:text-ink-dark hover:bg-sand-soft"
              aria-label="إغلاق المحرر"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {editorError && (
            <div className="rounded-xl bg-terracotta-tint border border-terracotta/40 px-3 py-2 text-xs font-semibold text-terracotta">
              {editorError}
            </div>
          )}

          {/* Basic Info */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                كود البند *
              </label>
              <input
                type="text"
                value={editorDraft.code}
                onChange={(e) => setEditorDraft({ ...editorDraft, code: e.target.value })}
                placeholder="مثال: CEN-FENCE"
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-mono text-ink-dark"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                اسم ووصف البند في جدول الكميات *
              </label>
              <input
                type="text"
                value={editorDraft.title}
                onChange={(e) => setEditorDraft({ ...editorDraft, title: e.target.value })}
                placeholder="مثال: توريد وتركيب السور المؤقت بالمتر الطولي"
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs text-ink-dark"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                وحدة القياس النهائية
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={editorDraft.unit}
                  onChange={(e) => setEditorDraft({ ...editorDraft, unit: e.target.value })}
                  list="rate-unit-suggestions"
                  className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
                />
                <datalist id="rate-unit-suggestions">
                  {UNIT_SUGGESTIONS.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                نطاق المكتبة
              </label>
              <select
                value={editorDraft.scope}
                onChange={(e) => {
                  const nextScope = e.target.value as RateAnalysisScope;
                  setEditorDraft({
                    ...editorDraft,
                    scope: nextScope,
                    workNature: nextScope === 'central' ? 'all' : editorDraft.workNature === 'all' ? 'new_build' : editorDraft.workNature,
                    propertyType: nextScope === 'central' ? 'all' : editorDraft.propertyType === 'all' ? 'residential_villas' : editorDraft.propertyType,
                  });
                }}
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                <option value="central">المكتبة المركزية المشتركة</option>
                <option value="sector">مكتبة تخصصية لنوع مشروع محدد</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                نوع العمل المستهدف
              </label>
              <select
                value={editorDraft.workNature}
                onChange={(e) =>
                  setEditorDraft({ ...editorDraft, workNature: e.target.value as 'all' | WorkNature })
                }
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                <option value="all">مشترك لكل أنواع العمل</option>
                {WORK_NATURE_OPTIONS.map((wn) => (
                  <option key={wn} value={wn}>
                    {WORK_NATURE_LABELS[wn]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                نوع العقار المستهدف
              </label>
              <select
                value={editorDraft.propertyType}
                onChange={(e) =>
                  setEditorDraft({
                    ...editorDraft,
                    propertyType: e.target.value as 'all' | BuildingSector,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                <option value="all">مشترك لكل العقارات</option>
                {PROPERTY_TYPE_OPTIONS.map((pt) => (
                  <option key={pt} value={pt}>
                    {BUILDING_SECTOR_LABELS[pt]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                قسم الأعمال (BOQ)
              </label>
              <select
                value={editorDraft.category}
                onChange={(e) =>
                  setEditorDraft({ ...editorDraft, category: e.target.value as BoqCategory })
                }
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                {BOQ_CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {BOQ_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                صيغة التسعير ومنهجية احتساب البند
              </label>
              <select
                value={editorDraft.pricingMode}
                onChange={(e) =>
                  setEditorDraft({
                    ...editorDraft,
                    pricingMode: e.target.value as BoqPricingMode,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                {(['analyzed_unit', 'spec_pc_plus_install', 'lump_sum'] as BoqPricingMode[]).map(
                  (mode) => (
                    <option key={mode} value={mode}>
                      {PRICING_MODE_LABELS[mode]}
                    </option>
                  )
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-ink-mid mb-1">
                درجة مواصفات المواد
              </label>
              <select
                value={editorDraft.qualityGrade}
                onChange={(e) =>
                  setEditorDraft({
                    ...editorDraft,
                    qualityGrade: e.target.value as MaterialQualityGrade,
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-sand-border bg-travertine text-xs font-semibold text-ink-dark"
              >
                {(['economy', 'standard', 'high'] as MaterialQualityGrade[]).map((g) => (
                  <option key={g} value={g}>
                    {QUALITY_GRADE_LABELS[g]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() =>
                  setEditorDraft((prev) =>
                    prev ? applyOptInSampleGuideToTemplate(prev, country) : prev
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-ochre/40 bg-ochre-tint text-ochre text-xs font-bold hover:border-ochre"
              >
                تعبئة استرشادية لهذا البند
              </button>
            </div>
          </div>

          {/* 1. Materials (or Auxiliary Materials for PC Spec items) */}
          <div className="border border-sand-soft rounded-xl bg-travertine p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-ink-dark">
                  1) المواد المباشرة للوحدة ({editorDraft.unit}){' '}
                  {editorDraft.pricingMode === 'spec_pc_plus_install' && (
                    <span className="text-pine">
                      — مواد مساعدة للتركيب فقط (غراء، مونة، ترويبة)
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-ink-mid">
                  {editorDraft.pricingMode === 'spec_pc_plus_install'
                    ? 'تنبيه منع التكرار: لا تُدرج سعر البلاط/الإنارة/الأطقم هنا بل في خانة سعر كراسة المواصفات أدناه.'
                    : 'معادلة السطر: (الكمية × سعر المورد × (1 + الهالك%)) ÷ مرات إعادة الاستخدام (مثلاً السور المؤقت يُستخدم 3 مشاريع)'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditorDraft({
                    ...editorDraft,
                    materialLines: [
                      ...editorDraft.materialLines,
                      {
                        id: `m_${Date.now().toString(36)}`,
                        name: '',
                        unit: editorDraft.unit,
                        qualityGrade: editorDraft.qualityGrade,
                        qtyPerUnit: 1,
                        unitRate: 0,
                        wastePct: 3,
                        reuseCycles: 1,
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border hover:border-pine text-xs font-bold text-ink-dark"
              >
                <Plus className="w-3.5 h-3.5 text-pine" />
                <span>إضافة مادة</span>
              </button>
            </div>

            {editorDraft.materialLines.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="text-[11px] text-ink-soft border-b border-sand-soft">
                      <th className="py-2 px-2">اسم المادة / المساعد</th>
                      <th className="py-2 px-2">المواصفة</th>
                      <th className="py-2 px-2">الوحدة</th>
                      <th className="py-2 px-2">الكمية/وحدة</th>
                      <th className="py-2 px-2">سعر المورد</th>
                      <th className="py-2 px-2">هالك %</th>
                      <th className="py-2 px-2">مرات الاستخدام</th>
                      <th className="py-2 px-2">صافي التكلفة</th>
                      <th className="py-2 px-1" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-soft">
                    {editorDraft.materialLines.map((line, idx) => {
                      const lineCost =
                        (Math.max(0, line.qtyPerUnit) *
                          Math.max(0, line.unitRate) *
                          (1 + Math.max(0, line.wastePct) / 100)) /
                        Math.max(1, line.reuseCycles || 1);
                      return (
                        <tr key={line.id}>
                          <td className="py-1.5 px-1 min-w-[180px]">
                            <input
                              type="text"
                              value={line.name}
                              onChange={(e) => updateMaterialLine(idx, { name: e.target.value })}
                              placeholder="وصف المادة..."
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                            />
                          </td>
                          <td className="py-1.5 px-1">
                            <select
                              value={line.qualityGrade}
                              onChange={(e) =>
                                updateMaterialLine(idx, {
                                  qualityGrade: e.target.value as MaterialQualityGrade,
                                })
                              }
                              className="px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-[11px]"
                            >
                              <option value="economy">اقتصادي</option>
                              <option value="standard">متوسط</option>
                              <option value="high">عالي</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-1 w-20">
                            <input
                              type="text"
                              value={line.unit}
                              onChange={(e) => updateMaterialLine(idx, { unit: e.target.value })}
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                            />
                          </td>
                          <td className="py-1.5 px-1 w-24">
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={line.qtyPerUnit}
                              onChange={(e) =>
                                updateMaterialLine(idx, { qtyPerUnit: Number(e.target.value) || 0 })
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-1 w-28">
                            <input
                              type="number"
                              step="0.01"
                              min={0}
                              value={line.unitRate}
                              onChange={(e) =>
                                updateMaterialLine(idx, { unitRate: Number(e.target.value) || 0 })
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-1 w-20">
                            <input
                              type="number"
                              step="0.5"
                              min={0}
                              value={line.wastePct}
                              onChange={(e) =>
                                updateMaterialLine(idx, { wastePct: Number(e.target.value) || 0 })
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-1 w-20">
                            <input
                              type="number"
                              step="1"
                              min={1}
                              value={line.reuseCycles ?? 1}
                              onChange={(e) =>
                                updateMaterialLine(idx, {
                                  reuseCycles: Math.max(1, Number(e.target.value) || 1),
                                })
                              }
                              className="w-full px-2 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                            />
                          </td>
                          <td className="py-1.5 px-2 font-mono font-bold text-ink-dark tabular-nums whitespace-nowrap">
                            {lineCost.toFixed(2)}
                          </td>
                          <td className="py-1.5 px-1">
                            <button
                              type="button"
                              onClick={() =>
                                setEditorDraft({
                                  ...editorDraft,
                                  materialLines: editorDraft.materialLines.filter((_, i) => i !== idx),
                                })
                              }
                              className="p-1 text-ink-soft hover:text-terracotta"
                              aria-label="حذف سطر مادة"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 2. Site Indirects (تشوين / رش مياه / نظافة) */}
          <div className="border border-sand-soft rounded-xl bg-travertine p-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-ink-dark">
                  2) مصاريف موقعية غير مباشرة للبند (لكل {editorDraft.unit})
                </div>
                <div className="text-[11px] text-ink-mid">
                  تشوين المواد داخل الموقع، رش المياه والمعالجة، النظافة وإزالة المخلفات، الحماية المؤقتة.
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_LOGISTICS_SUGGESTIONS.map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => addCostLine('siteIndirectItems', label)}
                    className="px-2 py-1 rounded-lg bg-ivory-card border border-sand-border hover:border-pine text-[11px] font-semibold text-ink-dark"
                  >
                    + {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {editorDraft.siteIndirectItems.map((item, idx) => (
                <div key={item.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      updateCostLine('siteIndirectItems', idx, { name: e.target.value })
                    }
                    placeholder="بند مصروف موقعي (تشوين / رش / نظافة)..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={item.costPerUnit}
                    onChange={(e) =>
                      updateCostLine('siteIndirectItems', idx, {
                        costPerUnit: Number(e.target.value) || 0,
                      })
                    }
                    className="w-28 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setEditorDraft({
                        ...editorDraft,
                        siteIndirectItems: editorDraft.siteIndirectItems.filter(
                          (_, i) => i !== idx
                        ),
                      })
                    }
                    className="p-1 text-ink-soft hover:text-terracotta"
                    aria-label="حذف مصروف موقعي"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* 3. Execution (Own Crew vs Subcontractor) + Equipment */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="border border-sand-soft rounded-xl bg-travertine p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-ink-dark">
                  3) تكلفة التنفيذ والتركيب (لكل {editorDraft.unit})
                </div>
                <div className="inline-flex rounded-lg border border-sand-border bg-ivory-card p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setEditorDraft({ ...editorDraft, executionMode: 'own_crew' })}
                    className={`px-2.5 py-1 rounded-md font-bold ${
                      editorDraft.executionMode === 'own_crew'
                        ? 'bg-pine text-white'
                        : 'text-ink-mid'
                    }`}
                  >
                    عمالة الشركة
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditorDraft({ ...editorDraft, executionMode: 'subcontractor' })
                    }
                    className={`px-2.5 py-1 rounded-md font-bold ${
                      editorDraft.executionMode === 'subcontractor'
                        ? 'bg-pine text-white'
                        : 'text-ink-mid'
                    }`}
                  >
                    مقاول باطن
                  </button>
                </div>
              </div>

              {editorDraft.executionMode === 'own_crew' ? (
                <div className="flex flex-col gap-2">
                  {editorDraft.laborLines.map((line, idx) => (
                    <div key={line.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={line.name}
                        onChange={(e) =>
                          updateCostLine('laborLines', idx, { name: e.target.value })
                        }
                        placeholder="بيان العمالة..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={line.costPerUnit}
                        onChange={(e) =>
                          updateCostLine('laborLines', idx, {
                            costPerUnit: Number(e.target.value) || 0,
                          })
                        }
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditorDraft({
                            ...editorDraft,
                            laborLines: editorDraft.laborLines.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1 text-ink-soft hover:text-terracotta"
                        aria-label="حذف سطر عمالة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addCostLine('laborLines')}
                    className="self-start text-[11px] font-bold text-pine hover:underline"
                  >
                    + إضافة بند عمالة
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-ink-soft mb-1">
                      مصنعية مقاول الباطن / {editorDraft.unit}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={editorDraft.subcontractorUnitCost}
                      onChange={(e) =>
                        setEditorDraft({
                          ...editorDraft,
                          subcontractorUnitCost: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-ink-soft mb-1">
                      مرجع / نطاق المقاول
                    </label>
                    <input
                      type="text"
                      value={editorDraft.subcontractorNote ?? ''}
                      onChange={(e) =>
                        setEditorDraft({ ...editorDraft, subcontractorNote: e.target.value })
                      }
                      placeholder="مصنعية فقط أم مع سقالة..."
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="border border-sand-soft rounded-xl bg-travertine p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-ink-dark">
                  4) المعدات والآليات والاختبارات (لكل {editorDraft.unit})
                </div>
                <button
                  type="button"
                  onClick={() => addCostLine('equipmentLines')}
                  className="text-[11px] font-bold text-pine hover:underline"
                >
                  + إضافة معدة / اختبار
                </button>
              </div>
              {editorDraft.equipmentLines.length === 0 ? (
                <div className="text-[11px] text-ink-soft">
                  لا توجد معدات مضافة لهذا البند (يمكنك الإضافة عند الحاجة).
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {editorDraft.equipmentLines.map((line, idx) => (
                    <div key={line.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={line.name}
                        onChange={(e) =>
                          updateCostLine('equipmentLines', idx, { name: e.target.value })
                        }
                        placeholder="بيان المعدة أو الاختبار المخبري..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={line.costPerUnit}
                        onChange={(e) =>
                          updateCostLine('equipmentLines', idx, {
                            costPerUnit: Number(e.target.value) || 0,
                          })
                        }
                        className="w-28 px-2.5 py-1.5 rounded-lg border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditorDraft({
                            ...editorDraft,
                            equipmentLines: editorDraft.equipmentLines.filter((_, i) => i !== idx),
                          })
                        }
                        className="p-1 text-ink-soft hover:text-terracotta"
                        aria-label="حذف سطر معدة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 5. Spec PC / Lump Sum + Overheads + Risk + Profit + Live Total */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 border border-sand-soft rounded-xl bg-travertine p-4 flex flex-col gap-3">
              <div className="text-xs font-extrabold text-ink-dark">
                5) بنود كراسة المواصفات (PC / مقطوع) والهوامش التنافسية
              </div>

              {editorDraft.pricingMode !== 'analyzed_unit' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-ivory-card border border-pine/30">
                  <div>
                    <label className="block text-[11px] font-bold text-ink-mid mb-1">
                      {editorDraft.pricingMode === 'spec_pc_plus_install'
                        ? `سعر التوريد الافتراضي بالكراسة / ${editorDraft.unit}`
                        : 'القيمة المقطوعة الافتراضية'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      value={editorDraft.defaultSpecSupplyRate}
                      onChange={(e) =>
                        setEditorDraft({
                          ...editorDraft,
                          defaultSpecSupplyRate: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sand-border bg-travertine text-xs font-mono tabular-nums"
                    />
                  </div>
                  {editorDraft.pricingMode === 'spec_pc_plus_install' && (
                    <div>
                      <label className="block text-[11px] font-bold text-ink-mid mb-1">
                        هالك قص التوريد % (بلاط/رخام)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={editorDraft.specSupplyWastePct}
                        onChange={(e) =>
                          setEditorDraft({
                            ...editorDraft,
                            specSupplyWastePct: Number(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-sand-border bg-travertine text-xs font-mono tabular-nums"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold text-ink-mid mb-1">
                      مناولة وإشراف على بند المالك %
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min={0}
                      disabled={editorDraft.applyMarkupOnSpecSupply}
                      value={editorDraft.specHandlingPct}
                      onChange={(e) =>
                        setEditorDraft({
                          ...editorDraft,
                          specHandlingPct: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-sand-border bg-travertine text-xs font-mono tabular-nums disabled:opacity-50"
                    />
                  </div>
                  <label className="sm:col-span-3 flex items-center gap-2 text-[11px] font-semibold text-ink-dark cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editorDraft.applyMarkupOnSpecSupply}
                      onChange={(e) =>
                        setEditorDraft({
                          ...editorDraft,
                          applyMarkupOnSpecSupply: e.target.checked,
                        })
                      }
                    />
                    <span>
                      تطبيق كامل نسب (الإدارية + المخاطر + الربح) على سعر توريد المواصفات بدلاً من الاكتفاء بنسبة المناولة فقط
                    </span>
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-ink-mid mb-1">
                    مصاريف إدارية وعامة %
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editorDraft.generalOverheadPct}
                    onChange={(e) =>
                      setEditorDraft({
                        ...editorDraft,
                        generalOverheadPct: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-sand-border bg-ivory-card text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-ochre mb-1">
                    نسبة المخاطر والطوارئ % (مستقلة)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editorDraft.riskPct}
                    onChange={(e) =>
                      setEditorDraft({
                        ...editorDraft,
                        riskPct: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-ochre/40 bg-ivory-card text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-pine mb-1">
                    هامش الربح الصافي المستهدف %
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={editorDraft.profitMarginPct}
                    onChange={(e) =>
                      setEditorDraft({
                        ...editorDraft,
                        profitMarginPct: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-pine/40 bg-ivory-card text-xs font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-ink-mid mb-1">
                  ملاحظات هندسية ومعيار التسعير في الميدان
                </label>
                <input
                  type="text"
                  value={editorDraft.notes ?? ''}
                  onChange={(e) => setEditorDraft({ ...editorDraft, notes: e.target.value })}
                  placeholder="مثال: يشترط مطابقة جدول التشطيبات قبل اعتماد التوريد..."
                  className="w-full px-3 py-2 rounded-xl border border-sand-border bg-ivory-card text-xs"
                />
              </div>
            </div>

            {/* Live Derived Price Card */}
            <div className="border border-pine/40 rounded-xl bg-pine-tint p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-pine mb-2">
                  الخلاصة الفورية لتحليل الوحدة ({editorDraft.unit})
                </div>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-ink-mid">المواد (بعد الهالك والتدوير)</span>
                    <span className="font-mono font-bold tabular-nums">
                      {liveBreakdown.materialsUnit.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-mid">تشوين / رش / نظافة موقعية</span>
                    <span className="font-mono font-bold tabular-nums">
                      {liveBreakdown.logisticsUnit.toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-ink-mid">التركيب والعمالة والمعدات</span>
                    <span className="font-mono font-bold tabular-nums">
                      {(liveBreakdown.executionLaborOrSubUnit + liveBreakdown.equipmentUnit).toFixed(2)}
                    </span>
                  </div>
                  {liveBreakdown.pcSupplyWithWasteUnit > 0 && (
                    <div className="flex justify-between text-pine font-semibold">
                      <span>توريد الكراسة PC + هالك القص</span>
                      <span className="font-mono font-bold tabular-nums">
                        {liveBreakdown.pcSupplyWithWasteUnit.toFixed(2)}
                      </span>
                    </div>
                  )}
                  {liveBreakdown.lumpSumUnit > 0 && (
                    <div className="flex justify-between text-pine font-semibold">
                      <span>القيمة المقطوعة</span>
                      <span className="font-mono font-bold tabular-nums">
                        {liveBreakdown.lumpSumUnit.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="border-t border-pine/20 pt-1.5 flex justify-between">
                    <span className="text-ink-mid">إدارية وعامة + مخاطر</span>
                    <span className="font-mono font-bold tabular-nums">
                      {(
                        liveBreakdown.overheadAmountUnit +
                        liveBreakdown.riskAmountUnit +
                        liveBreakdown.handlingAmountUnit
                      ).toFixed(2)}
                    </span>
                  </div>
                  <div className="flex justify-between text-pine font-bold">
                    <span>صافي الربح المستخلص للوحدة</span>
                    <span className="font-mono tabular-nums">
                      {liveBreakdown.profitAmountUnit.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-pine/30">
                <div className="text-[11px] font-bold text-ink-mid">
                  سعر البيع المستخلص لجدول الكميات (BOQ)
                </div>
                <div className="text-xl font-extrabold text-pine font-mono tabular-nums mt-0.5">
                  {formatFullCurrency(liveBreakdown.sellingUnitPrice, country)} / {editorDraft.unit}
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleSaveEditor()}
                    className="flex-1 px-4 py-2 rounded-xl bg-pine hover:bg-pine-hover text-white text-xs font-bold disabled:opacity-60"
                  >
                    {busyAction ? 'جاري الحفظ...' : 'حفظ التحليل في مكتبة الشركة'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorDraft(null)}
                    className="px-3 py-2 rounded-xl border border-sand-border bg-ivory-card text-xs font-semibold text-ink-mid"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Library Grid */}
      {filteredItems.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map(({ tpl, breakdown }) => {
            const scopeLabel =
              tpl.scope === 'central'
                ? 'مركزي مشترك'
                : `${tpl.workNature === 'all' ? 'كل الأعمال' : WORK_NATURE_LABELS[tpl.workNature]} · ${tpl.propertyType === 'all' ? 'كل العقارات' : BUILDING_SECTOR_LABELS[tpl.propertyType]}`;
            return (
              <div
                key={tpl.id}
                className="border border-sand-border rounded-2xl bg-travertine p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="font-mono text-pine">{tpl.code}</span>
                      <span className="text-ink-soft">·</span>
                      <span className="text-ink-mid">{BOQ_CATEGORY_LABELS[tpl.category]}</span>
                      <span className="text-ink-soft">·</span>
                      <span className="text-ink-dark">الوحدة: {tpl.unit}</span>
                    </div>
                    <h4 className="text-sm font-extrabold text-ink-dark mt-1 leading-snug">
                      {tpl.title}
                    </h4>
                    <div className="text-[11px] text-ink-mid mt-1">{scopeLabel}</div>
                  </div>
                  <div className="shrink-0 text-left">
                    {breakdown.isPriced ? (
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-pine">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>محلّل وجاهز</span>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1 text-[11px] font-bold text-ochre">
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>بانتظار تسعير الشركة</span>
                      </div>
                    )}
                    <div className="text-base font-extrabold text-ink-dark font-mono tabular-nums mt-0.5">
                      {breakdown.sellingUnitPrice > 0
                        ? formatFullCurrency(breakdown.sellingUnitPrice, country)
                        : '0.00'}
                    </div>
                  </div>
                </div>

                {/* Cost Component Strip */}
                <div className="grid grid-cols-4 gap-2 rounded-xl bg-ivory-card border border-sand-soft p-2.5 text-[11px] tabular-nums">
                  <div>
                    <div className="text-ink-soft">مواد</div>
                    <div className="font-mono font-bold text-ink-dark">
                      {breakdown.materialsUnit.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-soft">تشوين/نظافة</div>
                    <div className="font-mono font-bold text-ink-dark">
                      {breakdown.logisticsUnit.toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-soft">تنفيذ/معدات</div>
                    <div className="font-mono font-bold text-ink-dark">
                      {(breakdown.executionLaborOrSubUnit + breakdown.equipmentUnit).toFixed(1)}
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-soft">إدارية/مخاطر/ربح</div>
                    <div className="font-mono font-bold text-pine">
                      {(
                        breakdown.overheadAmountUnit +
                        breakdown.riskAmountUnit +
                        breakdown.profitAmountUnit +
                        breakdown.handlingAmountUnit
                      ).toFixed(1)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="text-ink-mid truncate max-w-xs">
                    {PRICING_MODE_LABELS[tpl.pricingMode]}
                  </div>
                  {canManage && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleApplySampleGuide(tpl)}
                        className="px-2.5 py-1 rounded-lg border border-ochre/40 bg-ochre-tint text-ochre font-bold hover:border-ochre"
                      >
                        تعبئة استرشادية
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditorError('');
                          setEditorDraft(structuredClone(tpl));
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sand-border bg-ivory-card hover:border-pine font-bold text-ink-dark"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>تسعير وتحليل</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDeleteTemplate(tpl.id)}
                        className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint"
                        aria-label={`حذف ${tpl.code}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
