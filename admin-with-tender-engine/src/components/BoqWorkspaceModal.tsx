import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  BookOpen,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Edit3,
  Eye,
  Landmark,
  Plus,
  Printer,
  RefreshCw,
  Ruler,
  Trash2,
  X,
} from 'lucide-react';
import { formatCompactCurrency, formatFullCurrency, type CountryProfile } from '../data/countries';
import type { AuthorityBlueprintItem, GeneratedBoqLine } from '../data/boqTakeoffEngine';
import {
  PRICING_MODE_LABELS,
  computeBoqItemBreakdown,
  templateToBoqPayload,
} from '../data/rateAnalysisEngine';
import type { UpsertBoqLineInput } from '../services/opsService';
import {
  BOQ_CATEGORY_LABELS,
  BUILDING_SECTOR_LABELS,
  WORK_NATURE_LABELS,
  type AuthorityComplianceItem,
  type AuthorityRequirementStage,
  type AuthorityRequirementStatus,
  type BoqAnalysisSnapshot,
  type BoqCategory,
  type BoqItem,
  type BoqPricingMode,
  type BuildingSector,
  type PriceMemoryItem,
  type RateAnalysisTemplate,
  type Tender,
  type TenderEvaluation,
  type TenderProfile,
  type WorkNature,
} from '../types/erp';
import { BoqTakeoffTab } from './BoqTakeoffTab';
import { AuthorityComplianceTab } from './AuthorityComplianceTab';

interface BoqWorkspaceModalProps {
  isOpen: boolean;
  country: CountryProfile;
  tender: Tender | null;
  tenderProfile?: TenderProfile | null;
  sector: BuildingSector;
  boqItems: BoqItem[];
  authorityItems: AuthorityComplianceItem[];
  priceMemory: PriceMemoryItem[];
  rateLibrary?: RateAnalysisTemplate[];
  evaluation?: TenderEvaluation;
  canManage: boolean;
  onClose: () => void;
  onUpsertBoqItem: (input: UpsertBoqLineInput & { tenderId: string }) => Promise<void>;
  onInsertAnalyzedBoqItems?: (input: {
    tenderId: string;
    workNature: WorkNature;
    sector: BuildingSector;
    replaceExisting: boolean;
    saveToMemory: boolean;
    items: Omit<UpsertBoqLineInput, 'tenderId' | 'projectId' | 'saveToMemory'>[];
  }) => Promise<void>;
  onBatchUpsertBoq: (input: {
    tenderId: string;
    sector: BuildingSector;
    replaceExisting: boolean;
    saveToMemory: boolean;
    items: GeneratedBoqLine[];
  }) => Promise<void>;
  onSaveTenderProfile?: (input: {
    workNature: WorkNature;
    propertyType: BuildingSector;
  }) => Promise<void>;
  onDeleteBoqItem: (id: string) => Promise<void>;
  onSyncTenderValue: (tender: Tender, totalSellingPrice: number) => Promise<void>;
  onSaveEvaluation: (input: {
    tenderId: string;
    estimatedMarginPct: number;
    liquidityRequired: number;
    capacityScore: number;
    clientRatingScore: number;
    notes: string;
  }) => Promise<void>;
  onInitAuthority: (sector: BuildingSector, blueprint: AuthorityBlueprintItem[]) => Promise<void>;
  onUpdateAuthorityItem: (input: {
    id: string;
    status: AuthorityRequirementStatus;
    estimatedFee: number;
    referenceNo?: string;
    notes?: string;
    includedInBoq?: boolean;
  }) => Promise<void>;
  onAddAuthorityItem: (input: {
    sector: BuildingSector;
    authorityName: string;
    requirementTitle: string;
    stage: AuthorityRequirementStage;
    mandatory: boolean;
    estimatedFee: number;
    notes?: string;
  }) => Promise<void>;
  onOpenRateLibrary?: () => void;
}

export function calcBoqBreakdown(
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
) {
  return computeBoqItemBreakdown(item);
}

export function BoqWorkspaceModal({
  isOpen,
  country,
  tender,
  tenderProfile,
  sector,
  boqItems,
  authorityItems,
  priceMemory,
  rateLibrary = [],
  evaluation,
  canManage,
  onClose,
  onUpsertBoqItem,
  onInsertAnalyzedBoqItems,
  onBatchUpsertBoq,
  onSaveTenderProfile,
  onDeleteBoqItem,
  onSyncTenderValue,
  onSaveEvaluation,
  onInitAuthority,
  onUpdateAuthorityItem,
  onAddAuthorityItem,
  onOpenRateLibrary,
}: BoqWorkspaceModalProps) {
  const [tab, setTab] = useState<'boq' | 'takeoff' | 'authorities' | 'eval'>('boq');
  const [boqViewMode, setBoqViewMode] = useState<'internal' | 'client_final'>('internal');
  const [workNature, setWorkNature] = useState<WorkNature>(
    tenderProfile?.workNature ?? tender?.workNature ?? 'new_build'
  );
  const [selectedSector, setSelectedSector] = useState<BuildingSector>(
    tenderProfile?.propertyType ?? sector
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | BoqCategory>('all');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // BOQ Form
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<BoqCategory>('structural');
  const [unit, setUnit] = useState('م3');
  const [estimatedQty, setEstimatedQty] = useState('100');
  const [wastePct, setWastePct] = useState('5');
  const [matCost, setMatCost] = useState('0');
  const [labCost, setLabCost] = useState('0');
  const [eqCost, setEqCost] = useState('0');
  const [subCost, setSubCost] = useState('0');
  const [siteLogisticsCost, setSiteLogisticsCost] = useState('0');
  const [indirectPct, setIndirectPct] = useState('10');
  const [riskPct, setRiskPct] = useState('5');
  const [profitPct, setProfitPct] = useState('15');
  const [pricingMode, setPricingMode] = useState<BoqPricingMode>('analyzed_unit');
  const [rateTemplateId, setRateTemplateId] = useState('');
  const [specSupplyRate, setSpecSupplyRate] = useState('0');
  const [specSupplyWastePct, setSpecSupplyWastePct] = useState('5');
  const [handlingPct, setHandlingPct] = useState('5');
  const [applyMarkupOnSpecSupply, setApplyMarkupOnSpecSupply] = useState(false);
  const [lumpSumValue, setLumpSumValue] = useState('0');
  const [analysisSnapshot, setAnalysisSnapshot] = useState<BoqAnalysisSnapshot | undefined>(
    undefined
  );
  const [notes, setNotes] = useState('');
  const [saveToMemory, setSaveToMemory] = useState(true);
  const [selectedMemoryId, setSelectedMemoryId] = useState('');

  // Bid / No-Bid Form
  const [evalMargin, setEvalMargin] = useState('18');
  const [evalLiquidity, setEvalLiquidity] = useState('0');
  const [evalCapacity, setEvalCapacity] = useState('80');
  const [evalClientRating, setEvalClientRating] = useState('85');
  const [evalNotes, setEvalNotes] = useState('');

  useEffect(() => {
    setSelectedSector(tenderProfile?.propertyType ?? sector);
    setWorkNature(tenderProfile?.workNature ?? tender?.workNature ?? 'new_build');
  }, [sector, tenderProfile?.propertyType, tenderProfile?.workNature, tender?.id]);

  useEffect(() => {
    if (!isOpen || !tender) return;
    setErrorMsg('');
    setStatusMsg('');
    setEditingItemId(null);
    setCategoryFilter('all');
    const existingCount = boqItems.filter((i) => i.tenderId === tender.id).length;
    setCode(`BOQ-${existingCount + 1}`);
    if (evaluation) {
      setEvalMargin(String(evaluation.estimatedMarginPct));
      setEvalLiquidity(String(evaluation.liquidityRequired));
      setEvalCapacity(String(evaluation.capacityScore));
      setEvalClientRating(String(evaluation.clientRatingScore));
      setEvalNotes(evaluation.notes);
    } else {
      setEvalMargin('18');
      setEvalLiquidity(String(Math.round(tender.value * 0.25)));
      setEvalCapacity('80');
      setEvalClientRating('85');
      setEvalNotes('');
    }
  }, [isOpen, tender?.id]);

  const tenderItems = useMemo(
    () => (tender ? boqItems.filter((item) => item.tenderId === tender.id) : []),
    [boqItems, tender]
  );

  const tradeBreakdown = useMemo(() => {
    const map = new Map<BoqCategory, { count: number; selling: number }>();
    for (const item of tenderItems) {
      const b = calcBoqBreakdown(item);
      const prev = map.get(item.category) ?? { count: 0, selling: 0 };
      map.set(item.category, {
        count: prev.count + 1,
        selling: prev.selling + b.totalSellingPrice,
      });
    }
    return Array.from(map.entries()).map(([cat, stats]) => ({
      category: cat,
      ...stats,
    }));
  }, [tenderItems]);

  if (!isOpen || !tender) return null;

  const grandSummary = tenderItems.reduce(
    (acc, item) => {
      const b = calcBoqBreakdown(item);
      acc.direct += b.totalDirectCost;
      acc.withIndirect += b.totalCostWithIndirect;
      acc.selling += b.totalSellingPrice;
      acc.profit += b.expectedProfit;
      return acc;
    },
    { direct: 0, withIndirect: 0, selling: 0, profit: 0 }
  );

  const filteredItems =
    categoryFilter === 'all'
      ? tenderItems
      : tenderItems.filter((item) => item.category === categoryFilter);

  const liveDraftCalc = calcBoqBreakdown({
    estimatedQty: Number(estimatedQty) || 0,
    wastePct: Number(wastePct) || 0,
    materialUnitCost: Number(matCost) || 0,
    laborUnitCost: Number(labCost) || 0,
    equipmentUnitCost: Number(eqCost) || 0,
    subcontractUnitCost: Number(subCost) || 0,
    siteLogisticsUnitCost: Number(siteLogisticsCost) || 0,
    indirectPct: Number(indirectPct) || 0,
    riskPct: Number(riskPct) || 0,
    profitMarginPct: Number(profitPct) || 0,
    pricingMode,
    specSupplyRate: Number(specSupplyRate) || 0,
    specSupplyWastePct: Number(specSupplyWastePct) || 0,
    handlingPct: Number(handlingPct) || 0,
    applyMarkupOnSpecSupply,
    lumpSumValue: Number(lumpSumValue) || 0,
  });

  const resetBoqForm = (nextIdx?: number) => {
    setEditingItemId(null);
    setDescription('');
    setNotes('');
    setMatCost('0');
    setLabCost('0');
    setEqCost('0');
    setSubCost('0');
    setSiteLogisticsCost('0');
    setSpecSupplyRate('0');
    setLumpSumValue('0');
    setPricingMode('analyzed_unit');
    setRateTemplateId('');
    setAnalysisSnapshot(undefined);
    setSelectedMemoryId('');
    setCode(`BOQ-${nextIdx ?? tenderItems.length + 1}`);
  };

  const handleEditRow = (item: BoqItem) => {
    setEditingItemId(item.id);
    setCode(item.code);
    setDescription(item.description);
    setCategory(item.category);
    setUnit(item.unit);
    setEstimatedQty(String(item.estimatedQty));
    setWastePct(String(item.wastePct));
    setMatCost(String(item.materialUnitCost));
    setLabCost(String(item.laborUnitCost));
    setEqCost(String(item.equipmentUnitCost));
    setSubCost(String(item.subcontractUnitCost));
    setSiteLogisticsCost(String(item.siteLogisticsUnitCost ?? 0));
    setIndirectPct(String(item.indirectPct));
    setRiskPct(String(item.riskPct ?? 0));
    setProfitPct(String(item.profitMarginPct));
    setPricingMode(item.pricingMode ?? 'analyzed_unit');
    setRateTemplateId(item.rateTemplateId ?? '');
    setSpecSupplyRate(String(item.specSupplyRate ?? 0));
    setSpecSupplyWastePct(String(item.specSupplyWastePct ?? 5));
    setHandlingPct(String(item.handlingPct ?? 5));
    setApplyMarkupOnSpecSupply(Boolean(item.applyMarkupOnSpecSupply));
    setLumpSumValue(String(item.lumpSumValue ?? 0));
    setAnalysisSnapshot(item.analysisSnapshot);
    setNotes(item.notes ?? '');
    setStatusMsg(`تعديل البند ${item.code} — عدّل القيم واضغط "حفظ التعديلات على البند".`);
  };

  const handleApplyMemory = (memId: string) => {
    setSelectedMemoryId(memId);
    const mem = priceMemory.find((m) => m.id === memId);
    if (!mem) return;
    setCode(mem.code);
    setDescription(mem.description);
    setCategory(mem.category);
    setUnit(mem.unit);
    setWastePct(String(mem.wastePct));
    setMatCost(String(mem.materialUnitCost));
    setLabCost(String(mem.laborUnitCost));
    setEqCost(String(mem.equipmentUnitCost));
    setSubCost(String(mem.subcontractUnitCost));
    setSiteLogisticsCost('0');
    setPricingMode('analyzed_unit');
    setRateTemplateId('');
    setAnalysisSnapshot(undefined);
    setStatusMsg(`تم استيراد تسعيرة "${mem.description}" من الذاكرة المؤسسية.`);
  };

  const applyTemplatePayloadToForm = (
    payload: ReturnType<typeof templateToBoqPayload>
  ) => {
    setEditingItemId(null);
    setCode(payload.code);
    setDescription(payload.description);
    setCategory(payload.category);
    setUnit(payload.unit);
    setEstimatedQty(String(payload.estimatedQty));
    setWastePct(String(payload.wastePct));
    setMatCost(String(payload.materialUnitCost));
    setLabCost(String(payload.laborUnitCost));
    setEqCost(String(payload.equipmentUnitCost));
    setSubCost(String(payload.subcontractUnitCost));
    setSiteLogisticsCost(String(payload.siteLogisticsUnitCost ?? 0));
    setIndirectPct(String(payload.indirectPct));
    setRiskPct(String(payload.riskPct ?? 0));
    setProfitPct(String(payload.profitMarginPct));
    setPricingMode(payload.pricingMode ?? 'analyzed_unit');
    setRateTemplateId(payload.rateTemplateId ?? '');
    setSpecSupplyRate(String(payload.specSupplyRate ?? 0));
    setSpecSupplyWastePct(String(payload.specSupplyWastePct ?? 5));
    setHandlingPct(String(payload.handlingPct ?? 5));
    setApplyMarkupOnSpecSupply(Boolean(payload.applyMarkupOnSpecSupply));
    setLumpSumValue(String(payload.lumpSumValue ?? 0));
    setAnalysisSnapshot(payload.analysisSnapshot);
    setNotes(payload.notes ?? '');
    setTab('boq');
    setStatusMsg(`تمت تعبئة "${payload.description}" بتحليل الشركة المفصل — أدخل الكمية وسعر الكراسة ثم احفظ.`);
  };

  const handleApplyRateTemplateId = (tplId: string) => {
    setRateTemplateId(tplId);
    const tpl = rateLibrary.find((t) => t.id === tplId);
    if (!tpl) return;
    applyTemplatePayloadToForm(
      templateToBoqPayload(tpl, Math.max(1, Number(estimatedQty) || 1))
    );
  };

  const handleFillFromTakeoff = (line: GeneratedBoqLine) => {
    setEditingItemId(null);
    setCode(line.code);
    setDescription(line.description);
    setCategory(line.category);
    setUnit(line.unit);
    setEstimatedQty(String(line.estimatedQty));
    setWastePct(String(line.wastePct));
    setMatCost(String(line.materialUnitCost));
    setLabCost(String(line.laborUnitCost));
    setEqCost(String(line.equipmentUnitCost));
    setSubCost(String(line.subcontractUnitCost));
    setSiteLogisticsCost('0');
    setIndirectPct(String(line.indirectPct));
    setRiskPct('0');
    setProfitPct(String(line.profitMarginPct));
    setPricingMode('analyzed_unit');
    setRateTemplateId('');
    setAnalysisSnapshot(undefined);
    setNotes(line.notes);
    setTab('boq');
    setStatusMsg(`تمت تعبئة "${line.description}" في نموذج البند التفصيلي — راجع واضغط إضافة.`);
  };

  const handleAddOrUpdateBoq = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    if (description.trim().length < 2) {
      setErrorMsg('يرجى إدخال وصف البند الهندسي.');
      return;
    }
    setSaving(true);
    try {
      await onUpsertBoqItem({
        id: editingItemId ?? undefined,
        tenderId: tender.id,
        code: code.trim() || undefined,
        description: description.trim(),
        category,
        unit: unit.trim() || 'م3',
        estimatedQty: Math.max(0, Number(estimatedQty) || 0),
        wastePct: Math.max(0, Number(wastePct) || 0),
        materialUnitCost: Math.max(0, Number(matCost) || 0),
        laborUnitCost: Math.max(0, Number(labCost) || 0),
        equipmentUnitCost: Math.max(0, Number(eqCost) || 0),
        subcontractUnitCost: Math.max(0, Number(subCost) || 0),
        siteLogisticsUnitCost: Math.max(0, Number(siteLogisticsCost) || 0),
        indirectPct: Math.max(0, Number(indirectPct) || 0),
        riskPct: Math.max(0, Number(riskPct) || 0),
        profitMarginPct: Math.max(0, Number(profitPct) || 0),
        pricingMode,
        rateTemplateId: rateTemplateId || undefined,
        specSupplyRate:
          pricingMode === 'spec_pc_plus_install'
            ? Math.max(0, Number(specSupplyRate) || 0)
            : 0,
        specSupplyWastePct: Math.max(0, Number(specSupplyWastePct) || 0),
        handlingPct: Math.max(0, Number(handlingPct) || 0),
        applyMarkupOnSpecSupply,
        lumpSumValue:
          pricingMode === 'lump_sum' ? Math.max(0, Number(lumpSumValue) || 0) : 0,
        analysisSnapshot,
        notes: notes.trim() || undefined,
        saveToMemory,
      });
      const wasEditing = Boolean(editingItemId);
      resetBoqForm(wasEditing ? tenderItems.length + 1 : tenderItems.length + 2);
      setStatusMsg(
        wasEditing
          ? 'تم تحديث بيانات البند وإعادة حساب إجمالي المقايسة.'
          : 'تم حفظ البند في مقايسة المناقصة وتحديث السعر الإجمالي.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ البند.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEvaluation = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setSaving(true);
    try {
      await onSaveEvaluation({
        tenderId: tender.id,
        estimatedMarginPct: Number(evalMargin) || 0,
        liquidityRequired: Math.max(0, Number(evalLiquidity) || 0),
        capacityScore: Math.min(100, Math.max(0, Number(evalCapacity) || 0)),
        clientRatingScore: Math.min(100, Math.max(0, Number(evalClientRating) || 0)),
        notes: evalNotes.trim(),
      });
      setStatusMsg('تم حفظ بطاقة تقييم الفرصة (Bid / No-Bid) للمناقصة.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ التقييم.');
    } finally {
      setSaving(false);
    }
  };

  const unpushedAuthorityCount = authorityItems.filter(
    (a) => !a.includedInBoq && a.estimatedFee > 0 && a.status !== 'not_applicable'
  ).length;

  const previewRec =
    Number(evalMargin) >= 14 && Number(evalCapacity) >= 65 && Number(evalClientRating) >= 65
      ? { label: 'توصية: التقدم للمناقصة (GO)', tone: 'text-pine bg-pine-tint border-pine' }
      : Number(evalMargin) >= 8 && Number(evalCapacity) >= 45
        ? { label: 'توصية: التقدم بحذر ومراجعة الشروط', tone: 'text-ink-dark bg-travertine border-sand-border' }
        : { label: 'توصية: عدم التقدم (NO-GO) — مخاطرة عالية', tone: 'text-terracotta bg-terracotta-tint border-terracotta' };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-dark/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="حصر الكميات وتسعير BOQ"
    >
      <div className="bg-ivory-card border border-sand-border rounded-2xl max-w-6xl w-full max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-sand-soft">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-mid">
              <span className="font-mono text-pine font-semibold">{tender.code}</span>
              <span>·</span>
              <span>{tender.client}</span>
              <span>·</span>
              <span className="font-semibold text-pine">
                {WORK_NATURE_LABELS[workNature]} · {BUILDING_SECTOR_LABELS[selectedSector]}
              </span>
            </div>
            <h3 className="font-headline text-xl font-bold text-ink-dark mt-0.5">
              حصر الكميات الهندسي وتسعير BOQ — {tender.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-lg bg-travertine border border-sand-border text-ink-dark flex items-center justify-center hover:border-pine shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-travertine border border-sand-border rounded-xl">
            <button
              type="button"
              onClick={() => setTab('boq')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'boq' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>مقايسة البنود ({tenderItems.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('takeoff')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'takeoff' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <Ruler className="w-3.5 h-3.5" />
              <span>محرك الحصر التخصصي</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('authorities')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'authorities' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <Landmark className="w-3.5 h-3.5" />
              <span>
                الدوائر الحكومية ({authorityItems.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('eval')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                tab === 'eval' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>جدوى العطاء (Bid/No-Bid)</span>
            </button>
          </div>

          {tenderItems.length > 0 && canManage && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  await onSyncTenderValue(tender, Math.round(grandSummary.selling));
                  setStatusMsg('تم تحديث القيمة التقديرية والضمان في بطاقة المناقصة وفق إجمالي BOQ.');
                } finally {
                  setSaving(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>
                اعتماد إجمالي BOQ للعطاء ({formatCompactCurrency(grandSummary.selling, country)})
              </span>
            </button>
          )}
        </div>

        {(statusMsg || errorMsg) && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold ${
              errorMsg
                ? 'bg-terracotta-tint border-terracotta text-terracotta'
                : 'bg-pine-tint border-pine text-pine'
            }`}
          >
            {errorMsg || statusMsg}
          </div>
        )}

        {tab === 'takeoff' && (
          <BoqTakeoffTab
            country={country}
            sector={selectedSector}
            workNature={workNature}
            indirectPct={Number(indirectPct) || 10}
            profitMarginPct={Number(profitPct) || 15}
            canManage={canManage}
            hasExistingItems={tenderItems.length > 0}
            rateLibrary={rateLibrary}
            onSelectClassification={(nextNature, nextProp) => {
              setWorkNature(nextNature);
              setSelectedSector(nextProp);
              if (onSaveTenderProfile) {
                void onSaveTenderProfile({ workNature: nextNature, propertyType: nextProp });
              }
            }}
            onInsertAnalyzedBatch={async ({
              workNature: batchNature,
              sector: batchSector,
              items,
              replaceExisting,
              saveToMemory: saveMem,
            }) => {
              setErrorMsg('');
              setStatusMsg('');
              if (onInsertAnalyzedBoqItems) {
                await onInsertAnalyzedBoqItems({
                  tenderId: tender.id,
                  workNature: batchNature,
                  sector: batchSector,
                  replaceExisting,
                  saveToMemory: saveMem,
                  items,
                });
              }
              setWorkNature(batchNature);
              setSelectedSector(batchSector);
              setTab('boq');
              setStatusMsg(
                `تم ${replaceExisting ? 'استبدال' : 'إدراج'} ${items.length} بند من مكتبة تحليل الأسعار لتصنيف "${WORK_NATURE_LABELS[batchNature]} · ${BUILDING_SECTOR_LABELS[batchSector]}".`
              );
            }}
            onInsertBatch={async ({ sector: batchSector, items, replaceExisting, saveToMemory: saveMem }) => {
              setErrorMsg('');
              setStatusMsg('');
              await onBatchUpsertBoq({
                tenderId: tender.id,
                sector: batchSector,
                replaceExisting,
                saveToMemory: saveMem,
                items,
              });
              setSelectedSector(batchSector);
              setTab('boq');
              setStatusMsg(
                `تم ${replaceExisting ? 'استبدال' : 'إدراج'} ${items.length} بند متخصص لتخصص "${BUILDING_SECTOR_LABELS[batchSector]}" في مقايسة المناقصة.`
              );
            }}
            onFillFormFromLine={handleFillFromTakeoff}
            onFillFormFromTemplate={applyTemplatePayloadToForm}
            onOpenRateLibrary={onOpenRateLibrary}
          />
        )}

        {tab === 'authorities' && (
          <AuthorityComplianceTab
            country={country}
            sector={selectedSector}
            workNature={workNature}
            items={authorityItems}
            canManage={canManage}
            onInitChecklist={async (nextSector, blueprint) => {
              setErrorMsg('');
              await onInitAuthority(nextSector, blueprint);
              setSelectedSector(nextSector);
              setStatusMsg(
                `تم توليد ${blueprint.length} متطلب رسمي للدوائر الحكومية وفق تخصص "${WORK_NATURE_LABELS[workNature]} · ${BUILDING_SECTOR_LABELS[nextSector]}" ومعايير ${country.name}.`
              );
            }}
            onUpdateItem={async (input) => {
              setErrorMsg('');
              await onUpdateAuthorityItem(input);
              setStatusMsg('تم تحديث حالة متطلب الجهة الحكومية.');
            }}
            onAddCustomItem={async (input) => {
              setErrorMsg('');
              await onAddAuthorityItem({ ...input, sector: selectedSector });
              setStatusMsg('تمت إضافة متطلب الجهة الحكومية للمناقصة.');
            }}
            onPushFeesToBoq={async (itemsToPush) => {
              setErrorMsg('');
              const feeLines: GeneratedBoqLine[] = itemsToPush.map((a, idx) => ({
                code: `AUTH-${idx + 1}`,
                description: `رسوم ومتطلبات ${a.authorityName}: ${a.requirementTitle}`,
                category: 'authority_fees',
                unit: 'مقطوعية',
                estimatedQty: 1,
                wastePct: 0,
                materialUnitCost: 0,
                laborUnitCost: 0,
                equipmentUnitCost: 0,
                subcontractUnitCost: a.estimatedFee,
                indirectPct: 0,
                profitMarginPct: 0,
                notes: a.notes || 'رسوم نظامية وترخيصية مستردة/مباشرة للدوائر الحكومية',
              }));
              await onBatchUpsertBoq({
                tenderId: tender.id,
                sector: selectedSector,
                replaceExisting: false,
                saveToMemory: false,
                items: feeLines,
              });
              await Promise.all(
                itemsToPush.map((a) =>
                  onUpdateAuthorityItem({
                    id: a.id,
                    status: a.status,
                    estimatedFee: a.estimatedFee,
                    referenceNo: a.referenceNo,
                    includedInBoq: true,
                  })
                )
              );
              setTab('boq');
              setStatusMsg(
                `تم ترحيل ${itemsToPush.length} بنود رسوم وتراخيص حكومية إلى مقايسة العطاء بنجاح.`
              );
            }}
          />
        )}

        {tab === 'boq' && (
          <>
            {/* Summary Metrics */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl p-3.5 bg-travertine border border-sand-border">
                <span className="text-[11px] text-ink-soft">التكلفة المباشرة + الهالك</span>
                <p className="font-headline text-lg font-bold text-ink-dark tabular-nums mt-1">
                  {formatCompactCurrency(grandSummary.direct, country)}
                </p>
              </div>
              <div className="rounded-xl p-3.5 bg-travertine border border-sand-border">
                <span className="text-[11px] text-ink-soft">التكلفة الكلية (+ غير المباشرة)</span>
                <p className="font-headline text-lg font-bold text-ink-dark tabular-nums mt-1">
                  {formatCompactCurrency(grandSummary.withIndirect, country)}
                </p>
              </div>
              <div className="rounded-xl p-3.5 bg-pine-tint border border-pine">
                <span className="text-[11px] text-pine">سعر البيع الإجمالي للعطاء</span>
                <p className="font-headline text-lg font-bold text-pine tabular-nums mt-1">
                  {formatFullCurrency(grandSummary.selling, country)}
                </p>
              </div>
              <div className="rounded-xl p-3.5 bg-travertine border border-sand-border">
                <span className="text-[11px] text-ink-soft">صافي الربح المقدر</span>
                <p className="font-headline text-lg font-bold text-pine tabular-nums mt-1">
                  {formatCompactCurrency(grandSummary.profit, country)}
                </p>
              </div>
            </div>

            {/* Authority Reminder or Quick Takeoff Shortcut */}
            {(tenderItems.length === 0 || authorityItems.length === 0 || unpushedAuthorityCount > 0) && (
              <div className="rounded-xl bg-travertine border border-sand-border p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-ink-dark">
                  {tenderItems.length === 0
                    ? 'يمكنك توليد كامل مقايسة التخصص (فلل، مباني، مستودعات PEB، فت أوت، صيانة) بضغطة واحدة من محرك الحصر التخصصي.'
                    : authorityItems.length === 0
                      ? 'تنبيه تسعير: لم تُراجع اشتراطات ورسوم الدوائر الحكومية لهذا التخصص بعد.'
                      : `يوجد ${unpushedAuthorityCount} رسوم دوائر حكومية غير مدرجة في جدول الكميات BOQ.`}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {tenderItems.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setTab('takeoff')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pine text-ivory-card font-semibold whitespace-nowrap"
                    >
                      <Ruler className="w-3.5 h-3.5" />
                      <span>فتح محرك الحصر التخصصي</span>
                    </button>
                  )}
                  {(authorityItems.length === 0 || unpushedAuthorityCount > 0) && (
                    <button
                      type="button"
                      onClick={() => setTab('authorities')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ivory-card border border-pine text-pine font-semibold hover:bg-pine hover:text-ivory-card whitespace-nowrap"
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      <span>مراجعة الدوائر الحكومية والرسوم</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Trade Breakdown Strip */}
            {tradeBreakdown.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                {tradeBreakdown.map((t) => {
                  const pct =
                    grandSummary.selling > 0
                      ? Math.round((t.selling / grandSummary.selling) * 100)
                      : 0;
                  const activeCat = categoryFilter === t.category;
                  return (
                    <button
                      key={t.category}
                      type="button"
                      onClick={() =>
                        setCategoryFilter(activeCat ? 'all' : t.category)
                      }
                      className={`text-right rounded-lg p-2.5 border text-[11px] transition-colors ${
                        activeCat
                          ? 'bg-pine-tint border-pine'
                          : 'bg-travertine border-sand-border hover:border-pine'
                      }`}
                    >
                      <div className="font-semibold text-ink-dark truncate">
                        {BOQ_CATEGORY_LABELS[t.category]}
                      </div>
                      <div className="flex items-center justify-between gap-2 mt-1 tabular-nums">
                        <span className="font-bold text-pine">
                          {formatCompactCurrency(t.selling, country)}
                        </span>
                        <span className="text-ink-soft">
                          {pct}% · {t.count} بند
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Price Memory & Rate Analysis Library Quick Import + New/Edit BOQ Item Form */}
            {canManage && boqViewMode === 'internal' && (
              <form
                onSubmit={(e) => void handleAddOrUpdateBoq(e)}
                className="print:hidden rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-sand-soft">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-ink-dark">
                      {editingItemId
                        ? `تعديل البند (${code})`
                        : 'إضافة / تحليل بند (صفر تخمين — مواد + تشوين + تنفيذ + كراسة PC + مخاطر + ربح)'}
                    </span>
                    {editingItemId && (
                      <button
                        type="button"
                        onClick={() => resetBoqForm()}
                        className="text-[11px] font-semibold text-terracotta hover:underline"
                      >
                        إلغاء التعديل
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-pine" />
                      <select
                        value={rateTemplateId}
                        onChange={(e) => handleApplyRateTemplateId(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-pine/40 text-xs text-ink-dark font-semibold max-w-[230px]"
                      >
                        <option value="">استيراد من مكتبة تحليل الأسعار ({rateLibrary.length})...</option>
                        {rateLibrary.map((tpl) => (
                          <option key={tpl.id} value={tpl.id}>
                            [{tpl.scope === 'central' ? 'مركزي' : 'تخصص'}] {tpl.code} · {tpl.title}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Database className="w-3.5 h-3.5 text-ink-mid" />
                      <select
                        value={selectedMemoryId}
                        onChange={(e) => handleApplyMemory(e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs text-ink-dark max-w-[210px]"
                      >
                        <option value="">استيراد من ذاكرة الأسعار...</option>
                        {priceMemory.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.code} · {m.description} ({m.unit})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الكود</span>
                    <input
                      type="text"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
                    />
                  </label>
                  <label className="sm:col-span-3 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>وصف البند الهندسي</span>
                    <input
                      type="text"
                      required
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="مثال: توريد وصب خرسانة مسلحة عيار 40"
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>التصنيف</span>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as BoqCategory)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    >
                      {(Object.keys(BOQ_CATEGORY_LABELS) as BoqCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {BOQ_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الوحدة</span>
                    <input
                      type="text"
                      required
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>منهجية تسعير البند</span>
                    <select
                      value={pricingMode}
                      onChange={(e) => setPricingMode(e.target.value as BoqPricingMode)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold"
                    >
                      {(['analyzed_unit', 'spec_pc_plus_install', 'lump_sum'] as BoqPricingMode[]).map(
                        (mode) => (
                          <option key={mode} value={mode}>
                            {PRICING_MODE_LABELS[mode]}
                          </option>
                        )
                      )}
                    </select>
                  </label>

                  {pricingMode === 'spec_pc_plus_install' && (
                    <>
                      <label className="flex flex-col gap-1 text-[11px] font-bold text-pine">
                        <span>سعر التوريد بكراسة المواصفات (PC / {unit})</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={specSupplyRate}
                          onChange={(e) => setSpecSupplyRate(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-pine text-xs font-mono tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                        <span>هالك قص الكراسة % · مناولة %</span>
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={specSupplyWastePct}
                            onChange={(e) => setSpecSupplyWastePct(e.target.value)}
                            title="نسبة هالك قص وتكسر بند الكراسة"
                            className="w-1/2 px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono tabular-nums"
                          />
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            disabled={applyMarkupOnSpecSupply}
                            value={handlingPct}
                            onChange={(e) => setHandlingPct(e.target.value)}
                            title="نسبة مناولة وإشراف"
                            className="w-1/2 px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono tabular-nums disabled:opacity-50"
                          />
                        </div>
                      </label>
                    </>
                  )}

                  {pricingMode === 'lump_sum' && (
                    <>
                      <label className="flex flex-col gap-1 text-[11px] font-bold text-pine">
                        <span>القيمة المقطوعة بالكراسة (Lump Sum)</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={lumpSumValue}
                          onChange={(e) => setLumpSumValue(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-pine text-xs font-mono tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                        <span>نسبة مناولة المقطوعة %</span>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          disabled={applyMarkupOnSpecSupply}
                          value={handlingPct}
                          onChange={(e) => setHandlingPct(e.target.value)}
                          className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono tabular-nums disabled:opacity-50"
                        />
                      </label>
                    </>
                  )}
                </div>

                {pricingMode !== 'analyzed_unit' && (
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-ink-dark cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyMarkupOnSpecSupply}
                      onChange={(e) => setApplyMarkupOnSpecSupply(e.target.checked)}
                      className="accent-pine"
                    />
                    <span>
                      تطبيق كامل نسب (الإدارية + المخاطر + الربح) على توريد الكراسة بدلاً من الاكتفاء بنسبة المناولة
                    </span>
                  </label>
                )}

                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الكمية</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={estimatedQty}
                      onChange={(e) => setEstimatedQty(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>هالك مواد %</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step="any"
                      value={wastePct}
                      onChange={(e) => setWastePct(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>{pricingMode === 'spec_pc_plus_install' ? 'مواد مساعدة' : 'مواد/وحدة'}</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={matCost}
                      onChange={(e) => setMatCost(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>تشوين/رش/نظافة</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={siteLogisticsCost}
                      onChange={(e) => setSiteLogisticsCost(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>عمالة/وحدة</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={labCost}
                      onChange={(e) => setLabCost(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>معدات/وحدة</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={eqCost}
                      onChange={(e) => setEqCost(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>م.باطن/وحدة</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={subCost}
                      onChange={(e) => setSubCost(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>إدارية %</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step="any"
                      value={indirectPct}
                      onChange={(e) => setIndirectPct(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ochre">
                    <span>مخاطر %</span>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      step="any"
                      value={riskPct}
                      onChange={(e) => setRiskPct(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-ochre/40 text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-pine">
                    <span>ربح %</span>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      step="any"
                      value={profitPct}
                      onChange={(e) => setProfitPct(e.target.value)}
                      className="px-2 py-1.5 rounded-lg bg-ivory-card border border-pine/40 text-xs tabular-nums"
                    />
                  </label>
                </div>

                <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                  <span>ملاحظات وأساس الحساب الهندسي</span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="الأبعاد، المعامل الهندسي، أو اشتراط الجهة..."
                    className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-soft">
                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <span className="text-ink-mid tabular-nums">
                      سعر بيع الوحدة المستخلص:{' '}
                      <strong className="text-pine">
                        {formatFullCurrency(liveDraftCalc.sellingUnitPrice, country)}
                      </strong>
                    </span>
                    <span className="text-ink-mid tabular-nums">
                      إجمالي البند:{' '}
                      <strong className="text-ink-dark">
                        {formatFullCurrency(liveDraftCalc.totalSellingPrice, country)}
                      </strong>
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-ink-dark cursor-pointer">
                      <input
                        type="checkbox"
                        checked={saveToMemory}
                        onChange={(e) => setSaveToMemory(e.target.checked)}
                        className="accent-pine"
                      />
                      <BookmarkPlus className="w-3.5 h-3.5 text-pine" />
                      <span>حفظ السعر في الذاكرة المؤسسية</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {saving
                        ? 'جاري الحفظ...'
                        : editingItemId
                          ? 'حفظ التعديلات على البند'
                          : 'إضافة البند للمقايسة'}
                    </span>
                  </button>
                </div>
              </form>
            )}

            {/* Presentation Switch: Internal Analysis vs Clean Client/Consultant BOQ */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 p-1 rounded-xl border border-sand-border bg-travertine print:hidden">
                <button
                  type="button"
                  onClick={() => setBoqViewMode('internal')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                    boqViewMode === 'internal'
                      ? 'bg-pine text-white'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>عرض التحليل الداخلي للشركة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBoqViewMode('client_final')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                    boqViewMode === 'client_final'
                      ? 'bg-pine text-white'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>جدول الكميات النهائي (للمالك والاستشاري)</span>
                </button>
              </div>

              {boqViewMode === 'client_final' && tenderItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-pine bg-pine-tint text-pine text-xs font-bold hover:bg-pine hover:text-white whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة جدول الكميات النهائي</span>
                </button>
              )}
            </div>

            {/* Category Filter Header */}
            {categoryFilter !== 'all' && (
              <div className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-pine-tint border border-pine print:hidden">
                <span className="font-semibold text-pine">
                  تصفية حسب: {BOQ_CATEGORY_LABELS[categoryFilter]} ({filteredItems.length} بند)
                </span>
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="font-semibold text-pine hover:underline"
                >
                  إظهار جميع البنود ({tenderItems.length})
                </button>
              </div>
            )}

            {/* BOQ Items Table */}
            <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
              {boqViewMode === 'client_final' ? (
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-sand-soft text-ink-dark bg-ivory-card">
                      <th className="py-2.5 px-3 font-bold">الكود</th>
                      <th className="py-2.5 px-3 font-bold">بيان البند والمواصفات الهندسية</th>
                      <th className="py-2.5 px-3 font-bold">الوحدة</th>
                      <th className="py-2.5 px-3 font-bold">الكمية</th>
                      <th className="py-2.5 px-3 font-bold">سعر الوحدة النهائي</th>
                      <th className="py-2.5 px-3 font-bold">الإجمالي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-soft">
                    {filteredItems.map((item) => {
                      const b = calcBoqBreakdown(item);
                      return (
                        <tr key={item.id} className="hover:bg-ivory-card/60">
                          <td className="py-2.5 px-3 font-mono font-bold text-pine whitespace-nowrap">
                            {item.code}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-ink-dark">{item.description}</div>
                            <div className="text-[11px] text-ink-soft">
                              {BOQ_CATEGORY_LABELS[item.category]}
                              {(item.specSupplyRate ?? 0) > 0 &&
                                ` · شامل توريد بمواصفات (${formatFullCurrency(item.specSupplyRate ?? 0, country)}/${item.unit})`}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-ink-dark whitespace-nowrap">
                            {item.unit}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-ink-dark tabular-nums whitespace-nowrap">
                            {item.estimatedQty.toLocaleString('en-US')}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-ink-dark tabular-nums whitespace-nowrap">
                            {formatFullCurrency(b.sellingUnitPrice, country)}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-extrabold text-pine tabular-nums whitespace-nowrap">
                            {formatFullCurrency(b.totalSellingPrice, country)}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredItems.length > 0 && (
                      <tr className="bg-pine-tint border-t-2 border-pine font-extrabold">
                        <td colSpan={5} className="py-3 px-3 text-left text-ink-dark">
                          الإجمالي النهائي لجدول الكميات ({tender.code})
                        </td>
                        <td className="py-3 px-3 font-mono text-sm text-pine tabular-nums whitespace-nowrap">
                          {formatFullCurrency(grandSummary.selling, country)}
                        </td>
                      </tr>
                    )}
                    {filteredItems.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-ink-mid">
                          لا توجد بنود مسجلة بعد في جدول الكميات لهذه المناقصة.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-sand-soft text-ink-soft">
                      <th className="py-2.5 px-3 font-semibold">البند والمواصفات</th>
                      <th className="py-2.5 px-3 font-semibold">الكمية / الهالك</th>
                      <th className="py-2.5 px-3 font-semibold">تفصيل التكلفة (مواد + تشوين + تنفيذ + كراسة PC)</th>
                      <th className="py-2.5 px-3 font-semibold">الهوامش (إدارية / مخاطر / ربح)</th>
                      <th className="py-2.5 px-3 font-semibold">سعر بيع الوحدة</th>
                      <th className="py-2.5 px-3 font-semibold">إجمالي البند</th>
                      {canManage && <th className="py-2.5 px-3 font-semibold">إجراء</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand-soft">
                    {filteredItems.map((item) => {
                      const b = calcBoqBreakdown(item);
                      const isEditingRow = editingItemId === item.id;
                      return (
                        <tr
                          key={item.id}
                          className={isEditingRow ? 'bg-pine-tint/60' : 'hover:bg-ivory-card/60'}
                        >
                          <td className="py-2.5 px-3">
                            <div className="font-semibold text-ink-dark">
                              <span className="font-mono text-pine ml-1.5">{item.code}</span>
                              {item.description}
                            </div>
                            <div className="text-[11px] text-ink-soft">
                              {BOQ_CATEGORY_LABELS[item.category]}
                              {item.notes ? ` · ${item.notes}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-ink-dark">
                              {item.estimatedQty.toLocaleString('en-US')} {item.unit}
                            </div>
                            <div className="text-[11px] text-ink-soft">هالك {item.wastePct}%</div>
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-[11px] text-ink-mid">
                            م:{item.materialUnitCost} · تش:{item.siteLogisticsUnitCost ?? 0} · ع:{item.laborUnitCost} · مع:{item.equipmentUnitCost} · ب:{item.subcontractUnitCost}
                            {b.pcSupplyWithWasteUnit > 0 && (
                              <div className="text-pine font-semibold">
                                توريد كراسة PC + هالك: {b.pcSupplyWithWasteUnit.toFixed(1)}
                              </div>
                            )}
                            {b.lumpSumUnit > 0 && (
                              <div className="text-pine font-semibold">
                                قيمة مقطوعة: {b.lumpSumUnit.toFixed(1)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-[11px] text-ink-mid whitespace-nowrap">
                            إدارية {item.indirectPct}% · مخاطر {item.riskPct ?? 0}%
                            <div className="text-pine font-semibold">
                              ربح {item.profitMarginPct}%
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono font-semibold text-ink-dark tabular-nums whitespace-nowrap">
                            {formatFullCurrency(b.sellingUnitPrice, country)}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-pine tabular-nums whitespace-nowrap">
                            {formatFullCurrency(b.totalSellingPrice, country)}
                          </td>
                          {canManage && (
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleEditRow(item)}
                                  aria-label={`تعديل ${item.code}`}
                                  className="p-1 rounded text-ink-soft hover:text-pine"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void onDeleteBoqItem(item.id)}
                                  aria-label={`حذف ${item.code}`}
                                  className="p-1 rounded text-ink-soft hover:text-terracotta"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {filteredItems.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-ink-mid">
                          لا توجد بنود مسجلة بعد في حصر الكميات لهذه المناقصة.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {tab === 'eval' && (
          <form onSubmit={(e) => void handleSaveEvaluation(e)} className="flex flex-col gap-4">
            <div className={`rounded-xl border p-4 flex items-center justify-between gap-3 ${previewRec.tone}`}>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                <span className="font-headline text-base font-bold">{previewRec.label}</span>
              </div>
              <span className="text-xs">تقييم حسابي استرشادي لقرار الدخول في المنافسة</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>هامش الربح المتوقع (%)</span>
                <input
                  type="number"
                  step="0.5"
                  disabled={!canManage}
                  value={evalMargin}
                  onChange={(e) => setEvalMargin(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>السيولة المبدئية المطلوبة ({country.currencySymbol})</span>
                <input
                  type="number"
                  min={0}
                  disabled={!canManage}
                  value={evalLiquidity}
                  onChange={(e) => setEvalLiquidity(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>جاهزية الطاقم والمعدات (0 - 100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canManage}
                  value={evalCapacity}
                  onChange={(e) => setEvalCapacity(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>ملاءة وسرعة سداد العميل (0 - 100)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={!canManage}
                  value={evalClientRating}
                  onChange={(e) => setEvalClientRating(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>مبررات القرار الفني والمالي (Bid / No-Bid Notes)</span>
              <textarea
                rows={3}
                disabled={!canManage}
                value={evalNotes}
                onChange={(e) => setEvalNotes(e.target.value)}
                placeholder="ملخص المخاطر التعاقدية، توفر المواد، وتوازن التدفق النقدي..."
                className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
              />
            </label>

            {canManage && (
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                >
                  {saving ? 'جاري الحفظ...' : 'اعتماد بطاقة تقييم الفرصة'}
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
