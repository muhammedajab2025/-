import { useEffect, useMemo, useState, FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import {
  BoqItem,
  ItemStatus,
  MISSING_DATA_REASON_OPTIONS,
  MeasurementType,
  MissingDataReason,
  ProjectBuilding,
  ProjectType,
  ScopeId,
  UnitCode,
} from '../types/domain';
import {
  ITEM_STATUS_META,
  MEASUREMENT_TYPES,
  SCOPE_LABELS,
  getAllowedUnitsForMeasurement,
  getUnitLabel,
} from '../domain/catalog';
import {
  getSectionDefinitionForProject,
  getSectionDisplayTitle,
  getSectionsForProject,
} from '../domain/trees';
import { GENERAL_SITE_BUILDING_ID } from '../domain/buildings';
import {
  formatMissingDataNote,
  stripAutoNote,
} from '../domain/items/missingDataNotes';
import { detectDuplicateItemByCodeAndLocation } from '../domain/reference';
import { validateBoqItemInput } from '../domain/validation';
import { loadDraftJson, saveDraftJson } from '../domain/navigation';

export interface BoqItemDraftPrefill {
  code?: string;
  location?: string;
  description?: string;
  measurementType?: MeasurementType;
  unit?: UnitCode;
  status?: ItemStatus;
  notes?: string;
  subsectionId?: string;
  linkedQuestionId?: string;
  buildingId?: string;
  isManual?: boolean;
  catalogItemId?: string;
  groupKey?: string;
}

interface BoqItemFormModalProps {
  open: boolean;
  projectId: string;
  projectType: ProjectType;
  scopeId: ScopeId;
  sectionId: string;
  initialItem: BoqItem | null;
  initialDraft?: BoqItemDraftPrefill | null;
  allProjectItems: ReadonlyArray<BoqItem>;
  activeScopeIds: ReadonlySet<ScopeId>;
  buildings?: ReadonlyArray<ProjectBuilding>;
  allowSectionChoice?: boolean;
  onClose: () => void;
  onSave: (item: BoqItem) => Promise<void>;
}

const STATUS_OPTIONS: ItemStatus[] = [
  'measured',
  'assumed',
  'unpriced',
  'not_started',
  'not_applicable',
];

function makeItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `item-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `item-${Math.random().toString(36).slice(2, 10)}`;
}

export function BoqItemFormModal({
  open,
  projectId,
  projectType,
  scopeId,
  sectionId,
  initialItem,
  initialDraft,
  allProjectItems,
  activeScopeIds,
  buildings = [],
  allowSectionChoice = false,
  onClose,
  onSave,
}: BoqItemFormModalProps) {
  const [selectedScopeId, setSelectedScopeId] = useState<ScopeId>(scopeId);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(sectionId);
  const [selectedSubsectionId, setSelectedSubsectionId] = useState<string>('');
  const [buildingId, setBuildingId] = useState<string>(GENERAL_SITE_BUILDING_ID);
  const [code, setCode] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [measurementType, setMeasurementType] = useState<MeasurementType>('area');
  const [unit, setUnit] = useState<UnitCode>('m2');
  const [status, setStatus] = useState<ItemStatus>('measured');
  const [missingReasons, setMissingReasons] = useState<MissingDataReason[]>([]);
  const [missingOtherText, setMissingOtherText] = useState('');
  const [quantityStr, setQuantityStr] = useState('');
  const [formulaText, setFormulaText] = useState('');
  const [unitRateStr, setUnitRateStr] = useState('');
  const [notes, setNotes] = useState('');
  const [assumptionNote, setAssumptionNote] = useState('');
  const [manualOverride, setManualOverride] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const effectiveScopeId = initialItem?.scopeId ?? (allowSectionChoice ? selectedScopeId : scopeId);
  const effectiveSectionId = initialItem?.sectionId ?? (allowSectionChoice ? selectedSectionId : sectionId);
  const effectiveSectionDef = getSectionDefinitionForProject(
    effectiveScopeId,
    projectType,
    effectiveSectionId
  );
  const availableSubsections = effectiveSectionDef?.subsections ?? [];
  const sectionHasSubsections = availableSubsections.length > 0;
  const effectiveSubsectionId =
    initialItem?.subsectionId ??
    (allowSectionChoice
      ? sectionHasSubsections
        ? selectedSubsectionId || availableSubsections[0]?.id
        : undefined
      : initialDraft?.subsectionId ??
        (sectionHasSubsections ? availableSubsections[0]?.id : undefined));
  const sectionDef = {
    title: getSectionDisplayTitle(effectiveScopeId, projectType, effectiveSectionId),
  };
  const draftStorageKey = `boq_item_draft:${projectId}:${effectiveScopeId}:${effectiveSectionId}:${
    initialItem?.id ?? initialDraft?.code ?? 'new'
  }`;

  useEffect(() => {
    if (!open) return;
    setErrors([]);
    setSaving(false);
    const nextScope = initialItem?.scopeId ?? scopeId;
    const nextSec = initialItem?.sectionId ?? sectionId;
    const nextSecDef = getSectionDefinitionForProject(nextScope, projectType, nextSec);
    setSelectedScopeId(nextScope);
    setSelectedSectionId(nextSec);
    setSelectedSubsectionId(
      initialItem?.subsectionId ??
        initialDraft?.subsectionId ??
        nextSecDef?.subsections[0]?.id ??
        ''
    );

    const storedDraft =
      !initialItem && !allowSectionChoice
        ? loadDraftJson<{
            code: string;
            location: string;
            description: string;
            measurementType: MeasurementType;
            unit: UnitCode;
            status: ItemStatus;
            quantityStr: string;
            formulaText: string;
            unitRateStr: string;
            notes: string;
            assumptionNote: string;
            manualOverride: boolean;
            buildingId?: string;
            missingReasons?: MissingDataReason[];
            missingOtherText?: string;
          }>(draftStorageKey)
        : null;

    if (storedDraft) {
      setCode(storedDraft.code);
      setLocation(storedDraft.location);
      setDescription(storedDraft.description);
      setMeasurementType(storedDraft.measurementType);
      setUnit(storedDraft.unit);
      setStatus(storedDraft.status);
      setQuantityStr(storedDraft.quantityStr);
      setFormulaText(storedDraft.formulaText);
      setUnitRateStr(storedDraft.unitRateStr);
      setNotes(storedDraft.notes);
      setAssumptionNote(storedDraft.assumptionNote);
      setManualOverride(storedDraft.manualOverride);
      setBuildingId(storedDraft.buildingId ?? GENERAL_SITE_BUILDING_ID);
      setMissingReasons(storedDraft.missingReasons ?? []);
      setMissingOtherText(storedDraft.missingOtherText ?? '');
      return;
    }

    if (initialItem) {
      setCode(initialItem.code);
      setLocation(initialItem.location ?? '');
      setDescription(initialItem.description);
      setMeasurementType(initialItem.measurementType);
      setUnit(initialItem.unit);
      setStatus(initialItem.status);
      setQuantityStr(initialItem.quantity !== null ? String(initialItem.quantity) : '');
      setFormulaText(initialItem.formulaText);
      setUnitRateStr(initialItem.unitRate !== null ? String(initialItem.unitRate) : '');
      setNotes(stripAutoNote(initialItem.notes, initialItem.autoNoteText));
      setAssumptionNote(initialItem.assumptionNote);
      setManualOverride(initialItem.manualOverride);
      setBuildingId(initialItem.buildingId || GENERAL_SITE_BUILDING_ID);
      setMissingReasons(initialItem.missingDataReasons ?? []);
      setMissingOtherText(initialItem.missingDataOtherText ?? '');
    } else if (initialDraft) {
      const mType = initialDraft.measurementType ?? 'volume';
      const allowed = getAllowedUnitsForMeasurement(mType);
      setCode(initialDraft.code ?? '');
      setLocation(initialDraft.location ?? '');
      setDescription(initialDraft.description ?? '');
      setMeasurementType(mType);
      setUnit(
        initialDraft.unit && allowed.includes(initialDraft.unit)
          ? initialDraft.unit
          : allowed[0]
      );
      setStatus(initialDraft.status ?? 'measured');
      setQuantityStr('');
      setFormulaText('');
      setUnitRateStr('');
      setNotes(initialDraft.notes ?? '');
      setAssumptionNote('');
      setManualOverride(false);
      setBuildingId(initialDraft.buildingId ?? GENERAL_SITE_BUILDING_ID);
      setMissingReasons([]);
      setMissingOtherText('');
    } else {
      setCode('');
      setLocation('');
      setDescription('');
      setMeasurementType('area');
      setUnit('m2');
      setStatus('measured');
      setQuantityStr('');
      setFormulaText('');
      setUnitRateStr('');
      setNotes('');
      setAssumptionNote('');
      setManualOverride(false);
      setBuildingId(GENERAL_SITE_BUILDING_ID);
      setMissingReasons([]);
      setMissingOtherText('');
    }
  }, [open, initialItem, initialDraft, scopeId, sectionId, allowSectionChoice, draftStorageKey]);

  useEffect(() => {
    if (!open || initialItem || allowSectionChoice) return;
    const hasMeaningfulInput =
      code.trim() || location.trim() || description.trim() || quantityStr.trim() || unitRateStr.trim() || notes.trim();
    if (!hasMeaningfulInput) return;
    saveDraftJson(draftStorageKey, {
      code,
      location,
      description,
      measurementType,
      unit,
      status,
      quantityStr,
      formulaText,
      unitRateStr,
      notes,
      assumptionNote,
      manualOverride,
      buildingId,
      missingReasons,
      missingOtherText,
    });
  }, [
    open,
    initialItem,
    allowSectionChoice,
    draftStorageKey,
    code,
    location,
    description,
    measurementType,
    unit,
    status,
    quantityStr,
    formulaText,
    unitRateStr,
    notes,
    assumptionNote,
    manualOverride,
    buildingId,
    missingReasons,
    missingOtherText,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const duplicateWarning = useMemo(() => {
    if (!open) return null;
    return detectDuplicateItemByCodeAndLocation(
      allProjectItems,
      {
        id: initialItem?.id,
        scopeId: effectiveScopeId,
        code,
        location,
      },
      activeScopeIds
    );
  }, [open, allProjectItems, initialItem?.id, effectiveScopeId, code, location, activeScopeIds]);

  if (!open) return null;

  const allowedUnits = getAllowedUnitsForMeasurement(measurementType);
  const isUnpriced = status === 'unpriced';
  const isNotApplicable = status === 'not_applicable';
  const scopeListArr = Array.from(activeScopeIds);
  const sectionChoices = getSectionsForProject(effectiveScopeId, projectType);
  const autoNotePreview = isUnpriced
    ? formatMissingDataNote(missingReasons, missingOtherText)
    : '';

  const handleMeasurementTypeChange = (nextType: MeasurementType) => {
    setMeasurementType(nextType);
    const nextUnits = getAllowedUnitsForMeasurement(nextType);
    if (!nextUnits.includes(unit)) {
      setUnit(nextUnits[0]);
    }
  };

  const toggleReason = (reason: MissingDataReason) => {
    setMissingReasons((prev) =>
      prev.includes(reason) ? prev.filter((r) => r !== reason) : [...prev, reason]
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsedQty =
      isUnpriced || isNotApplicable || quantityStr.trim() === '' ? null : Number(quantityStr);
    const parsedRate =
      isUnpriced || isNotApplicable || unitRateStr.trim() === '' ? null : Number(unitRateStr);

    const check = validateBoqItemInput({
      scopeId: effectiveScopeId,
      sectionId: effectiveSectionId,
      description,
      measurementType,
      unit,
      status,
      quantity: parsedQty,
      unitRate: parsedRate,
      assumptionNote,
    });

    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    const cleanUserNote = stripAutoNote(notes, initialItem?.autoNoteText).trim();
    const autoNote = isUnpriced
      ? formatMissingDataNote(missingReasons, missingOtherText)
      : undefined;
    const finalNotes = isUnpriced
      ? cleanUserNote
        ? `${autoNote}\n${cleanUserNote}`
        : autoNote!
      : cleanUserNote;

    const noteEditedByUser =
      initialItem?.noteEditedByUser ||
      cleanUserNote !== stripAutoNote(initialItem?.notes ?? '', initialItem?.autoNoteText).trim();

    setSaving(true);
    setErrors([]);
    try {
      await onSave({
        id: initialItem?.id ?? makeItemId(),
        scopeId: effectiveScopeId,
        sectionId: effectiveSectionId,
        buildingId: buildingId || GENERAL_SITE_BUILDING_ID,
        code: code.trim(),
        location: location.trim(),
        description: description.trim(),
        measurementType,
        unit,
        status,
        quantity: isUnpriced || isNotApplicable ? null : parsedQty,
        formulaText: isUnpriced || isNotApplicable ? '' : formulaText.trim(),
        unitRate: isUnpriced || isNotApplicable ? null : parsedRate,
        rateBreakdown: initialItem?.rateBreakdown ?? null,
        notes: finalNotes,
        assumptionNote: status === 'assumed' ? assumptionNote.trim() : '',
        manualOverride,
        isManual: initialItem ? initialItem.isManual : Boolean(initialDraft?.isManual ?? true),
        catalogItemId: initialItem?.catalogItemId ?? initialDraft?.catalogItemId,
        groupKey: initialItem?.groupKey ?? initialDraft?.groupKey,
        calculatorId: initialItem?.calculatorId,
        calculatorInputs: initialItem?.calculatorInputs,
        missingDataReasons: isUnpriced ? missingReasons : undefined,
        missingDataOtherText: isUnpriced ? missingOtherText.trim() : undefined,
        autoNoteText: autoNote,
        noteEditedByUser,
        linkedQuestionId: initialItem?.linkedQuestionId ?? initialDraft?.linkedQuestionId,
        subsectionId: effectiveSubsectionId,
        updatedAt: new Date().toISOString(),
      });
      if (!initialItem && !allowSectionChoice) {
        saveDraftJson(draftStorageKey, null);
      }
      onClose();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'تعذّر حفظ البند.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#1F2328]/45 p-2 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boq-item-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#EBEBE8] px-5 py-4">
          <div>
            <h2 id="boq-item-modal-title" className="text-base font-semibold text-[#1F2328]">
              {initialItem ? 'تعديل بند' : 'إضافة بند يدوي'}
            </h2>
            <p className="mt-0.5 text-xs text-[#5C636B]">
              {SCOPE_LABELS[effectiveScopeId]} · {sectionDef?.title ?? effectiveSectionId}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {errors.length > 0 && (
            <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-sm text-[#7A2424]">
              <ul className="list-inside list-disc space-y-1">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {duplicateWarning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E9CFA3] bg-[#FCF6EA] px-4 py-3 text-xs text-[#7D4A0A]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#A86512]" />
              <div>
                <p className="font-semibold">تنبيه تكرار</p>
                <p className="mt-0.5 leading-relaxed">{duplicateWarning.reason}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {allowSectionChoice && !initialItem && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                    النطاق
                  </label>
                  <select
                    value={selectedScopeId}
                    onChange={(e) => {
                      const nextScope = e.target.value as ScopeId;
                      const nextSections = getSectionsForProject(nextScope, projectType);
                      const nextSection = nextSections[0]?.id ?? '';
                      setSelectedScopeId(nextScope);
                      setSelectedSectionId(nextSection);
                      setSelectedSubsectionId(nextSections[0]?.subsections[0]?.id ?? '');
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                  >
                    {scopeListArr.map((s) => (
                      <option key={s} value={s}>
                        {SCOPE_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                    القسم
                  </label>
                  <select
                    value={selectedSectionId}
                    onChange={(e) => {
                      const nextSec = e.target.value;
                      setSelectedSectionId(nextSec);
                      const nextSecDef = getSectionDefinitionForProject(
                        selectedScopeId,
                        projectType,
                        nextSec
                      );
                      setSelectedSubsectionId(nextSecDef?.subsections[0]?.id ?? '');
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                  >
                    {sectionChoices.map((sec) => (
                      <option key={sec.id} value={sec.id}>
                        {sec.title}
                      </option>
                    ))}
                  </select>
                </div>
                {sectionHasSubsections && (
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                      القسم الفرعي
                    </label>
                    <select
                      value={selectedSubsectionId}
                      onChange={(e) => setSelectedSubsectionId(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                    >
                      {availableSubsections.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.group ? `${sub.group} — ${sub.title}` : sub.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            {buildings.length > 1 && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                  المبنى
                </label>
                <select
                  value={buildingId}
                  onChange={(e) => setBuildingId(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                >
                  <option value={GENERAL_SITE_BUILDING_ID}>الموقع العام</option>
                  {buildings.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                رمز البند
              </label>
              <input
                type="text"
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] px-3 font-mono text-sm focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                المكان
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                وصف البند <span className="text-[#B43E3E]">*</span>
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D4] px-3 py-2 text-sm focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                نوع القياس
              </label>
              <select
                value={measurementType}
                onChange={(e) =>
                  handleMeasurementTypeChange(e.target.value as MeasurementType)
                }
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
              >
                {MEASUREMENT_TYPES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                الوحدة
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as UnitCode)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
              >
                {allowedUnits.map((u) => (
                  <option key={u} value={u}>
                    {getUnitLabel(u)}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 space-y-2">
              <label className="block text-xs font-medium text-[#5C636B]">حالة البند</label>
              <div className="flex flex-wrap gap-2">
                {STATUS_OPTIONS.map((st) => {
                  const meta = ITEM_STATUS_META[st];
                  const selected = status === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatus(st)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition cursor-pointer"
                      style={
                        selected
                          ? { borderColor: meta.color, backgroundColor: meta.color, color: '#FEFEFC' }
                          : { borderColor: '#D9D9D4', backgroundColor: '#FEFEFC', color: meta.color }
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

              {isUnpriced && (
                <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5]/70 p-3 space-y-2.5">
                  <div className="flex flex-wrap gap-1.5">
                    {MISSING_DATA_REASON_OPTIONS.map((opt) => {
                      const selected = missingReasons.includes(opt.value);
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => toggleReason(opt.value)}
                          className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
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
                      className="w-full min-h-[38px] rounded-lg border border-[#E6C7C7] bg-[#FEFEFC] px-3 text-xs focus:border-[#B43E3E] focus:outline-none"
                    />
                  )}
                  <p className="rounded-lg bg-[#FEFEFC] border border-[#EBEBE8] px-3 py-1.5 text-xs text-[#7A2424]">
                    {autoNotePreview}
                  </p>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">الكمية</label>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                disabled={isUnpriced || isNotApplicable}
                value={isUnpriced || isNotApplicable ? '' : quantityStr}
                onChange={(e) => setQuantityStr(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] px-3 text-sm tabular-nums disabled:bg-[#F3F3F1] disabled:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                سعر الوحدة (د.إ)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                dir="ltr"
                disabled={isUnpriced || isNotApplicable}
                value={isUnpriced || isNotApplicable ? '' : unitRateStr}
                onChange={(e) => setUnitRateStr(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] px-3 text-sm tabular-nums disabled:bg-[#F3F3F1] disabled:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                المعادلة / مرجع الحساب
              </label>
              <input
                type="text"
                dir="ltr"
                value={formulaText}
                onChange={(e) => setFormulaText(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] px-3 font-mono text-sm focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            {status === 'assumed' && (
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-[#A86512]">
                  الافتراض <span className="text-[#B43E3E]">*</span>
                </label>
                <textarea
                  rows={2}
                  value={assumptionNote}
                  onChange={(e) => setAssumptionNote(e.target.value)}
                  className="w-full rounded-xl border border-[#E9CFA3] bg-[#FCF6EA]/50 px-3 py-2 text-sm focus:border-[#A86512] focus:outline-none"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[#5C636B]">
                ملاحظة
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full rounded-xl border border-[#D9D9D4] px-3 py-2 text-sm focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs text-[#5C636B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={manualOverride}
                  onChange={(e) => setManualOverride(e.target.checked)}
                  className="h-4 w-4 accent-[#2F5D62]"
                />
                <span>تعديل يدوي للكمية</span>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-[#EBEBE8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 text-sm font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'جارٍ الحفظ...' : initialItem ? 'حفظ' : 'إضافة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
