import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownToLine,
  BookOpen,
  Building2,
  Calculator,
  CheckCircle2,
  Home,
  Layers,
  Paintbrush,
  RefreshCw,
  Ruler,
  Store,
  Warehouse,
  Wrench,
} from 'lucide-react';
import {
  formatCompactCurrency,
  formatFullCurrency,
  type CountryProfile,
} from '../data/countries';
import {
  DEFAULT_TAKEOFF_PARAMS,
  QUICK_FORMULA_LABELS,
  computeQuickElementFormula,
  computeSectorTakeoff,
  type GeneratedBoqLine,
  type QuickFormulaType,
  type SectorTakeoffParams,
} from '../data/boqTakeoffEngine';
import {
  PRICING_MODE_LABELS,
  computeRateAnalysisBreakdown,
  estimateQuantityForTemplate,
  matchRateTemplatesForClassification,
  templateToBoqPayload,
} from '../data/rateAnalysisEngine';
import type { UpsertBoqLineInput } from '../services/opsService';
import {
  BOQ_CATEGORY_LABELS,
  BUILDING_SECTOR_LABELS,
  WORK_NATURE_LABELS,
  type BoqCategory,
  type BuildingSector,
  type RateAnalysisTemplate,
  type WorkNature,
} from '../types/erp';

interface BoqTakeoffTabProps {
  country: CountryProfile;
  sector: BuildingSector;
  workNature: WorkNature;
  indirectPct: number;
  profitMarginPct: number;
  canManage: boolean;
  hasExistingItems: boolean;
  rateLibrary: RateAnalysisTemplate[];
  onSelectClassification: (workNature: WorkNature, propertyType: BuildingSector) => void;
  onInsertAnalyzedBatch: (input: {
    workNature: WorkNature;
    sector: BuildingSector;
    items: Omit<UpsertBoqLineInput, 'tenderId' | 'projectId' | 'saveToMemory'>[];
    replaceExisting: boolean;
    saveToMemory: boolean;
  }) => Promise<void>;
  onInsertBatch: (input: {
    sector: BuildingSector;
    items: GeneratedBoqLine[];
    replaceExisting: boolean;
    saveToMemory: boolean;
  }) => Promise<void>;
  onFillFormFromLine: (line: GeneratedBoqLine) => void;
  onFillFormFromTemplate?: (
    payload: ReturnType<typeof templateToBoqPayload>
  ) => void;
  onOpenRateLibrary?: () => void;
}

const WORK_NATURE_OPTIONS: {
  key: WorkNature;
  label: string;
  hint: string;
}[] = [
  { key: 'new_build', label: 'إنشاء جديد', hint: 'أرض فضاء وتنفيذ متكامل' },
  {
    key: 'completion',
    label: 'استكمال مشروع متوقف',
    hint: 'فحوصات Core Test + تجديد رخصة + تأهيل القائم',
  },
  { key: 'fit_out', label: 'أعمال فت أوت وتشطيب داخلي', hint: 'قواطع وديكور وتجهيز تجاري/إداري' },
  { key: 'general_maintenance', label: 'صيانة عامة وترميم', hint: 'معالجة خرسانة وعزل وتأهيل' },
];

const SECTOR_OPTIONS: {
  key: BuildingSector;
  shortLabel: string;
  hint: string;
  Icon: typeof Home;
}[] = [
  {
    key: 'residential_villas',
    shortLabel: 'الفلل السكنية الخاصة',
    hint: 'حفر، هيكل، عزل، تشطيب، أسوار',
    Icon: Home,
  },
  {
    key: 'residential_buildings',
    shortLabel: 'مباني سكنية صغيرة ومتوسطة',
    hint: 'أدوار متعددة، مصعد، سلامة ومواقف',
    Icon: Building2,
  },
  {
    key: 'commercial_buildings',
    shortLabel: 'مباني تجارية صغيرة ومتوسطة',
    hint: 'واجهات زجاج، تكييف مركزي، إطفاء',
    Icon: Store,
  },
  {
    key: 'warehouses_industrial',
    shortLabel: 'مستودعات ومباني صناعية PEB',
    hint: 'حديد PEB، بانل، أرضية ليزر، UL/FM',
    Icon: Warehouse,
  },
  {
    key: 'fit_out',
    shortLabel: 'أعمال الفت أوت والديكور',
    hint: 'قواطع، جبس، MEP، مطاعم/عيادات',
    Icon: Paintbrush,
  },
  {
    key: 'general_maintenance',
    shortLabel: 'الصيانة العامة والترميم',
    hint: 'تصدعات، عزل، تأهيل MEP وواجهات',
    Icon: Wrench,
  },
];

function calcLineSummary(line: GeneratedBoqLine) {
  const rawDirect =
    line.materialUnitCost +
    line.laborUnitCost +
    line.equipmentUnitCost +
    line.subcontractUnitCost;
  const directWithWaste = rawDirect * (1 + line.wastePct / 100);
  const withIndirect = directWithWaste * (1 + line.indirectPct / 100);
  const sellingUnit = withIndirect * (1 + line.profitMarginPct / 100);
  return {
    directTotal: directWithWaste * line.estimatedQty,
    costTotal: withIndirect * line.estimatedQty,
    sellingUnit,
    sellingTotal: sellingUnit * line.estimatedQty,
  };
}

export function BoqTakeoffTab({
  country,
  sector,
  workNature,
  indirectPct,
  profitMarginPct,
  canManage,
  hasExistingItems,
  rateLibrary,
  onSelectClassification,
  onInsertAnalyzedBatch,
  onInsertBatch,
  onFillFormFromLine,
  onFillFormFromTemplate,
  onOpenRateLibrary,
}: BoqTakeoffTabProps) {
  const [params, setParams] = useState<SectorTakeoffParams>(() => ({
    ...DEFAULT_TAKEOFF_PARAMS,
    sector,
    indirectPct,
    profitMarginPct,
  }));
  const [engineMode, setEngineMode] = useState<'company_library' | 'parametric_guide'>(
    'company_library'
  );
  const [saveToMemory, setSaveToMemory] = useState(true);
  const [busy, setBusy] = useState(false);

  // Overrides per RateAnalysisTemplate.id during takeoff
  const [selectedTplIds, setSelectedTplIds] = useState<Record<string, boolean>>({});
  const [qtyOverrides, setQtyOverrides] = useState<Record<string, number>>({});
  const [specRateOverrides, setSpecRateOverrides] = useState<Record<string, number>>({});

  // Quick Element Formula Calculator State
  const [quickType, setQuickType] = useState<QuickFormulaType>('concrete_element');
  const [qLength, setQLength] = useState('12');
  const [qWidth, setQWidth] = useState('8');
  const [qHeight, setQHeight] = useState('0.3');
  const [qCount, setQCount] = useState('1');
  const [qOpenings, setQOpenings] = useState('4');
  const [qRebarKg, setQRebarKg] = useState('120');

  const effectiveParams: SectorTakeoffParams = useMemo(
    () => ({
      ...params,
      sector,
    }),
    [params, sector]
  );

  // Match Company Rate Analysis Library for active (workNature, sector)
  const matchedLibrary = useMemo(
    () => matchRateTemplatesForClassification(rateLibrary, workNature, sector),
    [rateLibrary, workNature, sector]
  );

  const allMatchedTemplates = useMemo(
    () => [...matchedLibrary.centralItems, ...matchedLibrary.sectorItems],
    [matchedLibrary]
  );

  // Keep default selection state synchronized when classification or library changes
  useEffect(() => {
    setSelectedTplIds((prev) => {
      const next: Record<string, boolean> = {};
      for (const tpl of allMatchedTemplates) {
        next[tpl.id] = prev[tpl.id] ?? true;
      }
      return next;
    });
  }, [allMatchedTemplates]);

  const analyzedRows = useMemo(() => {
    return allMatchedTemplates.map((tpl) => {
      const est = estimateQuantityForTemplate(tpl, effectiveParams, workNature, sector);
      const qty =
        qtyOverrides[tpl.id] !== undefined ? Math.max(0, qtyOverrides[tpl.id]) : est.qty;
      const specOverride =
        specRateOverrides[tpl.id] !== undefined
          ? Math.max(0, specRateOverrides[tpl.id])
          : tpl.defaultSpecSupplyRate;

      const overrides =
        tpl.pricingMode === 'spec_pc_plus_install'
          ? { specSupplyRate: specOverride }
          : tpl.pricingMode === 'lump_sum'
            ? { lumpSumValue: specOverride }
            : undefined;

      const breakdown = computeRateAnalysisBreakdown(tpl, overrides);
      const selected = selectedTplIds[tpl.id] ?? true;

      return {
        tpl,
        trace: est.trace,
        qty,
        specOverride,
        breakdown,
        selected,
        rowTotal: breakdown.sellingUnitPrice * qty,
      };
    });
  }, [
    allMatchedTemplates,
    effectiveParams,
    workNature,
    sector,
    qtyOverrides,
    specRateOverrides,
    selectedTplIds,
  ]);

  const libraryTotals = useMemo(() => {
    return analyzedRows.reduce(
      (acc, r) => {
        if (!r.selected) return acc;
        acc.count += 1;
        acc.costNoProfit += r.breakdown.unitCostWithoutProfit * r.qty;
        acc.selling += r.rowTotal;
        if (!r.breakdown.isPriced) acc.unpricedCount += 1;
        return acc;
      },
      { count: 0, costNoProfit: 0, selling: 0, unpricedCount: 0 }
    );
  }, [analyzedRows]);

  const generatedLines = useMemo(
    () => computeSectorTakeoff(effectiveParams, country),
    [effectiveParams, country]
  );

  const previewTotals = useMemo(
    () =>
      generatedLines.reduce(
        (acc, line) => {
          const s = calcLineSummary(line);
          acc.direct += s.directTotal;
          acc.cost += s.costTotal;
          acc.selling += s.sellingTotal;
          return acc;
        },
        { direct: 0, cost: 0, selling: 0 }
      ),
    [generatedLines]
  );

  const quickResult = useMemo(
    () =>
      computeQuickElementFormula({
        type: quickType,
        lengthM: Number(qLength) || 0,
        widthM: Number(qWidth) || 0,
        heightOrThicknessM: Number(qHeight) || 0,
        count: Number(qCount) || 1,
        openingsSqm: Number(qOpenings) || 0,
        rebarKgPerM3: Number(qRebarKg) || 120,
      }),
    [quickType, qLength, qWidth, qHeight, qCount, qOpenings, qRebarKg]
  );

  const handleWorkNatureSwitch = (nextNature: WorkNature) => {
    const nextSector =
      nextNature === 'fit_out'
        ? 'fit_out'
        : nextNature === 'general_maintenance'
          ? 'general_maintenance'
          : sector;
    onSelectClassification(nextNature, nextSector);
  };

  const handleSectorSwitch = (nextSector: BuildingSector) => {
    onSelectClassification(workNature, nextSector);
    setParams((prev) => {
      const next = { ...prev, sector: nextSector };
      if (nextSector === 'residential_villas') {
        next.plotAreaSqm = 500;
        next.footprintSqm = 280;
        next.floorsCount = 2;
        next.hasBasement = false;
        next.hasAnnex = true;
      } else if (nextSector === 'residential_buildings') {
        next.plotAreaSqm = 900;
        next.footprintSqm = 540;
        next.floorsCount = 4;
        next.hasElevator = true;
      } else if (nextSector === 'commercial_buildings') {
        next.plotAreaSqm = 1400;
        next.footprintSqm = 820;
        next.floorsCount = 4;
        next.hasElevator = true;
      }
      return next;
    });
  };

  const handleInsertCompanyLibraryBatch = async (replaceExisting: boolean) => {
    const chosen = analyzedRows.filter((r) => r.selected);
    if (chosen.length === 0) return;
    setBusy(true);
    try {
      const items = chosen.map((r) =>
        templateToBoqPayload(r.tpl, r.qty, {
          specSupplyRate:
            r.tpl.pricingMode === 'spec_pc_plus_install' ? r.specOverride : undefined,
          lumpSumValue: r.tpl.pricingMode === 'lump_sum' ? r.specOverride : undefined,
          notes: `${r.trace}${r.tpl.notes ? ` · ${r.tpl.notes}` : ''}`,
        })
      );
      await onInsertAnalyzedBatch({
        workNature,
        sector,
        items,
        replaceExisting,
        saveToMemory,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBatchSubmit = async (replaceExisting: boolean) => {
    setBusy(true);
    try {
      await onInsertBatch({
        sector,
        items: generatedLines,
        replaceExisting,
        saveToMemory,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFillQuickElement = () => {
    const scale = country.rateFromSar;
    const categoryMap: Record<QuickFormulaType, BoqCategory> = {
      concrete_element: 'structural',
      masonry_wall: 'structural',
      slab_waterproofing: 'waterproofing_insulation',
      flooring_tiles: 'architectural',
      peb_cladding: 'steel_peb',
      gypsum_ceiling_partition: 'fitout_joinery',
    };
    const matRateMap: Record<QuickFormulaType, number> = {
      concrete_element: Math.round(280 * scale),
      masonry_wall: Math.round(48 * scale),
      slab_waterproofing: Math.round(64 * scale),
      flooring_tiles: Math.round(98 * scale),
      peb_cladding: Math.round(135 * scale),
      gypsum_ceiling_partition: Math.round(92 * scale),
    };
    const labRateMap: Record<QuickFormulaType, number> = {
      concrete_element: Math.round(95 * scale),
      masonry_wall: Math.round(28 * scale),
      slab_waterproofing: Math.round(26 * scale),
      flooring_tiles: Math.round(42 * scale),
      peb_cladding: Math.round(38 * scale),
      gypsum_ceiling_partition: Math.round(58 * scale),
    };

    const noteParts = [quickResult.formulaTrace];
    if (quickResult.secondaryLabel && quickResult.secondaryQty !== undefined) {
      noteParts.push(
        `${quickResult.secondaryLabel}: ${quickResult.secondaryQty} ${quickResult.secondaryUnit ?? ''}`
      );
    }

    onFillFormFromLine({
      code: `ELM-${Math.floor(10 + Math.random() * 89)}`,
      description: QUICK_FORMULA_LABELS[quickType],
      category: categoryMap[quickType],
      unit: quickResult.primaryUnit,
      estimatedQty: Math.max(0.1, quickResult.primaryQty),
      wastePct: quickType === 'flooring_tiles' ? 8 : 5,
      materialUnitCost: matRateMap[quickType],
      laborUnitCost: labRateMap[quickType],
      equipmentUnitCost: Math.round(15 * scale),
      subcontractUnitCost: 0,
      indirectPct: effectiveParams.indirectPct,
      profitMarginPct: effectiveParams.profitMarginPct,
      notes: noteParts.join(' · '),
    });
  };

  const isBuildingFamily =
    sector === 'residential_villas' ||
    sector === 'residential_buildings' ||
    sector === 'commercial_buildings';

  const estimatedBua = isBuildingFamily
    ? Math.round(
        effectiveParams.footprintSqm *
          (effectiveParams.floorsCount +
            (effectiveParams.hasBasement ? 1 : 0) +
            (effectiveParams.hasAnnex ? 0.5 : 0))
      )
    : 0;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Two-Tier Classification Selector */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-ink-dark">
            1. التصنيف الهندسي المزدوج (القسم الأول: نوع العمل · القسم الثاني: نوع العقار)
          </span>
          <span className="text-[11px] text-pine font-bold">
            {WORK_NATURE_LABELS[workNature]} · {BUILDING_SECTOR_LABELS[sector]}
          </span>
        </div>

        {/* Tier 1: Work Nature */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {WORK_NATURE_OPTIONS.map((opt) => {
            const active = workNature === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleWorkNatureSwitch(opt.key)}
                className={`text-right rounded-xl p-3 border transition-colors ${
                  active
                    ? 'bg-pine text-white border-pine'
                    : 'bg-travertine border-sand-border hover:border-pine text-ink-dark'
                }`}
              >
                <div className="text-xs font-extrabold">{opt.label}</div>
                <div
                  className={`text-[11px] mt-0.5 truncate ${
                    active ? 'text-white/85' : 'text-ink-mid'
                  }`}
                >
                  {opt.hint}
                </div>
              </button>
            );
          })}
        </div>

        {/* Tier 2: Property Type */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SECTOR_OPTIONS.map(({ key, shortLabel, hint, Icon }) => {
            const active = sector === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleSectorSwitch(key)}
                className={`text-right rounded-xl p-3 border transition-colors flex items-start gap-2.5 ${
                  active
                    ? 'bg-pine-tint border-pine text-ink-dark'
                    : 'bg-travertine border-sand-border hover:border-pine text-ink-dark'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    active ? 'bg-pine text-ivory-card' : 'bg-ivory-card text-pine border border-sand-soft'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate">{shortLabel}</div>
                  <div className="text-[11px] text-ink-mid mt-0.5 truncate">{hint}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Parametric Dimensions & Engineering Inputs */}
      <div className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sand-soft">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-pine" />
            <span className="text-xs font-bold text-ink-dark">
              2. أبعاد ومعطيات الحصر الهندسي — {WORK_NATURE_LABELS[workNature]} · {BUILDING_SECTOR_LABELS[sector]}
            </span>
          </div>
          {isBuildingFamily && (
            <span className="text-xs font-semibold text-pine tabular-nums">
              مسطح البناء التقديري (BUA): {estimatedBua.toLocaleString('en-US')} م²
            </span>
          )}
          {sector === 'warehouses_industrial' && (
            <span className="text-xs font-semibold text-pine tabular-nums">
              مسطح الهنجر:{' '}
              {(effectiveParams.warehouseLengthM * effectiveParams.warehouseWidthM).toLocaleString('en-US')}{' '}
              م² · أرضية {effectiveParams.slabThicknessCm} سم
            </span>
          )}
          {sector === 'fit_out' && (
            <span className="text-xs font-semibold text-pine tabular-nums">
              مسطح الديكور: {effectiveParams.fitOutAreaSqm.toLocaleString('en-US')} م²
            </span>
          )}
        </div>

        {isBuildingFamily && (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>مساحة الأرض (م²)</span>
              <input
                type="number"
                min={50}
                value={params.plotAreaSqm}
                onChange={(e) => setParams((p) => ({ ...p, plotAreaSqm: Number(e.target.value) || 0 }))}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>مسطح الدور (م²)</span>
              <input
                type="number"
                min={30}
                value={params.footprintSqm}
                onChange={(e) => setParams((p) => ({ ...p, footprintSqm: Number(e.target.value) || 0 }))}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>عدد الأدوار</span>
              <input
                type="number"
                min={1}
                max={30}
                value={params.floorsCount}
                onChange={(e) =>
                  setParams((p) => ({ ...p, floorsCount: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>ارتفاع الدور (م)</span>
              <input
                type="number"
                min={2.5}
                max={8}
                step="0.1"
                value={params.floorHeightM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, floorHeightM: Math.max(2.5, Number(e.target.value) || 3.4) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>محيط السور (م.ط)</span>
              <input
                type="number"
                min={0}
                value={params.perimeterM}
                onChange={(e) => setParams((p) => ({ ...p, perimeterM: Number(e.target.value) || 0 }))}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>مستوى التشطيب</span>
              <select
                value={params.finishGrade}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    finishGrade: e.target.value as SectorTakeoffParams['finishGrade'],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              >
                <option value="economy">اقتصادي / استثماري</option>
                <option value="standard">قياسي معتمد</option>
                <option value="luxury">فاخر / قصور</option>
              </select>
            </label>
            <div className="flex flex-col justify-end gap-1.5 text-[11px] font-semibold text-ink-dark pb-1">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.hasBasement}
                  onChange={(e) => setParams((p) => ({ ...p, hasBasement: e.target.checked }))}
                  className="accent-pine"
                />
                <span>قبو / بدروم</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.hasAnnex}
                  onChange={(e) => setParams((p) => ({ ...p, hasAnnex: e.target.checked }))}
                  className="accent-pine"
                />
                <span>ملحق علوي</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={params.hasElevator}
                  onChange={(e) => setParams((p) => ({ ...p, hasElevator: e.target.checked }))}
                  className="accent-pine"
                />
                <span>تأسيس مصعد</span>
              </label>
            </div>
          </div>
        )}

        {sector === 'warehouses_industrial' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>طول المستودع (م)</span>
              <input
                type="number"
                min={10}
                value={params.warehouseLengthM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, warehouseLengthM: Math.max(10, Number(e.target.value) || 60) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>عرض المستودع (م)</span>
              <input
                type="number"
                min={10}
                value={params.warehouseWidthM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, warehouseWidthM: Math.max(10, Number(e.target.value) || 30) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>ارتفاع الإيف Eave (م)</span>
              <input
                type="number"
                min={4}
                max={25}
                step="0.5"
                value={params.eaveHeightM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, eaveHeightM: Math.max(4, Number(e.target.value) || 9) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>سمك الأرضية الصناعية (سم)</span>
              <input
                type="number"
                min={12}
                max={40}
                value={params.slabThicknessCm}
                onChange={(e) =>
                  setParams((p) => ({ ...p, slabThicknessCm: Math.max(12, Number(e.target.value) || 20) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>بوابات التحميل (Dock)</span>
              <input
                type="number"
                min={1}
                max={40}
                value={params.dockDoorsCount}
                onChange={(e) =>
                  setParams((p) => ({ ...p, dockDoorsCount: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>مساحة الإدارة/الخدمات (م²)</span>
              <input
                type="number"
                min={20}
                value={params.adminOfficeSqm}
                onChange={(e) =>
                  setParams((p) => ({ ...p, adminOfficeSqm: Math.max(20, Number(e.target.value) || 120) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
          </div>
        )}

        {sector === 'fit_out' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>نوع نشاط الفت أوت</span>
              <select
                value={params.fitOutSubtype}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    fitOutSubtype: e.target.value as SectorTakeoffParams['fitOutSubtype'],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              >
                <option value="offices">مكاتب إدارية وشركات</option>
                <option value="retail">معرض ومتجر تجاري (مول)</option>
                <option value="restaurant">مطعم وكافيه (مطبخ تجاري)</option>
                <option value="clinic">عيادة طبية / مختبر</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>المساحة الصافية (م²)</span>
              <input
                type="number"
                min={25}
                value={params.fitOutAreaSqm}
                onChange={(e) =>
                  setParams((p) => ({ ...p, fitOutAreaSqm: Math.max(25, Number(e.target.value) || 100) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>أطوال القواطع (م.ط)</span>
              <input
                type="number"
                min={0}
                value={params.partitionLengthM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, partitionLengthM: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>ارتفاع السقف (م)</span>
              <input
                type="number"
                min={2.6}
                max={7}
                step="0.1"
                value={params.floorHeightM}
                onChange={(e) =>
                  setParams((p) => ({ ...p, floorHeightM: Math.max(2.6, Number(e.target.value) || 3.4) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>عدد الغرف / الفراغات</span>
              <input
                type="number"
                min={1}
                value={params.fitOutRoomsCount}
                onChange={(e) =>
                  setParams((p) => ({ ...p, fitOutRoomsCount: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>مستوى الديكور</span>
              <select
                value={params.finishGrade}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    finishGrade: e.target.value as SectorTakeoffParams['finishGrade'],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              >
                <option value="economy">عملي سريع</option>
                <option value="standard">قياسي شركات</option>
                <option value="luxury">فاخر / براند عالمي</option>
              </select>
            </label>
          </div>
        )}

        {sector === 'general_maintenance' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>إجمالي المساحة المشمولة بالصيانة (م²)</span>
              <input
                type="number"
                min={50}
                value={params.maintAreaSqm}
                onChange={(e) =>
                  setParams((p) => ({ ...p, maintAreaSqm: Math.max(50, Number(e.target.value) || 200) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>عدد الوحدات / الأقسام / المباني</span>
              <input
                type="number"
                min={1}
                value={params.maintUnitsCount}
                onChange={(e) =>
                  setParams((p) => ({ ...p, maintUnitsCount: Math.max(1, Number(e.target.value) || 1) }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>نطاق الصيانة والتأهيل</span>
              <select
                value={params.maintScope}
                onChange={(e) =>
                  setParams((p) => ({
                    ...p,
                    maintScope: e.target.value as SectorTakeoffParams['maintScope'],
                  }))
                }
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              >
                <option value="comprehensive">صيانة شاملة (إنشائي + عزل + MEP + دهان)</option>
                <option value="waterproofing_concrete">معالجة خرسانة وعزل مائي</option>
                <option value="mep_overhaul">تأهيل كهرباء وسباكة وتكييف وسلامة</option>
                <option value="facade_finishes">ترميم واجهات وسقالات وتشطيبات</option>
              </select>
            </label>
          </div>
        )}
      </div>

      {/* Engine Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl border border-sand-border bg-travertine">
          <button
            type="button"
            onClick={() => setEngineMode('company_library')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
              engineMode === 'company_library'
                ? 'bg-pine text-white'
                : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            مكتبة تحليل الأسعار الخاصة بالشركة ({allMatchedTemplates.length} بند)
          </button>
          <button
            type="button"
            onClick={() => setEngineMode('parametric_guide')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 ${
              engineMode === 'parametric_guide'
                ? 'bg-pine text-white'
                : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            الكميات الاسترشادية العامة ({generatedLines.length})
          </button>
        </div>

        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-dark cursor-pointer">
          <input
            type="checkbox"
            checked={saveToMemory}
            onChange={(e) => setSaveToMemory(e.target.checked)}
            className="accent-pine"
          />
          <span>حفظ التسعيرات المحدّثة في ذاكرة الأسعار</span>
        </label>
      </div>

      {/* 3A. Company Rate Analysis Library Takeoff */}
      {engineMode === 'company_library' && (
        <div className="flex flex-col gap-3">
          {rateLibrary.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-pine/40 bg-travertine p-6 text-center flex flex-col items-center gap-2.5">
              <BookOpen className="w-7 h-7 text-pine" />
              <div className="text-sm font-bold text-ink-dark">
                مكتبة تحليل الأسعار الخاصة بالشركة فارغة حالياً
              </div>
              <p className="text-xs text-ink-mid max-w-lg">
                لتفادي أي أسعار مفروضة أو تخمين، أنشئ قوالب مكتبة تحليل الأسعار في تبويب الشركة أولاً (تشمل البنود المركزية كالسور المؤقت والتجهيز والبنود التخصصية وكراسة المواصفات PC).
              </p>
              {onOpenRateLibrary && (
                <button
                  type="button"
                  onClick={onOpenRateLibrary}
                  className="px-4 py-2 rounded-xl bg-pine hover:bg-pine-hover text-white text-xs font-bold"
                >
                  فتح مكتبة تحليل الأسعار الآن
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Layers className="w-4 h-4 text-pine" />
                  <span className="font-bold text-ink-dark">
                    3. بنود الحصر المطابقة ({matchedLibrary.centralItems.length} مركزي مشترك +{' '}
                    {matchedLibrary.sectorItems.length} تخصصي)
                  </span>
                  {libraryTotals.unpricedCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ochre">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>{libraryTotals.unpricedCount} بانتظار تسعير الشركة</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums">
                  <span className="text-ink-mid">
                    تكلفة تقديرية:{' '}
                    <strong className="text-ink-dark">
                      {formatCompactCurrency(libraryTotals.costNoProfit, country)}
                    </strong>
                  </span>
                  <span className="text-ink-soft">·</span>
                  <span className="text-pine font-extrabold">
                    إجمالي البيع: {formatFullCurrency(libraryTotals.selling, country)}
                  </span>
                </div>
              </div>

              {canManage && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || libraryTotals.count === 0}
                      onClick={() => void handleInsertCompanyLibraryBatch(false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {busy
                          ? 'جاري الإدراج...'
                          : `إدراج البنود المحللة في المقايسة (${libraryTotals.count})`}
                      </span>
                    </button>
                    {hasExistingItems && (
                      <button
                        type="button"
                        disabled={busy || libraryTotals.count === 0}
                        onClick={() => void handleInsertCompanyLibraryBatch(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>استبدال المقايسة الحالية</span>
                      </button>
                    )}
                  </div>
                  {onOpenRateLibrary && (
                    <button
                      type="button"
                      onClick={onOpenRateLibrary}
                      className="text-xs font-bold text-pine hover:underline"
                    >
                      تعديل أسعار الموردين في المكتبة ←
                    </button>
                  )}
                </div>
              )}

              <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-sand-soft text-ink-soft">
                      <th className="py-2 px-2 font-semibold w-8">إدراج</th>
                      <th className="py-2 px-3 font-semibold">البند والنطاق</th>
                      <th className="py-2 px-2 font-semibold">الكمية الهندسية</th>
                      <th className="py-2 px-2 font-semibold">سعر كراسة المواصفات (PC / مقطوع)</th>
                      <th className="py-2 px-3 font-semibold">سعر الوحدة المستخلص</th>
                      <th className="py-2 px-3 font-semibold">الإجمالي</th>
                      {canManage && <th className="py-2 px-2 font-semibold">للنموذج</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-soft">
                    {analyzedRows.map((row) => {
                      const { tpl, trace, qty, specOverride, breakdown, selected, rowTotal } = row;
                      const isPc = tpl.pricingMode === 'spec_pc_plus_install';
                      const isLump = tpl.pricingMode === 'lump_sum';
                      return (
                        <tr
                          key={tpl.id}
                          className={selected ? 'hover:bg-ivory-card/60' : 'opacity-50'}
                        >
                          <td className="py-2 px-2 text-center">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={(e) =>
                                setSelectedTplIds((prev) => ({
                                  ...prev,
                                  [tpl.id]: e.target.checked,
                                }))
                              }
                              className="accent-pine"
                              aria-label={`تحديد ${tpl.code}`}
                            />
                          </td>
                          <td className="py-2 px-3">
                            <div className="font-semibold text-ink-dark">
                              <span className="font-mono text-pine ml-1.5">{tpl.code}</span>
                              {tpl.title}
                            </div>
                            <div className="text-[11px] text-ink-mid mt-0.5 flex flex-wrap gap-1.5">
                              <span>{tpl.scope === 'central' ? 'مركزي مشترك' : 'تخصص المشروع'}</span>
                              <span>·</span>
                              <span>{trace}</span>
                              {!breakdown.isPriced && (
                                <span className="text-ochre font-bold">· بانتظار تسعير الشركة</span>
                              )}
                            </div>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={qty}
                                onChange={(e) =>
                                  setQtyOverrides((prev) => ({
                                    ...prev,
                                    [tpl.id]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-20 px-2 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono tabular-nums"
                              />
                              <span className="text-[11px] text-ink-soft">{tpl.unit}</span>
                            </div>
                          </td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {isPc || isLump ? (
                              <div className="flex flex-col gap-0.5">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={specOverride}
                                  onChange={(e) =>
                                    setSpecRateOverrides((prev) => ({
                                      ...prev,
                                      [tpl.id]: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  placeholder={isPc ? 'سعر توريد الكراسة' : 'القيمة المقطوعة'}
                                  className="w-28 px-2 py-1 rounded-lg bg-ivory-card border border-pine/40 text-xs font-mono tabular-nums"
                                />
                                <span className="text-[10px] text-ink-soft">
                                  {isPc ? `توريد PC + هالك ${tpl.specSupplyWastePct}%` : 'مقطوعية كراسة'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[11px] text-ink-soft">
                                {PRICING_MODE_LABELS[tpl.pricingMode].split('(')[0]}
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3 font-mono font-bold text-ink-dark tabular-nums whitespace-nowrap">
                            {formatFullCurrency(breakdown.sellingUnitPrice, country)}
                            <div className="text-[10px] font-normal text-ink-soft">
                              تكلفة:{breakdown.contractorExecutionCostUnit.toFixed(0)} · مخاطر:{tpl.riskPct}% · ربح:{tpl.profitMarginPct}%
                            </div>
                          </td>
                          <td className="py-2 px-3 font-mono font-extrabold text-pine tabular-nums whitespace-nowrap">
                            {formatFullCurrency(rowTotal, country)}
                          </td>
                          {canManage && onFillFormFromTemplate && (
                            <td className="py-2 px-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() =>
                                  onFillFormFromTemplate(
                                    templateToBoqPayload(tpl, qty, {
                                      specSupplyRate: isPc ? specOverride : undefined,
                                      lumpSumValue: isLump ? specOverride : undefined,
                                      notes: trace,
                                    })
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sand-border bg-ivory-card text-[11px] font-semibold text-pine hover:border-pine"
                              >
                                <ArrowDownToLine className="w-3 h-3" />
                                <span>تفصيل</span>
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* 3B. Optional Parametric Benchmark Guide */}
      {engineMode === 'parametric_guide' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl bg-ochre-tint border border-ochre/30 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-ink-dark">
              تنبيه مهني: هذا الجدول يعرض كميات وأرقاماً استرشادية عامة؛ يوصى بالاعتماد على تبويب &quot;مكتبة تحليل الأسعار الخاصة بالشركة&quot; لضمان تسعير 99% دون تخمين.
            </span>
            <div className="flex items-center gap-3 text-xs tabular-nums">
              <span>
                إدارية %:{' '}
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={params.indirectPct}
                  onChange={(e) =>
                    setParams((p) => ({ ...p, indirectPct: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="w-14 px-1.5 py-0.5 rounded bg-ivory-card border border-sand-border font-mono"
                />
              </span>
              <span>
                ربح %:{' '}
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={params.profitMarginPct}
                  onChange={(e) =>
                    setParams((p) => ({
                      ...p,
                      profitMarginPct: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-14 px-1.5 py-0.5 rounded bg-ivory-card border border-sand-border font-mono"
                />
              </span>
              <span className="font-bold text-pine">
                الإجمالي الاسترشادي: {formatFullCurrency(previewTotals.selling, country)}
              </span>
            </div>
          </div>

          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBatchSubmit(false)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{busy ? 'جاري الإدراج...' : `إدراج البنود الاسترشادية (${generatedLines.length})`}</span>
              </button>
              {hasExistingItems && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBatchSubmit(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>استبدال المقايسة الحالية</span>
                </button>
              )}
            </div>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-sand-soft text-ink-soft">
                  <th className="py-2 px-3 font-semibold">البند والمواصفة والأساس الهندسي</th>
                  <th className="py-2 px-3 font-semibold">التصنيف</th>
                  <th className="py-2 px-3 font-semibold">الكمية المحسوبة</th>
                  <th className="py-2 px-3 font-semibold">سعر الوحدة الاسترشادي</th>
                  <th className="py-2 px-3 font-semibold">الإجمالي</th>
                  {canManage && <th className="py-2 px-3 font-semibold">تعديل منفرد</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {generatedLines.map((line) => {
                  const s = calcLineSummary(line);
                  return (
                    <tr key={line.code} className="hover:bg-ivory-card/60">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-ink-dark">
                          <span className="font-mono text-pine ml-1.5">{line.code}</span>
                          {line.description}
                        </div>
                        <div className="text-[11px] text-ink-mid mt-0.5">{line.notes}</div>
                      </td>
                      <td className="py-2 px-3 text-[11px] text-ink-mid whitespace-nowrap">
                        {BOQ_CATEGORY_LABELS[line.category]}
                      </td>
                      <td className="py-2 px-3 tabular-nums whitespace-nowrap font-semibold text-ink-dark">
                        {line.estimatedQty.toLocaleString('en-US')} {line.unit}
                        <span className="block text-[10px] font-normal text-ink-soft">
                          هالك {line.wastePct}%
                        </span>
                      </td>
                      <td className="py-2 px-3 font-mono tabular-nums whitespace-nowrap text-ink-dark">
                        {formatFullCurrency(s.sellingUnit, country)}
                      </td>
                      <td className="py-2 px-3 font-mono font-bold text-pine tabular-nums whitespace-nowrap">
                        {formatFullCurrency(s.sellingTotal, country)}
                      </td>
                      {canManage && (
                        <td className="py-2 px-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onFillFormFromLine(line)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-sand-border bg-ivory-card text-[11px] font-semibold text-pine hover:border-pine"
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                            <span>نقل للنموذج</span>
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Quick Element Engineering Calculator */}
      <div className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sand-soft">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-pine" />
            <span className="text-xs font-bold text-ink-dark">
              4. حاسبة العناصر الهندسية الفردية (قواعد / أعمدة / حوائط / عزل / بانل / جبس)
            </span>
          </div>
          <span className="text-[11px] text-ink-mid">تعبئة فورية في نموذج البند التفصيلي</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          <label className="col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
            <span>نوع العنصر الهندسي</span>
            <select
              value={quickType}
              onChange={(e) => setQuickType(e.target.value as QuickFormulaType)}
              className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
            >
              {(Object.keys(QUICK_FORMULA_LABELS) as QuickFormulaType[]).map((k) => (
                <option key={k} value={k}>
                  {QUICK_FORMULA_LABELS[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
            <span>الطول (م)</span>
            <input
              type="number"
              min={0}
              step="any"
              value={qLength}
              onChange={(e) => setQLength(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
            <span>العرض (م)</span>
            <input
              type="number"
              min={0}
              step="any"
              value={qWidth}
              onChange={(e) => setQWidth(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
            <span>الارتفاع / السماكة (م)</span>
            <input
              type="number"
              min={0}
              step="any"
              value={qHeight}
              onChange={(e) => setQHeight(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
            <span>العدد</span>
            <input
              type="number"
              min={1}
              value={qCount}
              onChange={(e) => setQCount(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
            />
          </label>
          {quickType === 'concrete_element' ? (
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>حديد (كجم/م³)</span>
              <input
                type="number"
                min={60}
                value={qRebarKg}
                onChange={(e) => setQRebarKg(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
          ) : (
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>خصم الفتحات (م²)</span>
              <input
                type="number"
                min={0}
                step="any"
                value={qOpenings}
                onChange={(e) => setQOpenings(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-soft">
          <div className="flex flex-wrap items-center gap-3 text-xs tabular-nums">
            <span className="font-bold text-pine">
              الكمية الصافية: {quickResult.primaryQty.toLocaleString('en-US')} {quickResult.primaryUnit}
            </span>
            {quickResult.secondaryLabel && quickResult.secondaryQty !== undefined && (
              <>
                <span className="text-ink-soft">·</span>
                <span className="text-ink-dark font-semibold">
                  {quickResult.secondaryLabel}: {quickResult.secondaryQty.toLocaleString('en-US')}{' '}
                  {quickResult.secondaryUnit}
                </span>
              </>
            )}
            <span className="text-ink-soft">·</span>
            <span className="text-[11px] text-ink-mid font-mono">{quickResult.formulaTrace}</span>
          </div>

          {canManage && (
            <button
              type="button"
              onClick={handleFillQuickElement}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-ivory-card border border-pine text-xs font-semibold text-pine hover:bg-pine hover:text-ivory-card transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>تعبئة في نموذج البند التفصيلي</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
