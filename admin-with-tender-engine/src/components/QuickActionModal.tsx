import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { CountryProfile } from '../data/countries';
import {
  BUILDING_SECTOR_LABELS,
  EMPLOYEE_ROLE_OPTIONS,
  FIELD_LIMITS,
  ROLE_LABELS,
  WORK_NATURE_LABELS,
  type AttendanceStatus,
  type BuildingSector,
  type ClaimStatus,
  type ContractStatus,
  type ContractType,
  type EmployeeDepartment,
  type EquipmentStatus,
  type HseStatus,
  type Project,
  type ProjectStatus,
  type ProjectType,
  type Tender,
  type TenderProfile,
  type TenderStage,
  type TransactionKind,
  type UserRole,
  type WorkNature,
} from '../types/erp';

export type ModalEntityType =
  | 'tender'
  | 'project'
  | 'claim'
  | 'employee'
  | 'equipment'
  | 'contract'
  | 'transaction'
  | 'hse';

export type FinishGradeOption = 'economy' | 'standard' | 'luxury';

const FINISH_GRADE_LABELS: Record<FinishGradeOption, string> = {
  economy: 'اقتصادي / استثماري',
  standard: 'متوسط / قياسي معتمد',
  luxury: 'عالي الجودة / فاخر',
};

export interface TenderClassificationPayload {
  workNature: WorkNature;
  propertyType: BuildingSector;
  location: string;
  durationDays: number;
  finishGrade: FinishGradeOption;
}

interface QuickActionModalProps {
  country: CountryProfile;
  isOpen: boolean;
  initialTab: ModalEntityType;
  allowedTabs?: ModalEntityType[];
  editingTender: Tender | null;
  editingTenderProfile?: TenderProfile | null;
  projects: Project[];
  onClose: () => void;
  onSaveTender: (
    data: Omit<Tender, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editId?: string,
    classification?: TenderClassificationPayload
  ) => Promise<void>;
  onSaveProject: (data: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onSaveClaim: (data: {
    projectId: string;
    projectName: string;
    claimNumber: string;
    amount: number;
    status: ClaimStatus;
    dueDate: string;
    notes: string;
  }) => Promise<void>;
  canGrantGm?: boolean;
  onSaveEmployee: (data: {
    code: string;
    name: string;
    role: string;
    department: EmployeeDepartment;
    projectName: string;
    attendance: AttendanceStatus;
    salary: number;
    systemAccess?: {
      username: string;
      passcode: string;
      role: Exclude<UserRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>;
      expiresAt?: string;
    };
  }) => Promise<void>;
  onSaveEquipment: (data: {
    code: string;
    name: string;
    category: string;
    status: EquipmentStatus;
    projectName: string;
    dailyRate: number;
  }) => Promise<void>;
  onSaveContract: (data: {
    code: string;
    title: string;
    party: string;
    type: ContractType;
    value: number;
    status: ContractStatus;
    endDate: string;
  }) => Promise<void>;
  onSaveTransaction: (data: {
    title: string;
    kind: TransactionKind;
    category: string;
    amount: number;
    date: string;
    projectName: string;
  }) => Promise<void>;
  onSaveHseLog: (data: {
    projectId: string;
    projectName: string;
    inspector: string;
    status: HseStatus;
    summary: string;
    date: string;
  }) => Promise<void>;
}

const ENTITY_TABS: { key: ModalEntityType; label: string }[] = [
  { key: 'tender', label: 'مناقصة' },
  { key: 'project', label: 'مشروع' },
  { key: 'claim', label: 'مستخلص' },
  { key: 'transaction', label: 'حركة مالية' },
  { key: 'employee', label: 'موظف' },
  { key: 'equipment', label: 'معدة' },
  { key: 'contract', label: 'عقد' },
  { key: 'hse', label: 'تقرير سلامة' },
];

export function QuickActionModal({
  country,
  isOpen,
  initialTab,
  allowedTabs,
  editingTender,
  editingTenderProfile,
  projects,
  onClose,
  onSaveTender,
  onSaveProject,
  onSaveClaim,
  canGrantGm = false,
  onSaveEmployee,
  onSaveEquipment,
  onSaveContract,
  onSaveTransaction,
  onSaveHseLog,
}: QuickActionModalProps) {
  const visibleEntityTabs = allowedTabs
    ? ENTITY_TABS.filter((t) => allowedTabs.includes(t.key))
    : ENTITY_TABS;
  const resolvedInitialTab =
    visibleEntityTabs.some((t) => t.key === initialTab) || visibleEntityTabs.length === 0
      ? initialTab
      : visibleEntityTabs[0].key;
  const [tab, setTab] = useState<ModalEntityType>(resolvedInitialTab);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Tender state
  const [tCode, setTCode] = useState('');
  const [tTitle, setTTitle] = useState('');
  const [tClient, setTClient] = useState('');
  const [tStage, setTStage] = useState<TenderStage>('announced');
  const [tValue, setTValue] = useState('12000000');
  const [tBond, setTBond] = useState('240000');
  const [tDeadline, setTDeadline] = useState('2026-12-30');
  const [tUrgent, setTUrgent] = useState(false);
  const [tNotes, setTNotes] = useState('');
  const [tWorkNature, setTWorkNature] = useState<WorkNature>('new_build');
  const [tPropertyType, setTPropertyType] = useState<BuildingSector>('residential_villas');
  const [tLocation, setTLocation] = useState(country.cities[0] ?? '');
  const [tDurationDays, setTDurationDays] = useState('180');
  const [tFinishGrade, setTFinishGrade] = useState<FinishGradeOption>('standard');

  // Project state
  const [pCode, setPCode] = useState('');
  const [pName, setPName] = useState('');
  const [pClient, setPClient] = useState('');
  const [pManager, setPManager] = useState('');
  const [pLocation, setPLocation] = useState(country.cities[0]);
  const [pType, setPType] = useState<ProjectType>('full_contract');
  const [pValue, setPValue] = useState('35000000');
  const [pWorkers, setPWorkers] = useState('45');

  // Claim & HSE selected project
  const [selectedProjId, setSelectedProjId] = useState('');
  const [claimNum, setClaimNum] = useState('#15');
  const [claimAmount, setClaimAmount] = useState('1850000');
  const [claimDue, setClaimDue] = useState('2026-12-25');
  const [claimNotes, setClaimNotes] = useState('');

  // Employee state
  const [eCode, setECode] = useState('');
  const [eName, setEName] = useState('');
  const [eRole, setERole] = useState('');
  const [eDept, setEDept] = useState<EmployeeDepartment>('engineering');
  const [eProj, setEProj] = useState('الإدارة العامة');
  const [eSalary, setESalary] = useState('16000');
  const [eGrantAccess, setEGrantAccess] = useState(false);
  const [eSysUsername, setESysUsername] = useState('');
  const [eSysPasscode, setESysPasscode] = useState('');
  const [eSysRole, setESysRole] =
    useState<Exclude<UserRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>>('project_manager');
  const [eExpiresAt, setEExpiresAt] = useState('');

  // Equipment state
  const [eqCode, setEqCode] = useState('');
  const [eqName, setEqName] = useState('');
  const [eqCat, setEqCat] = useState('معدات ثقيلة');
  const [eqProj, setEqProj] = useState('المستودع المركزي');
  const [eqRate, setEqRate] = useState('2400');

  // Contract state
  const [cCode, setCCode] = useState('');
  const [cTitle, setCTitle] = useState('');
  const [cParty, setCParty] = useState('');
  const [cType, setCType] = useState<ContractType>('subcontractor');
  const [cValue, setCValue] = useState('4500000');
  const [cEnd, setCEnd] = useState('2027-06-30');

  // Transaction state
  const [trTitle, setTrTitle] = useState('');
  const [trKind, setTrKind] = useState<TransactionKind>('outflow');
  const [trCat, setTrCat] = useState('توريد مواد');
  const [trAmount, setTrAmount] = useState('350000');
  const [trDate, setTrDate] = useState(new Date().toISOString().slice(0, 10));
  const [trProj, setTrProj] = useState('الإدارة العامة');

  // HSE state
  const [hInspector, setHInspector] = useState('');
  const [hStatus, setHStatus] = useState<HseStatus>('pass');
  const [hSummary, setHSummary] = useState('');
  const [hDate, setHDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (editingTender) {
      setTab('tender');
      setTCode(editingTender.code);
      setTTitle(editingTender.title);
      setTClient(editingTender.client);
      setTStage(editingTender.stage);
      setTValue(String(editingTender.value));
      setTBond(String(editingTender.bidBond));
      setTDeadline(editingTender.deadline);
      setTUrgent(editingTender.urgent);
      setTNotes(editingTender.notes ?? '');
      setTWorkNature(editingTenderProfile?.workNature ?? editingTender.workNature ?? 'new_build');
      setTPropertyType(
        editingTenderProfile?.propertyType ?? editingTender.propertyType ?? 'residential_villas'
      );
      setTLocation(editingTenderProfile?.location ?? editingTender.location ?? country.cities[0] ?? '');
      setTDurationDays(
        String(editingTenderProfile?.durationDays ?? editingTender.durationDays ?? 180)
      );
      setTFinishGrade(editingTenderProfile?.finishGrade ?? editingTender.finishGrade ?? 'standard');
    } else {
      setTab(resolvedInitialTab);
      const stamp = Math.floor(100 + Math.random() * 899);
      const baseVal = Math.round(12000000 * country.rateFromSar);
      setTCode(`TND-${stamp}`);
      setPCode(`PRJ-${stamp}`);
      setECode(`HR-${stamp}`);
      setEqCode(`FLT-${stamp}`);
      setCCode(`LGL-${stamp}`);
      setTValue(String(baseVal));
      setTBond(String(Math.round((baseVal * country.defaultBidBondPct) / 100)));
      setPValue(String(Math.round(35000000 * country.rateFromSar)));
      setPLocation(country.cities[0]);
      setClaimAmount(String(Math.round(1850000 * country.rateFromSar)));
      setESalary(String(Math.round(16000 * country.rateFromSar)));
      setEqRate(String(Math.round(2400 * country.rateFromSar)));
      setCValue(String(Math.round(4500000 * country.rateFromSar)));
      setTrAmount(String(Math.round(350000 * country.rateFromSar)));
      setTTitle('');
      setTClient('');
      setTStage('announced');
      setTUrgent(false);
      setTNotes('');
      setTWorkNature('new_build');
      setTPropertyType('residential_villas');
      setTLocation(country.cities[0] ?? '');
      setTDurationDays('180');
      setTFinishGrade('standard');
      setPName('');
      setPClient('');
      setPManager('');
      setPType('full_contract');
      setEName('');
      setERole('');
      setEGrantAccess(false);
      setESysUsername('');
      setESysPasscode('');
      setESysRole('project_manager');
      setEExpiresAt('');
      setEqName('');
      setCTitle('');
      setCParty('');
      setTrTitle('');
      setHInspector('');
      setHSummary('');
      if (projects.length > 0) {
        setSelectedProjId(projects[0].id);
        setEProj(projects[0].name);
        setEqProj(projects[0].name);
        setTrProj(projects[0].name);
      }
    }
  }, [isOpen, initialTab, editingTender, editingTenderProfile, projects, country]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);

    try {
      if (tab === 'tender') {
        if (tTitle.trim().length < 2 || tClient.trim().length < 2) {
          throw new Error('يرجى إدخال عنوان المناقصة واسم الجهة المالكة.');
        }
        await onSaveTender(
          {
            code: tCode || 'TND-100',
            title: tTitle,
            client: tClient,
            stage: tStage,
            value: Number(tValue) || 0,
            bidBond: Number(tBond) || 0,
            deadline: tDeadline || '2026-12-30',
            urgent: tUrgent,
            notes: tNotes,
          },
          editingTender?.id,
          {
            workNature: tWorkNature,
            propertyType: tPropertyType,
            location: tLocation.trim() || country.cities[0] || '',
            durationDays: Math.max(1, Number(tDurationDays) || 180),
            finishGrade: tFinishGrade,
          }
        );
      } else if (tab === 'project') {
        if (pName.trim().length < 2 || pClient.trim().length < 2 || pManager.trim().length < 2 || pLocation.trim().length < 2) {
          throw new Error('يرجى تعبئة اسم المشروع والمالك والمهندس المسؤول والموقع.');
        }
        await onSaveProject({
          code: pCode || 'PRJ-100',
          name: pName,
          client: pClient,
          managerName: pManager,
          location: pLocation,
          projectType: pType,
          contractValue: Number(pValue) || 0,
          spentValue: 0,
          progress: 0,
          scheduleDeltaDays: 0,
          status: 'active' as ProjectStatus,
          hseDays: 1,
          workersCount: Number(pWorkers) || 10,
          milestoneNote:
            pType === 'small_maintenance'
              ? 'مشروع صيانة وترميم سريع — بدء التنفيذ المباشر'
              : 'مرحلة التجهيز واستلام الموقع',
        });
      } else if (tab === 'claim') {
        const proj = projects.find((p) => p.id === selectedProjId);
        if (!proj) {
          throw new Error('يجب وجود مشروع نشط لربط المستخلص به.');
        }
        await onSaveClaim({
          projectId: proj.id,
          projectName: proj.name,
          claimNumber: claimNum.trim() || '#1',
          amount: Number(claimAmount) || 0,
          status: 'pending',
          dueDate: claimDue || '2026-12-30',
          notes: claimNotes,
        });
      } else if (tab === 'employee') {
        if (eName.trim().length < 2 || eRole.trim().length < 2) {
          throw new Error('يرجى إدخال اسم الموظف والمسمى الوظيفي.');
        }
        let systemAccess:
          | {
              username: string;
              passcode: string;
              role: Exclude<UserRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>;
              expiresAt?: string;
            }
          | undefined;
        if (eGrantAccess) {
          const cleanU = eSysUsername.trim().toLowerCase();
          if (!/^[a-zA-Z0-9_.\-]{3,40}$/.test(cleanU)) {
            throw new Error('اسم مستخدم الدخول يجب أن يكون بالإنجليزية (3 أحرف على الأقل).');
          }
          if (eSysPasscode.length < 6) {
            throw new Error('رمز مرور الموظف يجب أن لا يقل عن 6 خانات.');
          }
          if (eSysRole === 'temp_specialist' && !eExpiresAt) {
            throw new Error('يرجى تحديد تاريخ انتهاء الصلاحية للحساب المؤقت.');
          }
          systemAccess = {
            username: cleanU,
            passcode: eSysPasscode,
            role: eSysRole,
            expiresAt: eExpiresAt || undefined,
          };
        }
        await onSaveEmployee({
          code: eCode || 'HR-100',
          name: eName,
          role: eRole,
          department: eDept,
          projectName: eProj || 'الإدارة العامة',
          attendance: 'present',
          salary: Number(eSalary) || 0,
          systemAccess,
        });
      } else if (tab === 'equipment') {
        if (eqName.trim().length < 2) {
          throw new Error('يرجى إدخال اسم المعدة.');
        }
        await onSaveEquipment({
          code: eqCode || 'FLT-100',
          name: eqName,
          category: eqCat || 'معدات ثقيلة',
          status: 'operational',
          projectName: eqProj || 'المستودع المركزي',
          dailyRate: Number(eqRate) || 0,
        });
      } else if (tab === 'contract') {
        if (cTitle.trim().length < 2 || cParty.trim().length < 2) {
          throw new Error('يرجى إدخال عنوان العقد واسم الطرف المتعاقد.');
        }
        await onSaveContract({
          code: cCode || 'LGL-100',
          title: cTitle,
          party: cParty,
          type: cType,
          value: Number(cValue) || 0,
          status: 'active',
          endDate: cEnd || '2027-06-30',
        });
      } else if (tab === 'transaction') {
        if (trTitle.trim().length < 2) {
          throw new Error('يرجى إدخال بيان الحركة المالية.');
        }
        await onSaveTransaction({
          title: trTitle,
          kind: trKind,
          category: trCat || 'تشغيل',
          amount: Number(trAmount) || 0,
          date: trDate || '2026-12-10',
          projectName: trProj || 'الإدارة العامة',
        });
      } else if (tab === 'hse') {
        const proj = projects.find((p) => p.id === selectedProjId);
        if (!proj) {
          throw new Error('يجب وجود مشروع مسجل لتسجيل تقرير السلامة.');
        }
        if (hInspector.trim().length < 2 || hSummary.trim().length < 2) {
          throw new Error('يرجى إدخال اسم مراقب السلامة وملخص الفحص.');
        }
        await onSaveHseLog({
          projectId: proj.id,
          projectName: proj.name,
          inspector: hInspector,
          status: hStatus,
          summary: hSummary,
          date: hDate || '2026-12-10',
        });
      }

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ السجل.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-dark/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
    >
      <div className="bg-ivory-card border border-sand-border rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 flex flex-col gap-5">
        <div className="flex items-center justify-between pb-3 border-b border-sand-soft">
          <h3 id="modal-heading" className="font-headline text-xl font-bold text-ink-dark">
            {editingTender ? 'تعديل بيانات المناقصة' : 'إضافة عملية جديدة'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-lg bg-travertine border border-sand-border text-ink-dark flex items-center justify-center hover:border-pine"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!editingTender && (
          <div className="flex flex-wrap gap-1.5 p-1 bg-travertine border border-sand-border rounded-xl">
            {visibleEntityTabs.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setTab(key);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === key
                    ? 'bg-pine text-ivory-card'
                    : 'text-ink-mid hover:text-ink-dark'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-lg bg-terracotta-tint border border-terracotta text-xs font-semibold text-terracotta">
            {errorMsg}
          </div>
        )}

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          {tab === 'tender' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الرمز</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={tCode}
                    onChange={(e) => setTCode(e.target.value)}
                    disabled={Boolean(editingTender)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>اسم المناقصة</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={tTitle}
                    onChange={(e) => setTTitle(e.target.value)}
                    placeholder="مثال: إنشاء مبنى إداري متكامل"
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              {/* Two-Tier Project Classification */}
              <div className="p-3.5 rounded-xl bg-travertine border border-pine/30 flex flex-col gap-3">
                <div className="text-xs font-extrabold text-pine">
                  التصنيف الهندسي للمناقصة (يربط المكتبة المركزية والتخصصية واشتراطات الجهات الحكومية تلقائياً)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>القسم 1 — نوع العمل</span>
                    <select
                      value={tWorkNature}
                      onChange={(e) => {
                        const next = e.target.value as WorkNature;
                        setTWorkNature(next);
                        if (next === 'fit_out') setTPropertyType('fit_out');
                        if (next === 'general_maintenance') setTPropertyType('general_maintenance');
                      }}
                      className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-semibold"
                    >
                      {(Object.keys(WORK_NATURE_LABELS) as WorkNature[]).map((wn) => (
                        <option key={wn} value={wn}>
                          {WORK_NATURE_LABELS[wn]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>القسم 2 — نوع العقار</span>
                    <select
                      value={tPropertyType}
                      onChange={(e) => setTPropertyType(e.target.value as BuildingSector)}
                      className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-semibold"
                    >
                      {(Object.keys(BUILDING_SECTOR_LABELS) as BuildingSector[]).map((sec) => (
                        <option key={sec} value={sec}>
                          {BUILDING_SECTOR_LABELS[sec]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>المدينة / الموقع</span>
                    <input
                      type="text"
                      value={tLocation}
                      onChange={(e) => setTLocation(e.target.value)}
                      placeholder={country.cities[0]}
                      className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>مدة التنفيذ التقديرية (يوم)</span>
                    <input
                      type="number"
                      min={1}
                      value={tDurationDays}
                      onChange={(e) => setTDurationDays(e.target.value)}
                      className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>درجة مواصفات التشطيب</span>
                    <select
                      value={tFinishGrade}
                      onChange={(e) => setTFinishGrade(e.target.value as FinishGradeOption)}
                      className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-semibold"
                    >
                      {(Object.keys(FINISH_GRADE_LABELS) as FinishGradeOption[]).map((g) => (
                        <option key={g} value={g}>
                          {FINISH_GRADE_LABELS[g]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="text-[11px] text-ink-mid">
                  {tWorkNature === 'completion'
                    ? 'تنبيه استكمال مشروع متوقف: سيُفعَّل تلقائياً فحص السلامة الإنشائية (Core Test) وتجديد الرخصة وبنود التأهيل في جدول الكميات والجهات الحكومية.'
                    : 'سيتم ربط بنود المكتبة المركزية المشتركة + مكتبة نوع العقار + قائمة الجهات الحكومية المعتمدة فور الحفظ.'}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الجهة المالكة</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={tClient}
                    onChange={(e) => setTClient(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المرحلة</span>
                  <select
                    value={tStage}
                    onChange={(e) => setTStage(e.target.value as TenderStage)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="announced">المناقصات المطروحة</option>
                    <option value="pricing">التسعير والدراسة</option>
                    <option value="submitted">العروض المقدمة</option>
                    <option value="awarded">الترسية والضمانات</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>القيمة التقديرية ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={tValue}
                    onChange={(e) => {
                      setTValue(e.target.value);
                      if (!editingTender) {
                        const num = Number(e.target.value) || 0;
                        setTBond(String(Math.round((num * country.defaultBidBondPct) / 100)));
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الضمان ({country.defaultBidBondPct}% — {country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={tBond}
                    onChange={(e) => setTBond(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>موعد الإغلاق</span>
                  <input
                    type="date"
                    required
                    value={tDeadline}
                    onChange={(e) => setTDeadline(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold text-ink-dark">
                <input
                  type="checkbox"
                  checked={tUrgent}
                  onChange={(e) => setTUrgent(e.target.checked)}
                  className="accent-terracotta w-4 h-4"
                />
                <span>وسم المناقصة كأولوية عاجلة في لوحة القيادة</span>
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>ملاحظات فنية</span>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.NOTES_MAX}
                  value={tNotes}
                  onChange={(e) => setTNotes(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                />
              </label>
            </>
          )}

          {tab === 'project' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>رمز المشروع</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={pCode}
                    onChange={(e) => setPCode(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>اسم المشروع</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الجهة المالكة</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={pClient}
                    onChange={(e) => setPClient(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>مدير المشروع</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={pManager}
                    onChange={(e) => setPManager(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>نوع المشروع</span>
                  <select
                    value={pType}
                    onChange={(e) => setPType(e.target.value as ProjectType)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="full_contract">عقد مقاولات متكامل</option>
                    <option value="small_maintenance">صيانة وترميم سريع</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المدينة / الحي</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.LOCATION_MAX}
                    value={pLocation}
                    onChange={(e) => setPLocation(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>قيمة العقد ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pValue}
                    onChange={(e) => setPValue(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>عدد العمالة بالموقع</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={pWorkers}
                    onChange={(e) => setPWorkers(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
              </div>
            </>
          )}

          {(tab === 'claim' || tab === 'hse') && (
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>المشروع المرتبط</span>
              {projects.length === 0 ? (
                <p className="text-xs text-terracotta">
                  يرجى إنشاء مشروع أولاً قبل إضافة مستخلص أو تقرير سلامة.
                </p>
              ) : (
                <select
                  value={selectedProjId}
                  onChange={(e) => setSelectedProjId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.name}
                    </option>
                  ))}
                </select>
              )}
            </label>
          )}

          {tab === 'claim' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>رقم المستخلص</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={claimNum}
                    onChange={(e) => setClaimNum(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المبلغ ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={claimAmount}
                    onChange={(e) => setClaimAmount(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>تاريخ الاستحقاق</span>
                  <input
                    type="date"
                    required
                    value={claimDue}
                    onChange={(e) => setClaimDue(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>تفاصيل الأعمال المغطاة</span>
                <textarea
                  rows={2}
                  maxLength={FIELD_LIMITS.CLAIM_NOTES_MAX}
                  value={claimNotes}
                  onChange={(e) => setClaimNotes(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                />
              </label>
            </>
          )}

          {tab === 'employee' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الرقم الوظيفي</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={eCode}
                    onChange={(e) => setECode(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الاسم الكامل</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={eName}
                    onChange={(e) => setEName(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المسمى الوظيفي</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={eRole}
                    onChange={(e) => setERole(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>القسم</span>
                  <select
                    value={eDept}
                    onChange={(e) => setEDept(e.target.value as EmployeeDepartment)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="engineering">الهندسة والإشراف</option>
                    <option value="field">الفنيون والميدان</option>
                    <option value="admin">الإدارة والمالية</option>
                    <option value="safety">الجودة والسلامة</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الموقع / المشروع</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={eProj}
                    onChange={(e) => setEProj(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الراتب الشهري ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={eSalary}
                    onChange={(e) => setESalary(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
              </div>
              <div className="rounded-xl bg-travertine border border-sand-border p-3.5 flex flex-col gap-3">
                <label className="flex items-center gap-2.5 text-xs font-semibold text-ink-dark cursor-pointer">
                  <input
                    type="checkbox"
                    checked={eGrantAccess}
                    onChange={(e) => setEGrantAccess(e.target.checked)}
                    className="accent-pine w-4 h-4"
                  />
                  <span>إنشاء تصريح دخول للمنصة لهذا الموظف (يُلغى تلقائياً عند حذفه)</span>
                </label>

                {eGrantAccess && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                      <span>الصلاحية داخل المنصة</span>
                      <select
                        value={eSysRole}
                        onChange={(e) =>
                          setESysRole(
                            e.target.value as Exclude<
                              UserRole,
                              'subcontractor' | 'client' | 'consultant' | 'supplier'
                            >
                          )
                        }
                        className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                      >
                        {EMPLOYEE_ROLE_OPTIONS.filter((rk) => canGrantGm || rk !== 'general_manager').map(
                          (rk) => (
                            <option key={rk} value={rk}>
                              {ROLE_LABELS[rk]}
                            </option>
                          )
                        )}
                      </select>
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                      <span>اسم المستخدم (إنجليزي)</span>
                      <input
                        type="text"
                        required={eGrantAccess}
                        dir="ltr"
                        value={eSysUsername}
                        onChange={(e) => setESysUsername(e.target.value)}
                        placeholder="eng.ahmed"
                        className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                      <span>رمز المرور (6 خانات+)</span>
                      <input
                        type="password"
                        required={eGrantAccess}
                        minLength={6}
                        dir="ltr"
                        value={eSysPasscode}
                        onChange={(e) => setESysPasscode(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                      <span>
                        تاريخ انتهاء الصلاحية {eSysRole === 'temp_specialist' ? '(إلزامي للمؤقت)' : '(اختياري)'}
                      </span>
                      <input
                        type="date"
                        required={eGrantAccess && eSysRole === 'temp_specialist'}
                        value={eExpiresAt}
                        onChange={(e) => setEExpiresAt(e.target.value)}
                        className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                      />
                    </label>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'equipment' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>رمز المعدة</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={eqCode}
                    onChange={(e) => setEqCode(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>اسم المعدة</span>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={eqName}
                    onChange={(e) => setEqName(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التصنيف</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CATEGORY_MAX}
                    value={eqCat}
                    onChange={(e) => setEqCat(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الموقع</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={eqProj}
                    onChange={(e) => setEqProj(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التكلفة اليومية ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={eqRate}
                    onChange={(e) => setEqRate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'contract' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>رمز العقد</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CODE_MAX}
                    value={cCode}
                    onChange={(e) => setCCode(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>عنوان العقد</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={cTitle}
                    onChange={(e) => setCTitle(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الطرف المتعاقد</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={cParty}
                    onChange={(e) => setCParty(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>نوع العقد</span>
                  <select
                    value={cType}
                    onChange={(e) => setCType(e.target.value as ContractType)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="client">عقد مالك / عميل</option>
                    <option value="subcontractor">مقاول باطن</option>
                    <option value="supplier">اتفاقية توريد</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>القيمة ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={cValue}
                    onChange={(e) => setCValue(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>تاريخ الانتهاء</span>
                  <input
                    type="date"
                    required
                    value={cEnd}
                    onChange={(e) => setCEnd(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'transaction' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>البيان</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={trTitle}
                    onChange={(e) => setTrTitle(e.target.value)}
                    placeholder="مثال: دفعة توريد خرسانة جاهزة"
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>نوع الحركة</span>
                  <select
                    value={trKind}
                    onChange={(e) => setTrKind(e.target.value as TransactionKind)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="inflow">وارد نقدي</option>
                    <option value="outflow">منصرف تشغيلي</option>
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التصنيف</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.CATEGORY_MAX}
                    value={trCat}
                    onChange={(e) => setTrCat(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المشروع</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.TITLE_MAX}
                    value={trProj}
                    onChange={(e) => setTrProj(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المبلغ ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={trAmount}
                    onChange={(e) => setTrAmount(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التاريخ</span>
                  <input
                    type="date"
                    required
                    value={trDate}
                    onChange={(e) => setTrDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
            </>
          )}

          {tab === 'hse' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>مراقب السلامة</span>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={hInspector}
                    onChange={(e) => setHInspector(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التقييم</span>
                  <select
                    value={hStatus}
                    onChange={(e) => setHStatus(e.target.value as HseStatus)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  >
                    <option value="pass">مطابق للمعايير</option>
                    <option value="observation">ملاحظة وقائية</option>
                    <option value="hazard">تنبيه سلامة</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>التاريخ</span>
                  <input
                    type="date"
                    required
                    value={hDate}
                    onChange={(e) => setHDate(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                  />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>ملخص التفتيش الميداني</span>
                <textarea
                  rows={2}
                  required
                  maxLength={FIELD_LIMITS.HSE_SUMMARY_MAX}
                  value={hSummary}
                  onChange={(e) => setHSummary(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm"
                />
              </label>
            </>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-sand-soft">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-sand-border text-sm font-semibold text-ink-mid hover:text-ink-dark"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={submitting || ((tab === 'claim' || tab === 'hse') && projects.length === 0)}
              className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover disabled:opacity-50"
            >
              {submitting ? 'جاري الحفظ...' : editingTender ? 'حفظ التعديلات' : 'حفظ وإضافة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
