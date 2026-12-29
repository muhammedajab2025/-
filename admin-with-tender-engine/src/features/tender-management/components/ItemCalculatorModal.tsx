import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, X } from 'lucide-react';
import {
  BoqItem,
  ItemStatus,
  MISSING_DATA_REASON_OPTIONS,
  MissingDataReason,
  ScopeId,
  TenderProject,
} from '../types/domain';
import { ITEM_STATUS_META, getUnitLabel } from '../domain/catalog';
import {
  ItemDefinition,
  SharedInputKey,
  findItemsAffectedBySharedInput,
  readSharedInputFromProject,
} from '../domain/items/types';
import { ITEM_REGISTRY } from '../domain/items/registry';
import { splitFormulaParts } from '../domain/progress';
import {
  formatMissingDataNote,
  stripAutoNote,
} from '../domain/items/missingDataNotes';
import {
  GENERAL_SITE_BUILDING_ID,
  getBuildingDisplayLabel,
} from '../domain/buildings';
import { getEffectiveDecisionAnswer } from '../domain/visibilityRules';

interface ItemCalculatorModalProps {
  open: boolean;
  project: TenderProject;
  scopeId: ScopeId;
  sectionId: string;
  buildingId: string;
  calculator: ItemDefinition;
  existingItem: BoqItem | null;
  hasNext: boolean;
  onClose: () => void;
  onSave: (params: {
    item: BoqItem;
    sharedUpdates: Partial<Record<SharedInputKey, string>>;
    saveAndNext: boolean;
  }) => Promise<void>;
}

function makeCalcItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `item-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `item-${Math.random().toString(36).slice(2, 10)}`;
}

const CUSTOM_CALC_IDS = new Set<string>([]);

export function ItemCalculatorModal({
  open,
  project,
  scopeId,
  sectionId,
  buildingId,
  calculator,
  existingItem,
  hasNext,
  onClose,
  onSave,
}: ItemCalculatorModalProps) {
  const [sharedDrafts, setSharedDrafts] = useState<Record<string, string>>({});
  const [itemDrafts, setItemDrafts] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<ItemStatus>('not_started');
  const [missingReasons, setMissingReasons] = useState<MissingDataReason[]>([]);
  const [missingOtherText, setMissingOtherText] = useState('');
  const [userNote, setUserNote] = useState('');
  const [assumptionNote, setAssumptionNote] = useState('');
  const [showHowCalculated, setShowHowCalculated] = useState(false);
  const [promptDismissed, setPromptDismissed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isCustomCalc = CUSTOM_CALC_IDS.has(calculator.id);
  const isWideModal = false;

  const initialSharedValues = useMemo(() => {
    const out: Record<string, string> = {};
    for (const si of calculator.sharedInputs) {
      out[si.key] = readSharedInputFromProject(project, si.key);
    }
    return out;
  }, [project, calculator]);

  useEffect(() => {
    if (!open) return;
    setSharedDrafts(initialSharedValues);

    const baseDrafts: Record<string, string> = { ...(existingItem?.calculatorInputs ?? {}) };

    setItemDrafts(baseDrafts);
    setStatus(existingItem?.status ?? 'not_started');
    setMissingReasons(existingItem?.missingDataReasons ?? []);
    setMissingOtherText(existingItem?.missingDataOtherText ?? '');
    const stripped = stripAutoNote(existingItem?.notes ?? '', existingItem?.autoNoteText);
    setUserNote(stripped);
    setAssumptionNote(existingItem?.assumptionNote ?? '');
    setShowHowCalculated(false);
    setPromptDismissed(false);
    setSaving(false);
    setError(null);
  }, [open, existingItem, initialSharedValues, calculator.id]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const missingDepDocs = calculator.dependsOnDocumentIds.filter((docId) => {
    const doc = project.documents.find((d) => d.id === docId);
    return doc && doc.state === 'unavailable';
  });
  const unknownDepDecisions = calculator.dependsOnDecisionIds.filter(
    (qId) => getEffectiveDecisionAnswer(project, qId) === 'unknown'
  );
  const shouldPromptMissingData =
    !promptDismissed &&
    status !== 'unpriced' &&
    status !== 'measured' &&
    status !== 'assumed' &&
    status !== 'not_applicable' &&
    (missingDepDocs.length > 0 || unknownDepDecisions.length > 0);

  const effectiveDraftsForCompute = itemDrafts;

  const computeResult = calculator.compute(sharedDrafts, effectiveDraftsForCompute);

  const changedSharedKeys = calculator.sharedInputs
    .map((si) => si.key)
    .filter((key) => (sharedDrafts[key] ?? '').trim() !== (initialSharedValues[key] ?? '').trim());

  const affectedItemsCount = changedSharedKeys.reduce((acc, key) => {
    const affected = findItemsAffectedBySharedInput(project.items, key, ITEM_REGISTRY).filter(
      (i) => i.id !== existingItem?.id
    );
    return acc + affected.length;
  }, 0);

  const autoNotePreview =
    status === 'unpriced' ? formatMissingDataNote(missingReasons, missingOtherText) : '';

  const buildingLabel = getBuildingDisplayLabel(project, buildingId);

  const toggleReason = (reason: MissingDataReason) => {
    setMissingReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const handleSave = async (saveAndNext: boolean) => {
    setError(null);

    let effectiveStatus: ItemStatus = status;
    if (effectiveStatus === 'not_started' && computeResult.valid) {
      effectiveStatus = 'measured';
    }

    if (effectiveStatus === 'assumed' && !assumptionNote.trim()) {
      setError('أدخل نص الافتراض لحالة «محصور بافتراض».');
      return;
    }

    if (effectiveStatus === 'measured' || effectiveStatus === 'assumed') {
      if (!computeResult.valid) {
        setError('أكمل المدخلات المطلوبة لحساب الكمية.');
        return;
      }
    }

    const isUnpriced = effectiveStatus === 'unpriced';
    const isNotApplicable = effectiveStatus === 'not_applicable';

    const rawMissingNote = isUnpriced
      ? formatMissingDataNote(missingReasons, missingOtherText)
      : undefined;

    const generatedAutoNote = calculator.autoNotes
      ? calculator.autoNotes({
          status: effectiveStatus,
          assumptionNote: assumptionNote.trim(),
          missingDataNote: rawMissingNote,
          computeResult,
        }) || undefined
      : rawMissingNote;

    const cleanUserNote = stripAutoNote(userNote, existingItem?.autoNoteText).trim();
    const prevCleanUserNote = stripAutoNote(
      existingItem?.notes ?? '',
      existingItem?.autoNoteText
    ).trim();
    const userEditedNow = cleanUserNote !== prevCleanUserNote;
    const noteEditedByUser = Boolean(existingItem?.noteEditedByUser) || userEditedNow;

    const combinedNotes = generatedAutoNote
      ? cleanUserNote
        ? `${generatedAutoNote}\n${cleanUserNote}`
        : generatedAutoNote
      : cleanUserNote;

    const sharedUpdates: Partial<Record<SharedInputKey, string>> = {};
    for (const key of changedSharedKeys) {
      sharedUpdates[key] = (sharedDrafts[key] ?? '').trim();
    }

    const rateAnalysis: Record<string, unknown> | undefined = existingItem?.rateAnalysis;

    const item: BoqItem = {
      id: existingItem?.id ?? makeCalcItemId(),
      scopeId,
      sectionId,
      subsectionId: calculator.subsectionId,
      buildingId: buildingId || GENERAL_SITE_BUILDING_ID,
      code: existingItem?.code ?? calculator.code,
      location: existingItem?.location ?? buildingLabel,
      description: existingItem?.description ?? calculator.title,
      measurementType: calculator.measurementType,
      unit: calculator.unit,
      status: effectiveStatus,
      quantity: isUnpriced || isNotApplicable ? null : computeResult.quantity,
      formulaText: isUnpriced || isNotApplicable ? '' : computeResult.formulaText,
      unitRate: existingItem?.unitRate ?? null,
      rateBreakdown: existingItem?.rateBreakdown ?? null,
      notes: combinedNotes,
      assumptionNote: effectiveStatus === 'assumed' ? assumptionNote.trim() : '',
      manualOverride: existingItem?.manualOverride ?? false,
      isManual: false,
      catalogItemId: existingItem?.catalogItemId ?? calculator.id,
      groupKey:
        existingItem?.groupKey ??
        `${sectionId}:${calculator.subsectionId}`,
      calculatorId: calculator.id,
      calculatorInputs: { ...effectiveDraftsForCompute },
      rateAnalysis,
      missingDataReasons: isUnpriced ? missingReasons : undefined,
      missingDataOtherText: isUnpriced ? missingOtherText.trim() : undefined,
      autoNoteText: generatedAutoNote,
      noteEditedByUser,
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onSave({ item, sharedUpdates, saveAndNext });
      if (!saveAndNext) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ البند.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/45 p-2 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-calculator-title"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal ${
          isWideModal ? 'max-w-3xl' : 'max-w-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Unified header: Item name + unit + building */}
        <div className="flex items-start justify-between gap-3 border-b border-[#EBEBE8] px-5 py-4">
          <div className="min-w-0">
            <h2 id="item-calculator-title" className="text-base font-semibold text-[#1F2328]">
              {calculator.title}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#5C636B]">
              <span dir="ltr" className="font-mono text-[#2F5D62]">
                {calculator.code}
              </span>
              <span>·</span>
              <span>الوحدة: {getUnitLabel(calculator.unit)}</span>
              <span>·</span>
              <span>{buildingLabel}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {error && (
            <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-2.5 text-xs font-medium text-[#7A2424]">
              {error}
            </div>
          )}

          {shouldPromptMissingData && (
            <div className="rounded-xl border border-[#E9CFA3] bg-[#FCF6EA] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium text-[#7D4A0A]">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#A86512]" />
                <span>هل تعتبر البند ينقصه معطيات؟</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setStatus('unpriced');
                    setPromptDismissed(true);
                  }}
                  className="min-h-[38px] rounded-lg bg-[#B43E3E] px-4 text-xs font-medium text-[#FEFEFC] hover:bg-[#993333] cursor-pointer"
                >
                  نعم
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStatus('assumed');
                    setPromptDismissed(true);
                  }}
                  className="min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-xs font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
                >
                  أحسبه بافتراض
                </button>
              </div>
            </div>
          )}

          {/* Unified Status selector */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-[#5C636B]">الحالة</span>
            <div className="flex flex-wrap gap-1.5">
              {(['measured', 'assumed', 'unpriced', 'not_applicable'] as ItemStatus[]).map((st) => {
                const meta = ITEM_STATUS_META[st];
                const selected = status === st;
                return (
                  <button
                    key={st}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStatus(st)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition cursor-pointer"
                    style={
                      selected
                        ? {
                            borderColor: meta.color,
                            backgroundColor: meta.color,
                            color: '#FEFEFC',
                          }
                        : {
                            borderColor: '#D9D9D4',
                            backgroundColor: '#FEFEFC',
                            color: meta.color,
                          }
                    }
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: selected ? '#FEFEFC' : meta.color }}
                    />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          {status === 'unpriced' && (
            <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5]/70 p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {MISSING_DATA_REASON_OPTIONS.map((opt) => {
                  const selected = missingReasons.includes(opt.value);
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => toggleReason(opt.value)}
                      className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                        selected
                          ? 'border-[#B43E3E] bg-[#B43E3E] text-[#FEFEFC]'
                          : 'border-[#E6C7C7] bg-[#FEFEFC] text-[#7A2424] hover:bg-[#F8EAEA]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {missingReasons.includes('other') && (
                <input
                  type="text"
                  value={missingOtherText}
                  onChange={(e) => setMissingOtherText(e.target.value)}
                  aria-label="سبب آخر"
                  className="w-full min-h-[40px] rounded-lg border border-[#E6C7C7] bg-[#FEFEFC] px-3 text-sm focus:border-[#B43E3E] focus:outline-none"
                />
              )}
              <div className="rounded-lg bg-[#FEFEFC] border border-[#EBEBE8] px-3 py-2 text-xs text-[#7A2424]">
                {autoNotePreview}
              </div>
            </div>
          )}

          {/* Calculator body */}
          {status !== 'unpriced' && status !== 'not_applicable' && (
            <>
              {!isCustomCalc && (
                <>
                  {calculator.sharedInputs.length > 0 && (
                    <div className="rounded-xl border border-[#BBD5D6] bg-[#EAF2F2]/60 p-4 space-y-3">
                      {calculator.sharedInputs.map((si) => (
                        <div key={si.key}>
                          <label className="mb-1.5 block text-xs font-semibold text-[#1F4B4F]">
                            {si.label}
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            min={0}
                            step="any"
                            value={sharedDrafts[si.key] ?? ''}
                            onChange={(e) =>
                              setSharedDrafts((prev) => ({
                                ...prev,
                                [si.key]: e.target.value,
                              }))
                            }
                            className="w-full min-h-[42px] rounded-xl border border-[#9EC3C5] bg-[#FEFEFC] px-3 text-sm font-medium tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                          />
                        </div>
                      ))}
                      {changedSharedKeys.length > 0 && affectedItemsCount > 0 && (
                        <p className="flex items-center gap-1.5 text-xs font-medium text-[#7D4A0A]">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#A86512]" />
                          سيتم تحديث البنود المرتبطة ({affectedItemsCount})
                        </p>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {calculator.itemInputs.map((ii) => (
                      <div key={ii.key}>
                        <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                          {ii.label}
                        </label>
                        <input
                          type="number"
                          dir="ltr"
                          min={0}
                          step="any"
                          value={itemDrafts[ii.key] ?? ''}
                          onChange={(e) =>
                            setItemDrafts((prev) => ({
                              ...prev,
                              [ii.key]: e.target.value,
                            }))
                          }
                          className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>

                  <div className="rounded-xl border border-[#EBEBE8] bg-[#F7F7F4] p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#5C636B]">النتيجة</span>
                      <button
                        type="button"
                        onClick={() => setShowHowCalculated((v) => !v)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2F5D62] hover:underline cursor-pointer"
                      >
                        كيف حُسب؟
                        {showHowCalculated ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="text-2xl font-semibold tabular-nums text-[#1F2328]">
                      {computeResult.valid && computeResult.quantity !== null ? (
                        <>
                          {computeResult.quantity}{' '}
                          <span className="text-sm font-medium text-[#5C636B]">
                            {getUnitLabel(calculator.unit)}
                          </span>
                        </>
                      ) : (
                        <span className="text-sm font-normal text-[#788088]">—</span>
                      )}
                    </div>
                    {showHowCalculated && computeResult.explanation && (() => {
                      const parts = splitFormulaParts(computeResult.explanation);
                      return (
                        <div className="border-t border-[#EBEBE8] pt-2 text-xs text-[#5C636B]">
                          <span dir="ltr" className="inline-block font-mono tabular-nums">
                            {parts.expr}
                          </span>
                          {parts.unit && <span className="mr-1.5 font-medium">{parts.unit}</span>}
                        </div>
                      );
                    })()}
                  </div>
                </>
              )}

              {status === 'assumed' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#A86512]">
                    الافتراض
                  </label>
                  <textarea
                    rows={2}
                    value={assumptionNote}
                    onChange={(e) => setAssumptionNote(e.target.value)}
                    className="w-full rounded-xl border border-[#E9CFA3] bg-[#FCF6EA]/50 px-3 py-2 text-sm text-[#1F2328] focus:border-[#A86512] focus:outline-none"
                  />
                </div>
              )}
            </>
          )}

          {/* Unified Note */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
              الملاحظة
            </label>
            <textarea
              rows={2}
              value={userNote}
              onChange={(e) => setUserNote(e.target.value)}
              className="w-full rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 py-2 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
            />
          </div>
        </div>

        {/* Unified footer: Save & Save and Next */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 text-sm font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="min-h-[42px] rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-60 cursor-pointer"
          >
            حفظ
          </button>
          {hasNext && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="min-h-[42px] rounded-xl border border-[#2F5D62] bg-[#EAF2F2] px-4 text-sm font-medium text-[#2F5D62] hover:bg-[#D8E8E8] disabled:opacity-60 cursor-pointer"
            >
              حفظ والتالي
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
