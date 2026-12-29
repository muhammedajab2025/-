import { useState, useEffect } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  X,
  AlertTriangle,
} from 'lucide-react';
import {
  AnswerState,
  BuildingRoofDecisions,
  CompanyProfile,
  ConditionPhoto,
  ContractType,
  DEFAULT_VAT_RATE,
  ExtensionKind,
  LocationFields,
  ProjectBuilding,
  ProjectType,
  ReceivedDocument,
  ScopeConfig,
  ScopeDescriptions,
  ScopeId,
  TenderProject,
  UnitDecisionKey,
  UnitDecisions,
} from '../types/domain';
import {
  ANSWER_STATE_OPTIONS,
  PROJECT_TYPES,
  SCOPE_LIST,
  SCOPE_LABELS,
  UAE_EMIRATES,
  buildDefaultDocuments,
  buildDefaultScopeDescriptions,
  buildDefaultScopes,
} from '../domain/catalog';
import {
  COMPLETION_STOP_STAGE_OPTIONS,
  getApplicableFieldsForScope,
  getApplicableQuestions,
  getEffectiveDecisionAnswer,
  parseCoveredSystemsSelection,
  serializeCoveredSystemsSelection,
} from '../domain/visibilityRules';
import {
  ROOF_DECISION_OPTIONS,
  ROOF_TYPE_OPTIONS,
  STRUCTURE_TYPE_OPTIONS,
  UNIT_DECISION_OPTIONS,
  copyBuildingStructure,
  createDefaultBuilding,
  createDefaultUnitDecisions,
  deriveAggregateBasementDecision,
  expandProjectUnits,
  getBuildingsToDropOnCountChange,
  hydrateBuildingsFromProject,
  isSeparateUnitsEligible,
  resizeBuildingsList,
  shouldShowRoofDecisionsForBuilding,
} from '../domain/buildings';
import { formatReferenceNumber, getSubmissionAlert } from '../domain/reference';
import { validateProjectInput } from '../domain/validation';
import { NumberStepper } from './NumberStepper';
import { FloorsStepPanel } from './FloorsStepPanel';
import { ConfirmDialog } from './ConfirmDialog';

export type WizardStepId = 'A' | 'B' | 'C' | 'D' | 'F' | 'E' | 'G';

const WIZARD_STEPS: ReadonlyArray<{ id: WizardStepId; num: string; title: string }> = [
  { id: 'A', num: '1', title: 'بيانات المناقصة' },
  { id: 'B', num: '2', title: 'الموقع' },
  { id: 'C', num: '3', title: 'نطاق العمل' },
  { id: 'D', num: '4', title: 'وصف المشروع' },
  { id: 'F', num: '5', title: 'الأدوار' },
  { id: 'E', num: '6', title: 'القرارات' },
  { id: 'G', num: '7', title: 'المستندات' },
];

export interface TenderWizardSavePayload {
  name: string;
  client: string;
  consultant: string;
  submissionDate: string;
  inquiryDeadline: string;
  siteVisitDate: string;
  offerValidityDays: string;
  duration: string;
  contractType: ContractType;
  measurementMethod: string;
  locationFields: LocationFields;
  activeScopes: ScopeId[];
  projectType: ProjectType;
  generalAreaSqm: string;
  scopeDescriptions: ScopeDescriptions;
  buildings: ProjectBuilding[];
  separateUnits: AnswerState;
  unitDecisions: Record<string, UnitDecisions>;
  questionAnswers: Record<string, AnswerState>;
  questionDetails: Record<string, Record<string, string>>;
  documents: ReceivedDocument[];
  vatEnabled: boolean;
  vatRate: number;
  pendingPhotosToAdd: ConditionPhoto[];
  photoIdsToDelete: string[];
}

interface TenderWizardModalProps {
  open: boolean;
  initialProject: TenderProject | null;
  initialPhotos: ConditionPhoto[];
  initialStep?: WizardStepId;
  companyProfile: CompanyProfile | null;
  nextYearSeqPreview: number;
  onClose: () => void;
  onSave: (payload: TenderWizardSavePayload) => Promise<void>;
}

const PER_UNIT_QUESTION_IDS = new Set<UnitDecisionKey>([
  'elevator',
  'pool',
  'ground_tank',
]);

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function TenderWizardModal({
  open,
  initialProject,
  initialStep = 'A',
  companyProfile,
  nextYearSeqPreview,
  onClose,
  onSave,
}: TenderWizardModalProps) {
  const isEditing = Boolean(initialProject);
  const [step, setStep] = useState<WizardStepId>(initialStep);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Confirm dialog inside wizard (reducing buildings/floors with data, copying over data)
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);

  // Step 1: Tender Data
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [consultant, setConsultant] = useState('');
  const [submissionDate, setSubmissionDate] = useState('');
  const [inquiryDeadline, setInquiryDeadline] = useState('');
  const [siteVisitDate, setSiteVisitDate] = useState('');
  const [offerValidityDays, setOfferValidityDays] = useState('');
  const [duration, setDuration] = useState('');
  const [contractType, setContractType] = useState<ContractType>('');
  const [measurementMethod, setMeasurementMethod] = useState('');
  const [vatEnabled, setVatEnabled] = useState(false);
  const [vatRate, setVatRate] = useState(DEFAULT_VAT_RATE);

  // Step 2: Location
  const [locationFields, setLocationFields] = useState<LocationFields>({
    emirate: '',
    area: '',
    basinOrSector: '',
    plotNumber: '',
  });

  // Step 3: Active scopes
  const [activeScopes, setActiveScopes] = useState<ScopeId[]>([]);

  // Step 4 & 5: Project type, scope fields, buildings & floors
  const [projectType, setProjectType] = useState<ProjectType>('villas');
  const [generalAreaSqm, setGeneralAreaSqm] = useState('');
  const [scopeDescriptions, setScopeDescriptions] = useState<ScopeDescriptions>(
    buildDefaultScopeDescriptions()
  );
  const [buildings, setBuildings] = useState<ProjectBuilding[]>([
    createDefaultBuilding(0),
  ]);

  // Step 6: Decisions (strictly نعم / لا / غير معروف; zero pre-selection)
  const [separateUnits, setSeparateUnits] = useState<AnswerState>('unanswered');
  const [unitDecisions, setUnitDecisions] = useState<Record<string, UnitDecisions>>({});
  const [questionAnswers, setQuestionAnswers] = useState<Record<string, AnswerState>>({});
  const [questionDetails, setQuestionDetails] = useState<Record<string, Record<string, string>>>({});

  // Step 7: Documents
  const [documents, setDocuments] = useState<ReceivedDocument[]>(buildDefaultDocuments());
  const [newDocLabel, setNewDocLabel] = useState('');

  useEffect(() => {
    if (!open) return;
    setStep(initialStep);
    setErrors([]);
    setSaving(false);
    setPendingConfirm(null);
    setNewDocLabel('');

    if (initialProject) {
      setName(initialProject.name);
      setClient(initialProject.client);
      setConsultant(initialProject.consultant);
      setSubmissionDate(initialProject.submissionDate);
      setInquiryDeadline(initialProject.inquiryDeadline ?? '');
      setSiteVisitDate(initialProject.siteVisitDate ?? '');
      setOfferValidityDays(initialProject.offerValidityDays);
      setDuration(initialProject.duration);
      setContractType(initialProject.contractType);
      setMeasurementMethod(initialProject.measurementMethod);
      setVatEnabled(initialProject.vatEnabled);
      setVatRate(initialProject.vatRate ?? DEFAULT_VAT_RATE);
      setLocationFields({ ...initialProject.locationFields });
      const active = (Object.keys(initialProject.scopes) as ScopeId[]).filter(
        (s) => initialProject.scopes[s]?.active
      );
      setActiveScopes(active);
      setProjectType(initialProject.projectType);
      setGeneralAreaSqm(initialProject.generalAreaSqm ?? '');
      setScopeDescriptions({
        new_build: { ...initialProject.scopeDescriptions.new_build },
        extension: { ...initialProject.scopeDescriptions.extension },
        completion: { ...initialProject.scopeDescriptions.completion },
        maintenance: { ...initialProject.scopeDescriptions.maintenance },
        fitout: { ...initialProject.scopeDescriptions.fitout },
      });
      setBuildings(hydrateBuildingsFromProject(initialProject));
      setSeparateUnits(initialProject.separateUnits ?? 'unanswered');
      setUnitDecisions(
        initialProject.unitDecisions
          ? Object.fromEntries(
              Object.entries(initialProject.unitDecisions).map(([k, v]) => [k, { ...v }])
            )
          : {}
      );

      const hydratedAnswers: Record<string, AnswerState> = { ...initialProject.questionAnswers };
      const legacyOccupied = getEffectiveDecisionAnswer(initialProject, 'isOccupied');
      if (!hydratedAnswers.isOccupied && legacyOccupied !== 'unanswered') {
        hydratedAnswers.isOccupied = legacyOccupied;
      }
      setQuestionAnswers(hydratedAnswers);

      setQuestionDetails(
        Object.fromEntries(
          Object.entries(initialProject.questionDetails ?? {}).map(([k, v]) => [k, { ...v }])
        )
      );
      setDocuments(initialProject.documents.map((d) => ({ ...d })));
    } else {
      setName('');
      setClient('');
      setConsultant('');
      setSubmissionDate('');
      setInquiryDeadline('');
      setSiteVisitDate('');
      setOfferValidityDays('');
      setDuration('');
      setContractType('');
      setMeasurementMethod('');
      setVatEnabled(false);
      setVatRate(DEFAULT_VAT_RATE);
      setLocationFields({ emirate: '', area: '', basinOrSector: '', plotNumber: '' });
      setActiveScopes([]);
      setProjectType('villas');
      setGeneralAreaSqm('');
      setScopeDescriptions(buildDefaultScopeDescriptions());
      setBuildings([createDefaultBuilding(0)]);
      setSeparateUnits('unanswered');
      setUnitDecisions({});
      setQuestionAnswers({});
      setQuestionDetails({});
      setDocuments(buildDefaultDocuments());
    }
  }, [open, initialProject, initialStep]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !pendingConfirm) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, pendingConfirm]);

  if (!open) return null;

  const refPreview = initialProject
    ? initialProject.reference
    : formatReferenceNumber(
        companyProfile?.companyCode || 'PRJ',
        new Date().getFullYear(),
        nextYearSeqPreview
      );

  const subAlert = getSubmissionAlert(submissionDate);
  const currentStepIdx = WIZARD_STEPS.findIndex((s) => s.id === step);
  const allRelevantQuestions = getApplicableQuestions(activeScopes, projectType);
  const separateEligible = isSeparateUnitsEligible(buildings);
  const unitRefs = expandProjectUnits(buildings);
  const usePerUnitDecisions = separateEligible && separateUnits === 'yes';

  // Project-level questions (exclude elevator/pool/ground_tank when split per-unit)
  const projectLevelQuestions = allRelevantQuestions.filter((q) => {
    if (usePerUnitDecisions && PER_UNIT_QUESTION_IDS.has(q.id as UnitDecisionKey)) {
      return false;
    }
    return true;
  });

  // Applicable per-unit decision keys (pool excluded for industrial; all excluded for fitout-only)
  const applicablePerUnitKeys = UNIT_DECISION_OPTIONS.filter((opt) =>
    allRelevantQuestions.some((q) => q.id === opt.key)
  );

  // Per-building roof decisions (excluded on fitout-only and roofType === 'metal_panels')
  const roofDecisionBuildings = buildings.filter((b) =>
    shouldShowRoofDecisionsForBuilding(b, activeScopes)
  );

  const unavailableDocsCount = documents.filter((d) => d.state === 'unavailable').length;

  const toggleScope = (scopeId: ScopeId) => {
    setActiveScopes((prev) =>
      prev.includes(scopeId) ? prev.filter((id) => id !== scopeId) : [...prev, scopeId]
    );
  };

  const setAnswer = (questionId: string, answer: AnswerState) => {
    setQuestionAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const setUnitAnswer = (unitId: string, key: UnitDecisionKey, answer: AnswerState) => {
    setUnitDecisions((prev) => ({
      ...prev,
      [unitId]: {
        ...(prev[unitId] ?? createDefaultUnitDecisions()),
        [key]: answer,
      },
    }));
  };

  const applyDecisionToAllUnits = (key: UnitDecisionKey, answer: AnswerState) => {
    setUnitDecisions((prev) => {
      const next = { ...prev };
      for (const u of unitRefs) {
        next[u.unitId] = {
          ...(next[u.unitId] ?? createDefaultUnitDecisions()),
          [key]: answer,
        };
      }
      return next;
    });
  };

  const handleBuildingsCountChange = (nextCount: number) => {
    const safeNext = Math.max(1, nextCount);
    const check = getBuildingsToDropOnCountChange(buildings, safeNext);
    const commit = () => {
      setBuildings((prev) => resizeBuildingsList(prev, safeNext));
    };
    if (check.hasData && safeNext < buildings.length) {
      setPendingConfirm({
        title: 'تقليل عدد المباني',
        message: `سيتم إخفاء ${check.dropped.length} مبنى يحتوي على بيانات محفوظة. هل تريد المتابعة؟`,
        confirmLabel: 'متابعة',
        onConfirm: () => {
          setPendingConfirm(null);
          commit();
        },
      });
    } else {
      commit();
    }
  };

  const handleUpdateBuilding = (
    buildingId: string,
    updater: (prev: ProjectBuilding) => ProjectBuilding
  ) => {
    setBuildings((prev) => prev.map((b) => (b.id === buildingId ? updater(b) : b)));
  };

  const updateRoofDecision = (
    buildingId: string,
    key: keyof BuildingRoofDecisions,
    value: AnswerState
  ) => {
    handleUpdateBuilding(buildingId, (prev) => ({
      ...prev,
      roof: {
        ...prev.roof,
        [key]: value,
      },
    }));
  };

  const handleCopyBuilding = (sourceId: string, targetId: string) => {
    setBuildings((prev) => {
      const source = prev.find((b) => b.id === sourceId);
      if (!source) return prev;
      return prev.map((b) => (b.id === targetId ? copyBuildingStructure(source, b) : b));
    });
  };

  const toggleMaintenanceSystem = (sysValue: string) => {
    const current = parseCoveredSystemsSelection(scopeDescriptions.maintenance.coveredSystems);
    const next = current.includes(sysValue)
      ? current.filter((v) => v !== sysValue)
      : [...current, sysValue];
    setScopeDescriptions((p) => ({
      ...p,
      maintenance: {
        ...p.maintenance,
        coveredSystems: serializeCoveredSystemsSelection(next),
      },
    }));
  };

  const handleAddCustomDoc = () => {
    const label = newDocLabel.trim();
    if (!label) return;
    setDocuments((prev) => [
      ...prev,
      { id: makeId('doc'), label, state: 'available', isCustom: true },
    ]);
    setNewDocLabel('');
  };

  const handleToggleDoc = (docId: string, state: 'available' | 'unavailable') => {
    setDocuments((prev) => prev.map((d) => (d.id === docId ? { ...d, state } : d)));
  };

  const handleRemoveCustomDoc = (docId: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== docId));
  };

  const handleSave = async () => {
    const check = validateProjectInput({
      name,
      projectType,
      activeScopes,
      vatEnabled,
      vatRate,
    });
    if (!check.valid) {
      setErrors(check.errors);
      if (!name.trim()) setStep('A');
      else if (activeScopes.length === 0) setStep('C');
      return;
    }

    setSaving(true);
    setErrors([]);
    try {
      const aggBasement = deriveAggregateBasementDecision(buildings) ?? 'unanswered';
      const finalDescriptions: ScopeDescriptions = {
        new_build: {
          ...scopeDescriptions.new_build,
          buildingsCount: String(buildings.length),
          hasBasement: aggBasement,
        },
        extension: {
          ...scopeDescriptions.extension,
          isOccupied: questionAnswers.isOccupied ?? scopeDescriptions.extension.isOccupied,
        },
        completion: { ...scopeDescriptions.completion },
        maintenance: {
          ...scopeDescriptions.maintenance,
          isOccupied: questionAnswers.isOccupied ?? scopeDescriptions.maintenance.isOccupied,
        },
        fitout: { ...scopeDescriptions.fitout },
      };

      await onSave({
        name: name.trim(),
        client: client.trim(),
        consultant: consultant.trim(),
        submissionDate,
        inquiryDeadline,
        siteVisitDate,
        offerValidityDays: offerValidityDays.trim(),
        duration: duration.trim(),
        contractType,
        measurementMethod: measurementMethod.trim(),
        locationFields: {
          emirate: locationFields.emirate.trim(),
          area: locationFields.area.trim(),
          basinOrSector: locationFields.basinOrSector.trim(),
          plotNumber: locationFields.plotNumber.trim(),
        },
        activeScopes,
        projectType,
        generalAreaSqm: generalAreaSqm.trim(),
        scopeDescriptions: finalDescriptions,
        buildings,
        separateUnits: separateEligible ? separateUnits : 'unanswered',
        unitDecisions,
        questionAnswers: {
          ...questionAnswers,
          basement: aggBasement,
        },
        questionDetails,
        documents,
        vatEnabled,
        vatRate: vatEnabled ? vatRate : DEFAULT_VAT_RATE,
        pendingPhotosToAdd: [],
        photoIdsToDelete: [],
      });
      onClose();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'تعذّر حفظ بيانات المناقصة.']);
    } finally {
      setSaving(false);
    }
  };

  const renderScopeField = (
    scopeId: ScopeId,
    key: string,
    label: string,
    type: string,
    options?: ReadonlyArray<{ value: string; label: string }>,
    fullWidth?: boolean
  ) => {
    const colClass = fullWidth ? 'sm:col-span-2' : '';

    if (scopeId === 'new_build') {
      const value = scopeDescriptions.new_build[
        key as keyof typeof scopeDescriptions.new_build
      ] as string;
      return (
        <div key={key} className={colClass}>
          <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
          <input
            type={type === 'number' ? 'number' : 'text'}
            min={type === 'number' ? '0' : undefined}
            dir={type === 'number' ? 'ltr' : undefined}
            value={value ?? ''}
            onChange={(e) =>
              setScopeDescriptions((p) => ({
                ...p,
                new_build: { ...p.new_build, [key]: e.target.value },
              }))
            }
            className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none"
          />
        </div>
      );
    }

    if (scopeId === 'extension') {
      if (type === 'select') {
        return (
          <div key={key} className={colClass}>
            <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
            <select
              value={scopeDescriptions.extension.extensionKind}
              onChange={(e) =>
                setScopeDescriptions((p) => ({
                  ...p,
                  extension: {
                    ...p.extension,
                    extensionKind: e.target.value as ExtensionKind,
                  },
                }))
              }
              className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
            >
              <option value="">غير محدد</option>
              {(options ?? []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        );
      }
      return null;
    }

    if (scopeId === 'completion') {
      if (type === 'select' && key === 'stopStage') {
        const currentVal = scopeDescriptions.completion.stopStage ?? '';
        const hasLegacy =
          currentVal &&
          !COMPLETION_STOP_STAGE_OPTIONS.some((o) => o.value === currentVal);
        return (
          <div key={key} className={colClass}>
            <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
            <select
              value={currentVal}
              onChange={(e) =>
                setScopeDescriptions((p) => ({
                  ...p,
                  completion: { ...p.completion, stopStage: e.target.value },
                }))
              }
              className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
            >
              <option value="">غير محدد</option>
              {COMPLETION_STOP_STAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
              {hasLegacy && <option value={currentVal}>{currentVal}</option>}
            </select>
          </div>
        );
      }
      const value = scopeDescriptions.completion[
        key as keyof typeof scopeDescriptions.completion
      ] as string;
      return (
        <div key={key} className={colClass}>
          <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) =>
              setScopeDescriptions((p) => ({
                ...p,
                completion: { ...p.completion, [key]: e.target.value },
              }))
            }
            className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
          />
        </div>
      );
    }

    if (scopeId === 'maintenance') {
      if (type === 'multiselect' && key === 'coveredSystems') {
        const selected = new Set(
          parseCoveredSystemsSelection(scopeDescriptions.maintenance.coveredSystems)
        );
        return (
          <div key={key} className={colClass}>
            <span className="mb-1.5 block text-xs font-medium text-[#5C636B]">{label}</span>
            <div className="flex flex-wrap gap-2">
              {(options ?? []).map((opt) => {
                const isSelected = selected.has(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => toggleMaintenanceSystem(opt.value)}
                    className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                        : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }
      const value = scopeDescriptions.maintenance[
        key as keyof typeof scopeDescriptions.maintenance
      ] as string;
      return (
        <div key={key} className={colClass}>
          <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) =>
              setScopeDescriptions((p) => ({
                ...p,
                maintenance: { ...p.maintenance, [key]: e.target.value },
              }))
            }
            className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
          />
        </div>
      );
    }

    if (scopeId === 'fitout') {
      const value = scopeDescriptions.fitout[
        key as keyof typeof scopeDescriptions.fitout
      ] as string;
      return (
        <div key={key} className={colClass}>
          <label className="mb-1 block text-xs font-medium text-[#5C636B]">{label}</label>
          <input
            type="text"
            value={value ?? ''}
            onChange={(e) =>
              setScopeDescriptions((p) => ({
                ...p,
                fitout: { ...p.fitout, [key]: e.target.value },
              }))
            }
            className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
          />
        </div>
      );
    }

    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/40 p-2 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tender-wizard-title"
      onClick={onClose}
    >
      <div
        className="flex h-[94vh] sm:h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBEBE8] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <h2 id="tender-wizard-title" className="text-base font-semibold text-[#1F2328]">
              {isEditing ? 'تعديل بيانات المناقصة' : 'إنشاء مناقصة جديدة'}
            </h2>
            <span
              dir="ltr"
              className="inline-block rounded-md border border-[#EBEBE8] bg-[#F3F3F1] px-2 py-0.5 font-mono text-xs font-medium text-[#2F5D62]"
            >
              {refPreview}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#5C636B] transition hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 7-Step Navigation */}
        <div className="overflow-x-auto border-b border-[#EBEBE8] bg-[#F7F7F4] px-4 py-2">
          <div className="flex items-center gap-1.5 min-w-max">
            {WIZARD_STEPS.map((s) => {
              const active = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#FEFEFC] text-[#1F2328] shadow-soft border border-[#D9D9D4]'
                      : 'text-[#5C636B] hover:bg-[#EBEBE8]/60 hover:text-[#1F2328] border border-transparent'
                  }`}
                >
                  <span
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-semibold ${
                      active ? 'bg-[#2F5D62] text-[#FEFEFC]' : 'bg-[#EBEBE8] text-[#5C636B]'
                    }`}
                  >
                    {s.num}
                  </span>
                  <span>{s.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          {errors.length > 0 && (
            <div className="mb-4 rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-sm text-[#7A2424]">
              <ul className="list-inside list-disc space-y-1">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* STEP 1: Tender Data */}
          {step === 'A' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                    اسم المشروع / المناقصة <span className="text-[#B43E3E]">*</span>
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                    autoFocus
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">المالك</label>
                  <input
                    type="text"
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">الاستشاري</label>
                  <input
                    type="text"
                    value={consultant}
                    onChange={(e) => setConsultant(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">تاريخ التقديم</label>
                  <input
                    type="date"
                    dir="ltr"
                    value={submissionDate}
                    onChange={(e) => setSubmissionDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                  {subAlert.level !== 'none' && (
                    <p
                      className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                        subAlert.level === 'warning' ? 'text-[#A86512]' : 'text-[#B43E3E]'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {subAlert.label}
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">موعد الاستفسارات</label>
                  <input
                    type="date"
                    dir="ltr"
                    value={inquiryDeadline}
                    onChange={(e) => setInquiryDeadline(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">تاريخ زيارة الموقع</label>
                  <input
                    type="date"
                    dir="ltr"
                    value={siteVisitDate}
                    onChange={(e) => setSiteVisitDate(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">صلاحية العرض (يوم)</label>
                  <input
                    type="number"
                    min="0"
                    dir="ltr"
                    value={offerValidityDays}
                    onChange={(e) => setOfferValidityDays(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">مدة التنفيذ</label>
                  <input
                    type="text"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">نوع العقد</label>
                  <select
                    value={contractType}
                    onChange={(e) => setContractType(e.target.value as ContractType)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  >
                    <option value="">غير محدد</option>
                    <option value="lump_sum">مقطوعية</option>
                    <option value="remeasurement">إعادة قياس</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">طريقة القياس</label>
                  <input
                    type="text"
                    value={measurementMethod}
                    onChange={(e) => setMeasurementMethod(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EBEBE8] bg-[#F7F7F4] px-4 py-3">
                <span className="text-sm font-medium text-[#1F2328]">ضريبة القيمة المضافة (د.إ)</span>
                <div className="flex items-center gap-3">
                  {vatEnabled && (
                    <div className="flex items-center gap-1.5">
                      <label className="text-xs text-[#5C636B]">%</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        dir="ltr"
                        value={vatRate}
                        onChange={(e) => setVatRate(Number(e.target.value))}
                        className="w-20 min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-center text-sm tabular-nums text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                      />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={vatEnabled}
                      onChange={(e) => setVatEnabled(e.target.checked)}
                      className="h-4 w-4 accent-[#2F5D62]"
                    />
                    <span className="text-sm font-medium text-[#1F2328]">
                      {vatEnabled ? 'مفعّلة' : 'مطفأة'}
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Location */}
          {step === 'B' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">الإمارة</label>
                <select
                  value={locationFields.emirate}
                  onChange={(e) =>
                    setLocationFields((prev) => ({ ...prev, emirate: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                >
                  <option value="">اختر الإمارة</option>
                  {UAE_EMIRATES.map((em) => (
                    <option key={em} value={em}>
                      {em}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">المنطقة</label>
                <input
                  type="text"
                  value={locationFields.area}
                  onChange={(e) =>
                    setLocationFields((prev) => ({ ...prev, area: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">الحوض أو القطاع</label>
                <input
                  type="text"
                  value={locationFields.basinOrSector}
                  onChange={(e) =>
                    setLocationFields((prev) => ({ ...prev, basinOrSector: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">رقم القطعة</label>
                <input
                  type="text"
                  dir="ltr"
                  value={locationFields.plotNumber}
                  onChange={(e) =>
                    setLocationFields((prev) => ({ ...prev, plotNumber: e.target.value }))
                  }
                  className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 font-mono text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* STEP 3: Scope of Work (multi-select) */}
          {step === 'C' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SCOPE_LIST.map((scope) => {
                const selected = activeScopes.includes(scope.id);
                return (
                  <button
                    key={scope.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleScope(scope.id)}
                    className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 text-right transition cursor-pointer ${
                      selected
                        ? 'border-[#2F5D62] bg-[#EAF2F2]/60'
                        : 'border-[#EBEBE8] bg-[#FEFEFC] hover:border-[#D9D9D4] hover:bg-[#F7F7F4]'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        selected
                          ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                          : 'border-[#D9D9D4] bg-[#FEFEFC]'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </span>
                    <span className="text-sm font-semibold text-[#1F2328]">{scope.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* STEP 4: Project Description */}
          {step === 'D' && (
            <div className="space-y-5">
              {/* Common: Building Type + Buildings Count */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end rounded-xl border border-[#EBEBE8] bg-[#F7F7F4] p-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                    نوع المبنى <span className="text-[#B43E3E]">*</span>
                  </label>
                  <select
                    value={projectType}
                    onChange={(e) => setProjectType(e.target.value as ProjectType)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                  >
                    {PROJECT_TYPES.map((pt) => (
                      <option key={pt.value} value={pt.value}>
                        {pt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                    عدد المباني
                  </label>
                  <NumberStepper
                    value={buildings.length}
                    min={1}
                    max={50}
                    onChange={handleBuildingsCountChange}
                    ariaLabel="عدد المباني"
                  />
                </div>
              </div>

              {/* Per-building name, identicalCount, and industrial fields */}
              <div className="space-y-3">
                {buildings.map((bld) => (
                  <div
                    key={bld.id}
                    className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 space-y-3"
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 items-end">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#5C636B]">
                          اسم المبنى
                        </label>
                        <input
                          type="text"
                          value={bld.name}
                          onChange={(e) =>
                            handleUpdateBuilding(bld.id, (prev) => ({
                              ...prev,
                              name: e.target.value,
                            }))
                          }
                          className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-[#5C636B]">
                          عدد المباني المتماثلة
                        </label>
                        <NumberStepper
                          value={bld.identicalCount}
                          min={1}
                          max={200}
                          onChange={(val) =>
                            handleUpdateBuilding(bld.id, (prev) => ({
                              ...prev,
                              identicalCount: Math.max(1, val),
                            }))
                          }
                          ariaLabel="عدد المباني المتماثلة"
                        />
                      </div>
                    </div>

                    {projectType === 'industrial' && (
                      <div className="grid grid-cols-1 gap-3 border-t border-[#EBEBE8] pt-3 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#5C636B]">
                            الارتفاع الصافي (م)
                          </label>
                          <input
                            type="number"
                            dir="ltr"
                            min="0"
                            step="any"
                            value={bld.clearHeightM}
                            onChange={(e) =>
                              handleUpdateBuilding(bld.id, (prev) => ({
                                ...prev,
                                clearHeightM: e.target.value,
                              }))
                            }
                            className="w-full min-h-[40px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#5C636B]">
                            نوع الهيكل
                          </label>
                          <select
                            value={bld.structureType}
                            onChange={(e) =>
                              handleUpdateBuilding(bld.id, (prev) => ({
                                ...prev,
                                structureType: e.target.value as ProjectBuilding['structureType'],
                              }))
                            }
                            className="w-full min-h-[40px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                          >
                            <option value="">غير محدد</option>
                            {STRUCTURE_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-xs font-medium text-[#5C636B]">
                            نوع السقف
                          </label>
                          <select
                            value={bld.roofType}
                            onChange={(e) =>
                              handleUpdateBuilding(bld.id, (prev) => ({
                                ...prev,
                                roofType: e.target.value as ProjectBuilding['roofType'],
                              }))
                            }
                            className="w-full min-h-[40px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                          >
                            <option value="">غير محدد</option>
                            {ROOF_TYPE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Scope-specific fields */}
              {activeScopes.map((scopeId) => {
                const fields = getApplicableFieldsForScope(scopeId, projectType);
                if (fields.length === 0) return null;
                return (
                  <div
                    key={scopeId}
                    className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 space-y-3"
                  >
                    <h3 className="text-sm font-semibold text-[#1F2328]">
                      {SCOPE_LABELS[scopeId]}
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {fields.map((f) =>
                        renderScopeField(scopeId, f.key, f.label, f.type, f.options, f.fullWidth)
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* STEP 5: Floors (dedicated step per building) */}
          {step === 'F' && (
            <FloorsStepPanel
              buildings={buildings}
              activeScopes={activeScopes}
              onUpdateBuilding={handleUpdateBuilding}
              onCopyFromBuilding={handleCopyBuilding}
              onConfirmAction={(req) => setPendingConfirm(req)}
            />
          )}

          {/* STEP 6: Decisions (strictly نعم / لا / غير معروف; ZERO sub-fields) */}
          {step === 'E' && (
            <div className="space-y-4">
              {allRelevantQuestions.length === 0 &&
              !separateEligible &&
              roofDecisionBuildings.length === 0 ? (
                <div className="rounded-xl border border-[#EBEBE8] bg-[#F7F7F4] p-5 text-center text-sm text-[#5C636B]">
                  اختر نطاق عمل
                </div>
              ) : (
                <>
                  {/* «وحدات منفصلة» (نعم / لا only) when multiple buildings or identicalCount > 1 */}
                  {separateEligible && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl border border-[#BBD5D6] bg-[#EAF2F2]/60 px-4 py-3">
                      <span className="text-sm font-semibold text-[#1F4B4F]">
                        وحدات منفصلة
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(
                          [
                            { value: 'yes', label: 'نعم' },
                            { value: 'no', label: 'لا' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            aria-pressed={separateUnits === opt.value}
                            onClick={() => setSeparateUnits(opt.value)}
                            className={`min-h-[36px] min-w-[74px] rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                              separateUnits === opt.value
                                ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                                : 'border-[#9EC3C5] bg-[#FEFEFC] text-[#1F4B4F] hover:bg-[#EAF2F2]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Per-unit decisions table when separateUnits === 'yes' */}
                  {usePerUnitDecisions && applicablePerUnitKeys.length > 0 && (
                    <div className="space-y-3">
                      {applicablePerUnitKeys.map((uk) => (
                        <div
                          key={uk.key}
                          className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] overflow-hidden"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBE8] bg-[#F7F7F4] px-4 py-2.5">
                            <span className="text-sm font-semibold text-[#1F2328]">
                              {uk.label}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[11px] font-medium text-[#5C636B]">
                                تطبيق على الكل:
                              </span>
                              {ANSWER_STATE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => applyDecisionToAllUnits(uk.key, opt.value)}
                                  className="min-h-[30px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-[11px] font-medium text-[#5C636B] hover:border-[#2F5D62] hover:text-[#2F5D62] cursor-pointer"
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="divide-y divide-[#EBEBE8]">
                            {unitRefs.map((u) => {
                              const currentVal =
                                unitDecisions[u.unitId]?.[uk.key] ?? 'unanswered';
                              return (
                                <div
                                  key={u.unitId}
                                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-2.5"
                                >
                                  <span className="text-xs sm:text-sm text-[#1F2328]">
                                    {u.label}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {ANSWER_STATE_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        aria-pressed={currentVal === opt.value}
                                        onClick={() =>
                                          setUnitAnswer(u.unitId, uk.key, opt.value)
                                        }
                                        className={`min-h-[34px] min-w-[66px] rounded-lg border px-2 text-xs font-medium transition cursor-pointer ${
                                          currentVal === opt.value
                                            ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                                            : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Project-level single-row decisions */}
                  {projectLevelQuestions.length > 0 && (
                    <div className="divide-y divide-[#EBEBE8] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC]">
                      {projectLevelQuestions.map((q) => {
                        const ans = questionAnswers[q.id] ?? 'unanswered';
                        return (
                          <div
                            key={q.id}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3"
                          >
                            <span className="text-sm font-medium text-[#1F2328] min-w-0">
                              {q.label}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {ANSWER_STATE_OPTIONS.map((opt) => (
                                <button
                                  key={opt.value}
                                  type="button"
                                  aria-pressed={ans === opt.value}
                                  onClick={() => setAnswer(q.id, opt.value)}
                                  className={`min-h-[36px] min-w-[68px] rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                    ans === opt.value
                                      ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                                      : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Per-building roof decisions (excluded on fitout-only and roofType === 'metal_panels') */}
                  {roofDecisionBuildings.length > 0 && (
                    <div className="space-y-3">
                      {roofDecisionBuildings.map((bld) => (
                        <div
                          key={bld.id}
                          className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] overflow-hidden"
                        >
                          {buildings.length > 1 && (
                            <div className="border-b border-[#EBEBE8] bg-[#F7F7F4] px-4 py-2 text-xs font-semibold text-[#1F2328]">
                              {bld.name}
                            </div>
                          )}
                          <div className="divide-y divide-[#EBEBE8]">
                            {ROOF_DECISION_OPTIONS.map((rd) => {
                              const val = bld.roof?.[rd.key] ?? 'unanswered';
                              return (
                                <div
                                  key={rd.key}
                                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3"
                                >
                                  <span className="text-sm font-medium text-[#1F2328]">
                                    {rd.label}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {ANSWER_STATE_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.value}
                                        type="button"
                                        aria-pressed={val === opt.value}
                                        onClick={() => updateRoofDecision(bld.id, rd.key, opt.value)}
                                        className={`min-h-[36px] min-w-[68px] rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                          val === opt.value
                                            ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                                            : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* STEP 7: Received Documents */}
          {step === 'G' && (
            <div className="space-y-4">
              <div className="flex items-center justify-end text-xs font-medium text-[#5C636B]">
                النواقص:{' '}
                <strong className="mr-1 tabular-nums text-[#B43E3E]">
                  {unavailableDocsCount}
                </strong>
              </div>

              <div className="divide-y divide-[#EBEBE8] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC]">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm text-[#1F2328]">{doc.label}</span>
                      {doc.isCustom && (
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomDoc(doc.id)}
                          className="text-[#B43E3E] hover:underline text-xs cursor-pointer"
                          aria-label={`حذف ${doc.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleDoc(doc.id, 'available')}
                        className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                          doc.state === 'available'
                            ? 'border-[#2B6E52] bg-[#E9F2EE] text-[#1E4F3A]'
                            : 'border-[#EBEBE8] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                        }`}
                      >
                        متوفر
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleDoc(doc.id, 'unavailable')}
                        className={`min-h-[36px] rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                          doc.state === 'unavailable'
                            ? 'border-[#B43E3E] bg-[#F8EAEA] text-[#7A2424]'
                            : 'border-[#EBEBE8] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                        }`}
                      >
                        غير متوفر
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newDocLabel}
                  onChange={(e) => setNewDocLabel(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomDoc();
                    }
                  }}
                  aria-label="اسم المستند المخصص"
                  className="flex-1 min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomDoc}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  إضافة مستند
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (currentStepIdx > 0) setStep(WIZARD_STEPS[currentStepIdx - 1].id);
              }}
              disabled={currentStepIdx === 0}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
              السابق
            </button>
            <button
              type="button"
              onClick={() => {
                if (currentStepIdx < WIZARD_STEPS.length - 1) {
                  setStep(WIZARD_STEPS[currentStepIdx + 1].id);
                }
              }}
              disabled={currentStepIdx === WIZARD_STEPS.length - 1}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-40 cursor-pointer"
            >
              التالي
              <ChevronLeft className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 text-sm font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'جارٍ الحفظ...' : isEditing ? 'حفظ' : 'إنشاء المناقصة'}
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        message={pendingConfirm?.message ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'تأكيد'}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

/**
 * Merges updated active scope selection into existing scopes map
 * WITHOUT deleting sectionConfigs or items of deactivated scopes.
 */
export function applyActiveScopesPreservingData(
  existingScopes: Record<ScopeId, ScopeConfig> | null,
  activeScopeIds: ScopeId[],
  projectType: ProjectType
): Record<ScopeId, ScopeConfig> {
  const activeSet = new Set<ScopeId>(activeScopeIds);
  const base = existingScopes ?? buildDefaultScopes(activeScopeIds, projectType);
  const next = {} as Record<ScopeId, ScopeConfig>;
  for (const s of SCOPE_LIST) {
    const prevCfg = base[s.id];
    next[s.id] = {
      scopeId: s.id,
      active: activeSet.has(s.id),
      sectionConfigs: prevCfg
        ? { ...prevCfg.sectionConfigs }
        : buildDefaultScopes([], projectType)[s.id].sectionConfigs,
    };
  }
  return next;
}
