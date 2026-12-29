import { useState, type FormEvent } from 'react';
import {
  Building,
  CheckCircle2,
  ClipboardCheck,
  Landmark,
  Plus,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import type { AuthorityBlueprintItem } from '../data/boqTakeoffEngine';
import { buildSectorAuthorityRequirements } from '../data/rateAnalysisEngine';
import {
  AUTHORITY_STAGE_LABELS,
  AUTHORITY_STATUS_LABELS,
  BUILDING_SECTOR_LABELS,
  WORK_NATURE_LABELS,
  type AuthorityComplianceItem,
  type AuthorityRequirementStage,
  type AuthorityRequirementStatus,
  type BuildingSector,
  type WorkNature,
} from '../types/erp';

interface AuthorityComplianceTabProps {
  country: CountryProfile;
  sector: BuildingSector;
  workNature?: WorkNature;
  items: AuthorityComplianceItem[];
  canManage: boolean;
  onInitChecklist: (sector: BuildingSector, blueprint: AuthorityBlueprintItem[]) => Promise<void>;
  onUpdateItem: (input: {
    id: string;
    status: AuthorityRequirementStatus;
    estimatedFee: number;
    referenceNo?: string;
    notes?: string;
    includedInBoq?: boolean;
  }) => Promise<void>;
  onAddCustomItem: (input: {
    authorityName: string;
    requirementTitle: string;
    stage: AuthorityRequirementStage;
    mandatory: boolean;
    estimatedFee: number;
    notes?: string;
  }) => Promise<void>;
  onPushFeesToBoq?: (itemsToPush: AuthorityComplianceItem[]) => Promise<void>;
}

const STAGES: AuthorityRequirementStage[] = ['before_start', 'during_execution', 'before_handover'];

export function AuthorityComplianceTab({
  country,
  sector,
  workNature = 'new_build',
  items,
  canManage,
  onInitChecklist,
  onUpdateItem,
  onAddCustomItem,
  onPushFeesToBoq,
}: AuthorityComplianceTabProps) {
  const [stageFilter, setStageFilter] = useState<'all' | AuthorityRequirementStage>('all');
  const [busy, setBusy] = useState(false);
  const [draftEdits, setDraftEdits] = useState<
    Record<string, { fee: string; refNo: string; status: AuthorityRequirementStatus }>
  >({});

  // Custom Authority Item Form
  const [customAuthority, setCustomAuthority] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customStage, setCustomStage] = useState<AuthorityRequirementStage>('before_start');
  const [customFee, setCustomFee] = useState('0');
  const [customMandatory, setCustomMandatory] = useState(true);
  const [customNotes, setCustomNotes] = useState('');

  const approvedCount = items.filter((i) => i.status === 'approved').length;
  const beforeStartPending = items.filter(
    (i) => i.stage === 'before_start' && i.mandatory && i.status !== 'approved' && i.status !== 'not_applicable'
  ).length;
  const totalEstimatedFees = items
    .filter((i) => i.status !== 'not_applicable')
    .reduce((s, i) => s + i.estimatedFee, 0);

  const unpushedFeeItems = items.filter(
    (i) => !i.includedInBoq && i.estimatedFee > 0 && i.status !== 'not_applicable'
  );
  const unpushedTotal = unpushedFeeItems.reduce((s, i) => s + i.estimatedFee, 0);

  const filteredItems = items.filter((i) => stageFilter === 'all' || i.stage === stageFilter);

  const handleSeedAuthorities = async () => {
    setBusy(true);
    try {
      const blueprint = buildSectorAuthorityRequirements(workNature, sector, country);
      await onInitChecklist(sector, blueprint);
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (
    item: AuthorityComplianceItem,
    nextStatus: AuthorityRequirementStatus
  ) => {
    const draft = draftEdits[item.id];
    const nextFee = draft ? Math.max(0, Number(draft.fee) || 0) : item.estimatedFee;
    const nextRef = draft ? draft.refNo : item.referenceNo ?? '';
    setDraftEdits((prev) => ({
      ...prev,
      [item.id]: { fee: String(nextFee), refNo: nextRef, status: nextStatus },
    }));
    setBusy(true);
    try {
      await onUpdateItem({
        id: item.id,
        status: nextStatus,
        estimatedFee: nextFee,
        referenceNo: nextRef.trim() || undefined,
        includedInBoq: item.includedInBoq,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRowDetails = async (item: AuthorityComplianceItem) => {
    const draft = draftEdits[item.id];
    const nextStatus = draft?.status ?? item.status;
    const nextFee = draft ? Math.max(0, Number(draft.fee) || 0) : item.estimatedFee;
    const nextRef = draft ? draft.refNo : item.referenceNo ?? '';
    setBusy(true);
    try {
      await onUpdateItem({
        id: item.id,
        status: nextStatus,
        estimatedFee: nextFee,
        referenceNo: nextRef.trim() || undefined,
        includedInBoq: item.includedInBoq,
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePushFees = async () => {
    if (!onPushFeesToBoq || unpushedFeeItems.length === 0) return;
    setBusy(true);
    try {
      await onPushFeesToBoq(unpushedFeeItems);
    } finally {
      setBusy(false);
    }
  };

  const handleAddCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (customAuthority.trim().length < 2 || customTitle.trim().length < 2) return;
    setBusy(true);
    try {
      await onAddCustomItem({
        authorityName: customAuthority.trim(),
        requirementTitle: customTitle.trim(),
        stage: customStage,
        mandatory: customMandatory,
        estimatedFee: Math.max(0, Number(customFee) || 0),
        notes: customNotes.trim() || undefined,
      });
      setCustomAuthority('');
      setCustomTitle('');
      setCustomFee('0');
      setCustomNotes('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header Banner */}
      <div className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs text-pine font-semibold">
            <Landmark className="w-4 h-4" />
            <span>
              متطلبات الدوائر الحكومية المختصة — {WORK_NATURE_LABELS[workNature]} · {BUILDING_SECTOR_LABELS[sector]}
            </span>
          </div>
          <p className="text-[11px] text-ink-mid mt-1">
            الدولة: {country.name} · المرجعية: {country.buildingCode} · المنصة: {country.tenderPlatform}
          </p>
        </div>

        {canManage && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSeedAuthorities()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {items.length === 0
                ? 'توليد قائمة الدوائر والاشتراطات المتخصصة'
                : 'تحديث القائمة وفق التخصص والدولة'}
            </span>
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="rounded-xl p-3 bg-travertine border border-sand-border">
          <span className="text-[11px] text-ink-soft">إجمالي اشتراطات الدوائر</span>
          <p className="font-headline text-lg font-bold text-ink-dark tabular-nums mt-0.5">
            {items.length} متطلب
          </p>
        </div>
        <div className="rounded-xl p-3 bg-travertine border border-sand-border">
          <span className="text-[11px] text-ink-soft">المعتمد / المكتمل</span>
          <p className="font-headline text-lg font-bold text-pine tabular-nums mt-0.5">
            {approvedCount} / {items.length}
          </p>
        </div>
        <div
          className={`rounded-xl p-3 border ${
            beforeStartPending > 0 ? 'bg-terracotta-tint border-terracotta' : 'bg-travertine border-sand-border'
          }`}
        >
          <span className={`text-[11px] ${beforeStartPending > 0 ? 'text-terracotta font-semibold' : 'text-ink-soft'}`}>
            معلق قبل المباشرة
          </span>
          <p
            className={`font-headline text-lg font-bold tabular-nums mt-0.5 ${
              beforeStartPending > 0 ? 'text-terracotta' : 'text-pine'
            }`}
          >
            {beforeStartPending} إلزامي
          </p>
        </div>
        <div className="rounded-xl p-3 bg-pine-tint border border-pine">
          <span className="text-[11px] text-pine">إجمالي الرسوم النظامية المقدرة</span>
          <p className="font-headline text-lg font-bold text-pine tabular-nums mt-0.5">
            {formatFullCurrency(totalEstimatedFees, country)}
          </p>
        </div>
      </div>

      {/* Push Fees into BOQ Action */}
      {onPushFeesToBoq && canManage && unpushedFeeItems.length > 0 && (
        <div className="rounded-xl bg-terracotta-tint border border-terracotta p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-ink-dark">
            <ShieldAlert className="w-4 h-4 text-terracotta shrink-0" />
            <span>
              يوجد <strong>{unpushedFeeItems.length}</strong> رسوم جهات حكومية / فحوصات بإجمالي{' '}
              <strong className="tabular-nums">{formatFullCurrency(unpushedTotal, country)}</strong> غير مدرجة
              بعد في مقايسة العطاء BOQ.
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePushFees()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>ترحيل الرسوم إلى جدول الكميات BOQ</span>
          </button>
        </div>
      )}

      {/* Stage Filter */}
      {items.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-travertine border border-sand-border rounded-xl self-start text-xs">
          <button
            type="button"
            onClick={() => setStageFilter('all')}
            className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
              stageFilter === 'all' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            كل المراحل ({items.length})
          </button>
          {STAGES.map((st) => {
            const count = items.filter((i) => i.stage === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStageFilter(st)}
                className={`px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap ${
                  stageFilter === st ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
                }`}
              >
                {AUTHORITY_STAGE_LABELS[st]} ({count})
              </button>
            );
          })}
        </div>
      )}

      {/* Requirements List */}
      {items.length === 0 ? (
        <div className="rounded-xl bg-travertine border border-sand-border p-8 text-center flex flex-col items-center gap-3">
          <Building className="w-8 h-8 text-pine" />
          <p className="text-xs text-ink-dark font-semibold">
            لم تُولَّد قائمة الدوائر الحكومية والاشتراطات النظامية لهذا الملف بعد.
          </p>
          <p className="text-[11px] text-ink-mid max-w-md">
            بالضغط على توليد القائمة، يتم تجهيز اشتراطات البلدية، الدفاع المدني، الكهرباء والمياه، المختبرات
            والتأمين بحسب التخصص المختار ومعايير {country.name}.
          </p>
          {canManage && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSeedAuthorities()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>توليد قائمة الدوائر الحكومية الآن</span>
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredItems.map((item) => {
            const draft = draftEdits[item.id];
            const currentFee = draft?.fee ?? String(item.estimatedFee);
            const currentRef = draft?.refNo ?? item.referenceNo ?? '';
            const currentStatus = draft?.status ?? item.status;
            const isApproved = currentStatus === 'approved';
            return (
              <article
                key={item.id}
                className={`rounded-xl p-4 border flex flex-col gap-2.5 text-xs ${
                  isApproved
                    ? 'bg-pine-tint border-pine'
                    : item.mandatory && item.stage === 'before_start' && currentStatus === 'pending'
                      ? 'bg-terracotta-tint border-terracotta'
                      : 'bg-travertine border-sand-border'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-mid">
                      <span className="font-bold text-pine">{item.authorityName}</span>
                      <span>·</span>
                      <span>{AUTHORITY_STAGE_LABELS[item.stage]}</span>
                      <span>·</span>
                      <span className={item.mandatory ? 'text-terracotta font-semibold' : 'text-ink-soft'}>
                        {item.mandatory ? 'متطلب إلزامي' : 'حسب النشاط'}
                      </span>
                      {item.includedInBoq && (
                        <>
                          <span>·</span>
                          <span className="text-pine font-semibold">مدرج في BOQ</span>
                        </>
                      )}
                    </div>
                    <h5 className="font-semibold text-sm text-ink-dark mt-0.5">
                      {item.requirementTitle}
                    </h5>
                    {item.notes && <p className="text-[11px] text-ink-mid mt-0.5">{item.notes}</p>}
                  </div>

                  <span
                    className={`font-bold text-xs whitespace-nowrap ${
                      isApproved
                        ? 'text-pine'
                        : currentStatus === 'submitted'
                          ? 'text-ink-dark'
                          : currentStatus === 'not_applicable'
                            ? 'text-ink-soft'
                            : 'text-terracotta'
                    }`}
                  >
                    {AUTHORITY_STATUS_LABELS[currentStatus]}
                  </span>
                </div>

                {canManage ? (
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-sand-soft items-end">
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                      <span>حالة الإجراء</span>
                      <select
                        value={currentStatus}
                        disabled={busy}
                        onChange={(e) =>
                          void handleStatusChange(item, e.target.value as AuthorityRequirementStatus)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                      >
                        {(Object.keys(AUTHORITY_STATUS_LABELS) as AuthorityRequirementStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {AUTHORITY_STATUS_LABELS[st]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                      <span>الرسوم المقدرة ({country.currencySymbol})</span>
                      <input
                        type="number"
                        min={0}
                        value={currentFee}
                        onChange={(e) =>
                          setDraftEdits((prev) => ({
                            ...prev,
                            [item.id]: {
                              fee: e.target.value,
                              refNo: currentRef,
                              status: currentStatus,
                            },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                      <span>رقم الرخصة / المعاملة</span>
                      <input
                        type="text"
                        value={currentRef}
                        placeholder="مثال: BLD-2026-4410"
                        onChange={(e) =>
                          setDraftEdits((prev) => ({
                            ...prev,
                            [item.id]: {
                              fee: currentFee,
                              refNo: e.target.value,
                              status: currentStatus,
                            },
                          }))
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
                      />
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveRowDetails(item)}
                        className="w-full sm:w-auto px-3.5 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                      >
                        حفظ التحديث
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-sand-soft text-[11px] text-ink-mid tabular-nums">
                    <span>الرسوم المقدرة: {formatFullCurrency(item.estimatedFee, country)}</span>
                    {item.referenceNo && <span>رقم المعاملة: {item.referenceNo}</span>}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Add Custom Requirement */}
      {canManage && (
        <form
          onSubmit={(e) => void handleAddCustom(e)}
          className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3"
        >
          <span className="text-xs font-bold text-ink-dark">
            إضافة متطلب جهة حكومية / بلدية / أمانة إضافي
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>الجهة المختصة</span>
              <input
                type="text"
                required
                value={customAuthority}
                onChange={(e) => setCustomAuthority(e.target.value)}
                placeholder="مثال: هيئة الطرق / الصحة / إدارة المول"
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>المتطلب أو التصريح</span>
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="مثال: تصريح قطع إسفلت وتمديد كابل رئيسي"
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>المرحلة</span>
              <select
                value={customStage}
                onChange={(e) => setCustomStage(e.target.value as AuthorityRequirementStage)}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              >
                {STAGES.map((st) => (
                  <option key={st} value={st}>
                    {AUTHORITY_STAGE_LABELS[st]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
            <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>الرسوم المقدرة ({country.currencySymbol})</span>
              <input
                type="number"
                min={0}
                value={customFee}
                onChange={(e) => setCustomFee(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
            </label>
            <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
              <span>ملاحظات تنفيذية</span>
              <input
                type="text"
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="المستندات المطلوبة أو الاشتراط الفني..."
                className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
            </label>
            <div className="flex items-center justify-between gap-2">
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-ink-dark cursor-pointer">
                <input
                  type="checkbox"
                  checked={customMandatory}
                  onChange={(e) => setCustomMandatory(e.target.checked)}
                  className="accent-pine"
                />
                <span>إلزامي</span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>إضافة المتطلب</span>
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
