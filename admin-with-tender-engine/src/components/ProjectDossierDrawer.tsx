import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  FilePlus2,
  FileSignature,
  Lock,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';
import { formatCompactCurrency, formatFullCurrency, type CountryProfile } from '../data/countries';
import type { AuthorityBlueprintItem } from '../data/boqTakeoffEngine';
import {
  BOQ_CATEGORY_LABELS,
  BUILDING_SECTOR_LABELS,
  HANDOVER_KIND_LABELS,
  HANDOVER_STATUS_LABELS,
  type AuthorityComplianceItem,
  type AuthorityRequirementStage,
  type AuthorityRequirementStatus,
  type BoqItem,
  type BuildingSector,
  type ChangeOrder,
  type DailySiteReport,
  type HandoverKind,
  type HandoverRequest,
  type Project,
} from '../types/erp';
import { AuthorityComplianceTab } from './AuthorityComplianceTab';

interface ProjectDossierDrawerProps {
  isOpen: boolean;
  country: CountryProfile;
  project: Project | null;
  sector?: BuildingSector;
  isGeneralManager: boolean;
  canManageExecution: boolean;
  boqItems: BoqItem[];
  authorityItems?: AuthorityComplianceItem[];
  dailyReports: DailySiteReport[];
  changeOrders: ChangeOrder[];
  handoverRequests: HandoverRequest[];
  onClose: () => void;
  onUpdateActualQty: (item: BoqItem, actualQty: number) => Promise<void>;
  onInitAuthority?: (sector: BuildingSector, blueprint: AuthorityBlueprintItem[]) => Promise<void>;
  onUpdateAuthorityItem?: (input: {
    id: string;
    status: AuthorityRequirementStatus;
    estimatedFee: number;
    referenceNo?: string;
    notes?: string;
    includedInBoq?: boolean;
  }) => Promise<void>;
  onAddAuthorityItem?: (input: {
    sector: BuildingSector;
    authorityName: string;
    requirementTitle: string;
    stage: AuthorityRequirementStage;
    mandatory: boolean;
    estimatedFee: number;
    notes?: string;
  }) => Promise<void>;
  onSubmitDailyReport: (input: {
    projectId: string;
    projectName: string;
    reportDate: string;
    weather: string;
    workersCount: number;
    equipmentSummary: string;
    workCompleted: string;
    challenges: string;
  }) => Promise<void>;
  onAmendDailyReport: (reportId: string, note: string) => Promise<void>;
  onCreateChangeOrder: (input: {
    projectId: string;
    projectName: string;
    code?: string;
    title: string;
    reason: string;
    costDelta: number;
    scheduleDeltaDays: number;
  }) => Promise<void>;
  onCreateHandoverRequest: (input: {
    projectId: string;
    projectName: string;
    kind: HandoverKind;
    title: string;
    scopeSummary: string;
    consultantName?: string;
    warrantyMonths?: number;
  }) => Promise<void>;
  onDecideHandoverRequest: (
    handoverId: string,
    decision: 'approved' | 'modifications_required' | 'rejected',
    consultantNotes?: string,
    warrantyMonths?: number
  ) => Promise<void>;
}

export function ProjectDossierDrawer({
  isOpen,
  country,
  project,
  sector,
  isGeneralManager,
  canManageExecution,
  boqItems,
  authorityItems = [],
  dailyReports,
  changeOrders,
  handoverRequests,
  onClose,
  onUpdateActualQty,
  onInitAuthority,
  onUpdateAuthorityItem,
  onAddAuthorityItem,
  onSubmitDailyReport,
  onAmendDailyReport,
  onCreateChangeOrder,
  onCreateHandoverRequest,
  onDecideHandoverRequest,
}: ProjectDossierDrawerProps) {
  const [tab, setTab] = useState<'boq' | 'reports' | 'authorities' | 'changes' | 'handover'>('reports');
  const [busy, setBusy] = useState(false);
  const [noticeMsg, setNoticeMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // BOQ actual qty edit
  const [actualDrafts, setActualDrafts] = useState<Record<string, string>>({});

  // Daily report form
  const [repDate, setRepDate] = useState(new Date().toISOString().slice(0, 10));
  const [repWeather, setRepWeather] = useState('صحو · 24°م');
  const [repWorkers, setRepWorkers] = useState('40');
  const [repEquip, setRepEquip] = useState('معدات الموقع الأساسية');
  const [repWork, setRepWork] = useState('');
  const [repChallenges, setRepChallenges] = useState('');
  const [amendTargetId, setAmendTargetId] = useState<string | null>(null);
  const [amendNote, setAmendNote] = useState('');

  // Change order form
  const [coTitle, setCoTitle] = useState('');
  const [coReason, setCoReason] = useState('');
  const [coCostDelta, setCoCostDelta] = useState('0');
  const [coScheduleDelta, setCoScheduleDelta] = useState('0');

  // Handover request form
  const [hoKind, setHoKind] = useState<HandoverKind>('inspection');
  const [hoTitle, setHoTitle] = useState('');
  const [hoScope, setHoScope] = useState('');
  const [hoConsultant, setHoConsultant] = useState('دار الخبراء للاستشارات الهندسية');
  const [hoWarrantyMonths, setHoWarrantyMonths] = useState('12');

  const [selectedSector, setSelectedSector] = useState<BuildingSector>(
    sector ??
      (project?.projectType === 'small_maintenance'
        ? 'general_maintenance'
        : 'residential_villas')
  );

  useEffect(() => {
    setSelectedSector(
      sector ??
        (project?.projectType === 'small_maintenance'
          ? 'general_maintenance'
          : 'residential_villas')
    );
  }, [sector, project?.id, project?.projectType]);

  if (!isOpen || !project) return null;

  const projectBoq = boqItems.filter((b) => b.projectId === project.id);
  const projectAuthorities = authorityItems.filter((a) => a.projectId === project.id);
  const projectReports = dailyReports.filter((r) => r.projectId === project.id);
  const projectChanges = changeOrders.filter((c) => c.projectId === project.id);
  const projectHandovers = handoverRequests.filter((h) => h.projectId === project.id);
  const activeSector: BuildingSector = sector ?? selectedSector;

  const spentPct =
    project.contractValue > 0 ? Math.round((project.spentValue / project.contractValue) * 100) : 0;
  const costBurnAlert = spentPct > project.progress + 10;

  const handleDailySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    setBusy(true);
    try {
      await onSubmitDailyReport({
        projectId: project.id,
        projectName: project.name,
        reportDate: repDate,
        weather: repWeather,
        workersCount: Math.max(0, Number(repWorkers) || 0),
        equipmentSummary: repEquip,
        workCompleted: repWork,
        challenges: repChallenges || 'لا توجد عوائق مسجلة',
      });
      setRepWork('');
      setRepChallenges('');
      setNoticeMsg('تم اعتماد التقرير اليومي وإقفاله رسمياً ضد التعديل (متاح للاستدراك فقط).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر حفظ التقرير اليومي.');
    } finally {
      setBusy(false);
    }
  };

  const handleAmendSubmit = async (reportId: string) => {
    if (amendNote.trim().length < 2) {
      setErrorMsg('يرجى كتابة نص الاستدراك الإيضاحي.');
      return;
    }
    setErrorMsg('');
    setBusy(true);
    try {
      await onAmendDailyReport(reportId, amendNote.trim());
      setAmendTargetId(null);
      setAmendNote('');
      setNoticeMsg('تمت إضافة الاستدراك الموثق في سجل التقرير.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إضافة الاستدراك.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangeOrderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    setBusy(true);
    try {
      await onCreateChangeOrder({
        projectId: project.id,
        projectName: project.name,
        title: coTitle,
        reason: coReason,
        costDelta: Number(coCostDelta) || 0,
        scheduleDeltaDays: Number(coScheduleDelta) || 0,
      });
      setCoTitle('');
      setCoReason('');
      setCoCostDelta('0');
      setCoScheduleDelta('0');
      setNoticeMsg(
        isGeneralManager
          ? 'تم اعتماد أمر التغيير وتحديث قيمة العقد والمدة الزمنية.'
          : 'تم رفع أمر التغيير بنجاح إلى صندوق موافقات المالك.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل أمر التغيير.');
    } finally {
      setBusy(false);
    }
  };

  const handleHandoverSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNoticeMsg('');
    setBusy(true);
    try {
      await onCreateHandoverRequest({
        projectId: project.id,
        projectName: project.name,
        kind: hoKind,
        title: hoTitle,
        scopeSummary: hoScope,
        consultantName: hoConsultant,
        warrantyMonths: Math.max(0, Number(hoWarrantyMonths) || 12),
      });
      setHoTitle('');
      setHoScope('');
      setNoticeMsg('تم إرسال طلب الفحص/الاستلام الهندسي إلى الاستشاري وإدراجه في ملف المشروع.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال طلب الاستلام.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-dark/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ملف التنفيذ الموحد للمشروع"
    >
      <div className="bg-ivory-card border border-sand-border rounded-2xl max-w-5xl w-full max-h-[92vh] overflow-y-auto p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-sand-soft">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
              <span className="font-mono text-pine font-semibold">{project.code}</span>
              <span>·</span>
              <span className="font-semibold text-ink-dark">
                {project.projectType === 'small_maintenance'
                  ? 'صيانة وترميم سريع'
                  : 'عقد مقاولات متكامل'}
              </span>
              {sector && (
                <>
                  <span>·</span>
                  <span className="font-semibold text-pine">{BUILDING_SECTOR_LABELS[sector]}</span>
                </>
              )}
              <span>·</span>
              <span>المالك: {project.client}</span>
            </div>
            <h3 className="font-headline text-xl font-bold text-ink-dark mt-0.5">
              ملف التنفيذ الموحد — {project.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-lg bg-travertine border border-sand-border text-ink-dark flex items-center justify-center hover:border-pine"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl p-3 bg-travertine border border-sand-border">
            <span className="text-ink-soft">قيمة العقد</span>
            <p className="font-headline text-base font-bold text-ink-dark tabular-nums mt-0.5">
              {formatCompactCurrency(project.contractValue, country)}
            </p>
          </div>
          <div className="rounded-xl p-3 bg-travertine border border-sand-border">
            <span className="text-ink-soft">الإنجاز الفعلي</span>
            <p className="font-headline text-base font-bold text-pine tabular-nums mt-0.5">
              {project.progress}%
            </p>
          </div>
          <div
            className={`rounded-xl p-3 border ${
              costBurnAlert ? 'bg-terracotta-tint border-terracotta' : 'bg-travertine border-sand-border'
            }`}
          >
            <span className={costBurnAlert ? 'text-terracotta font-semibold' : 'text-ink-soft'}>
              نسبة الصرف المالي
            </span>
            <p
              className={`font-headline text-base font-bold tabular-nums mt-0.5 ${
                costBurnAlert ? 'text-terracotta' : 'text-ink-dark'
              }`}
            >
              {spentPct}% {costBurnAlert ? '· استنزاف متسارع' : ''}
            </p>
          </div>
          <div className="rounded-xl p-3 bg-travertine border border-sand-border">
            <span className="text-ink-soft">طلبات الاستلام والضمان</span>
            <p className="font-headline text-base font-bold text-ink-dark tabular-nums mt-0.5">
              {projectHandovers.length} سجل
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 p-1 bg-travertine border border-sand-border rounded-xl">
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === 'reports' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>التقارير اليومية المقفلة ({projectReports.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('boq')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === 'boq' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>مقارنة الكميات BOQ ({projectBoq.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('authorities')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === 'authorities' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>الدوائر الحكومية ({projectAuthorities.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('changes')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === 'changes' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <FileSignature className="w-3.5 h-3.5" />
            <span>أوامر التغيير ({projectChanges.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('handover')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap ${
              tab === 'handover' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>الفحص والاستلام والضمان ({projectHandovers.length})</span>
          </button>
        </div>

        {(noticeMsg || errorMsg) && (
          <div
            className={`p-3 rounded-xl border text-xs font-semibold ${
              errorMsg
                ? 'bg-terracotta-tint border-terracotta text-terracotta'
                : 'bg-pine-tint border-pine text-pine'
            }`}
          >
            {errorMsg || noticeMsg}
          </div>
        )}

        {/* TAB 1: Locked Daily Site Reports */}
        {tab === 'reports' && (
          <div className="flex flex-col gap-4">
            {canManageExecution && (
              <form
                onSubmit={(e) => void handleDailySubmit(e)}
                className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-ink-dark">تسجيل تقرير موقع يومي (يُقفل فور الاعتماد)</span>
                  <span className="text-[11px] text-pine inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    غير قابل للمسح أو التعديل بعد الحفظ
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>التاريخ</span>
                    <input
                      type="date"
                      value={repDate}
                      onChange={(e) => setRepDate(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>حالة الطقس</span>
                    <input
                      type="text"
                      value={repWeather}
                      onChange={(e) => setRepWeather(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>العمالة الحاضرة</span>
                    <input
                      type="number"
                      min={0}
                      value={repWorkers}
                      onChange={(e) => setRepWorkers(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>المعدات العاملة</span>
                    <input
                      type="text"
                      value={repEquip}
                      onChange={(e) => setRepEquip(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الأعمال المنجزة اليوم</span>
                    <textarea
                      rows={2}
                      required
                      value={repWork}
                      onChange={(e) => setRepWork(e.target.value)}
                      placeholder="وصف الأعمال المنفذة حسب بنود الجدول..."
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>العوائق أو التحديات</span>
                    <textarea
                      rows={2}
                      value={repChallenges}
                      onChange={(e) => setRepChallenges(e.target.value)}
                      placeholder="تأخر توريد، مخطط معلق، ملاحظات سلامة..."
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>اعتماد وإقفال التقرير</span>
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-3">
              {projectReports.map((rep) => (
                <article
                  key={rep.id}
                  className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-ink-dark">
                      <Lock className="w-3.5 h-3.5 text-pine" />
                      <span className="font-mono">{rep.reportDate}</span>
                      <span>·</span>
                      <span>{rep.authorName}</span>
                    </div>
                    <span className="text-[11px] text-ink-mid tabular-nums">
                      عمالة: {rep.workersCount} · {rep.weather}
                    </span>
                  </div>
                  <p className="text-xs text-ink-dark leading-5">{rep.workCompleted}</p>
                  <p className="text-[11px] text-ink-mid">
                    <strong>المعدات:</strong> {rep.equipmentSummary} · <strong>الملاحظات/العوائق:</strong> {rep.challenges}
                  </p>

                  {rep.revisionHistory.length > 0 && (
                    <div className="bg-ivory-card border border-sand-soft rounded-lg p-2.5 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-terracotta">سجل الاستدراكات الموثقة:</span>
                      {rep.revisionHistory.map((rev, idx) => (
                        <div key={idx} className="text-[11px] text-ink-dark">
                          <span className="font-mono text-ink-soft">{rev.revisedAt.slice(0, 10)}</span> ·{' '}
                          <strong>{rev.revisedBy}:</strong> {rev.note}
                        </div>
                      ))}
                    </div>
                  )}

                  {canManageExecution && (
                    <div className="pt-1">
                      {amendTargetId === rep.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={amendNote}
                            onChange={(e) => setAmendNote(e.target.value)}
                            placeholder="اكتب نص الاستدراك الرسمي ليُضاف تحت التقرير المقفل..."
                            className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleAmendSubmit(rep.id)}
                            className="px-3 py-1.5 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold"
                          >
                            حفظ الاستدراك
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAmendTargetId(null);
                              setAmendNote('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg border border-sand-border text-xs text-ink-mid"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setAmendTargetId(rep.id)}
                          className="text-[11px] font-semibold text-pine hover:underline"
                        >
                          + إضافة استدراك رسمي (مع بقاء الأصل مقفلاً)
                        </button>
                      )}
                    </div>
                  )}
                </article>
              ))}
              {projectReports.length === 0 && (
                <p className="text-xs text-ink-mid text-center py-6 bg-travertine rounded-xl border border-sand-border">
                  لم تُسجَّل تقارير يومية لهذا المشروع حتى الآن.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: BOQ Planned vs Actual Variance */}
        {tab === 'boq' && (
          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-sand-soft text-ink-soft">
                  <th className="py-2.5 px-3 font-semibold">البند</th>
                  <th className="py-2.5 px-3 font-semibold">الكمية المقدرة</th>
                  <th className="py-2.5 px-3 font-semibold">الكمية المنفذة فعلياً</th>
                  <th className="py-2.5 px-3 font-semibold">نسبة الاستهلاك / الانحراف</th>
                  {canManageExecution && <th className="py-2.5 px-3 font-semibold">تحديث الفعلي</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {projectBoq.map((item) => {
                  const pct =
                    item.estimatedQty > 0
                      ? Math.round((item.actualQty / item.estimatedQty) * 100)
                      : 0;
                  const exceeded = item.actualQty > item.estimatedQty;
                  const draftVal = actualDrafts[item.id] ?? String(item.actualQty);
                  return (
                    <tr key={item.id} className="hover:bg-ivory-card/60">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-ink-dark">
                          <span className="font-mono text-pine ml-1.5">{item.code}</span>
                          {item.description}
                        </div>
                        <div className="text-[11px] text-ink-soft">{BOQ_CATEGORY_LABELS[item.category]}</div>
                      </td>
                      <td className="py-2.5 px-3 tabular-nums whitespace-nowrap">
                        {item.estimatedQty.toLocaleString('en-US')} {item.unit}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums whitespace-nowrap font-semibold">
                        {item.actualQty.toLocaleString('en-US')} {item.unit}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums">
                        <span className={`font-semibold ${exceeded ? 'text-terracotta' : 'text-pine'}`}>
                          {pct}% {exceeded ? '(تجاوز الكمية المقدرة!)' : ''}
                        </span>
                      </td>
                      {canManageExecution && (
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              step="any"
                              value={draftVal}
                              onChange={(e) =>
                                setActualDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                              }
                              className="w-24 px-2 py-1 rounded bg-ivory-card border border-sand-border text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusy(true);
                                try {
                                  await onUpdateActualQty(item, Math.max(0, Number(draftVal) || 0));
                                  setNoticeMsg(`تم تحديث الكمية المنفذة للبند ${item.code}.`);
                                } finally {
                                  setBusy(false);
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-pine text-ivory-card text-[11px] font-semibold"
                            >
                              حفظ
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {projectBoq.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-ink-mid">
                      لا توجد بنود BOQ منقولة لهذا المشروع بعد (تُنقل تلقائياً عند ترسية المناقصة وتحويلها لمشروع).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 2B: Government Authority Permits & Compliance */}
        {tab === 'authorities' && onInitAuthority && onUpdateAuthorityItem && onAddAuthorityItem && (
          <div className="flex flex-col gap-3">
            {canManageExecution && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-travertine border border-sand-border text-xs">
                <span className="font-semibold text-ink-dark">تخصص المشروع المعياري:</span>
                <select
                  value={activeSector}
                  onChange={(e) => setSelectedSector(e.target.value as BuildingSector)}
                  className="px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold text-pine"
                >
                  {(Object.keys(BUILDING_SECTOR_LABELS) as BuildingSector[]).map((sec) => (
                    <option key={sec} value={sec}>
                      {BUILDING_SECTOR_LABELS[sec]}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <AuthorityComplianceTab
              country={country}
              sector={activeSector}
              items={projectAuthorities}
              canManage={canManageExecution}
              onInitChecklist={async (nextSec, blueprint) => {
                setErrorMsg('');
                await onInitAuthority(nextSec, blueprint);
                setSelectedSector(nextSec);
                setNoticeMsg('تم تحديث قائمة التراخيص والدوائر الحكومية للمشروع.');
              }}
              onUpdateItem={async (input) => {
                setErrorMsg('');
                await onUpdateAuthorityItem(input);
                setNoticeMsg('تم حفظ حالة الترخيص / المعاملة الحكومية.');
              }}
              onAddCustomItem={async (input) => {
                setErrorMsg('');
                await onAddAuthorityItem({ ...input, sector: activeSector });
                setNoticeMsg('تمت إضافة متطلب جهة حكومية إضافي للمشروع.');
              }}
            />
          </div>
        )}

        {/* TAB 3: Change Orders */}
        {tab === 'changes' && (
          <div className="flex flex-col gap-4">
            {canManageExecution && (
              <form
                onSubmit={(e) => void handleChangeOrderSubmit(e)}
                className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3"
              >
                <span className="text-xs font-bold text-ink-dark">
                  إصدار أمر تغيير (Variation Order) — يُرفع آلياً لاعتماد المالك
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <label className="sm:col-span-1 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>عنوان أمر التغيير</span>
                    <input
                      type="text"
                      required
                      value={coTitle}
                      onChange={(e) => setCoTitle(e.target.value)}
                      placeholder="مثال: تعديل مواصفات العزل"
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الأثر المالي ({country.currencySymbol})</span>
                    <input
                      type="number"
                      step="any"
                      value={coCostDelta}
                      onChange={(e) => setCoCostDelta(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>الأثر الزمني (أيام إضافية)</span>
                    <input
                      type="number"
                      value={coScheduleDelta}
                      onChange={(e) => setCoScheduleDelta(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                  <span>المبرر الفني والهندسي</span>
                  <textarea
                    rows={2}
                    required
                    value={coReason}
                    onChange={(e) => setCoReason(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                  />
                </label>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>{isGeneralManager ? 'اعتماد وإدراج أمر التغيير' : 'رفع أمر التغيير لاعتماد المالك'}</span>
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-2.5">
              {projectChanges.map((co) => (
                <div
                  key={co.id}
                  className="rounded-xl p-4 bg-travertine border border-sand-border flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-ink-dark">
                      <span className="font-mono text-pine ml-1.5">{co.code}</span>
                      {co.title}
                    </div>
                    <p className="text-ink-mid mt-0.5">{co.reason}</p>
                    <span className="text-[11px] text-ink-soft">مقدّم الطلب: {co.requestedBy}</span>
                  </div>
                  <div className="flex items-center gap-3 tabular-nums">
                    <div className="text-left">
                      <div className="font-bold text-ink-dark">
                        {co.costDelta >= 0 ? '+' : ''}
                        {formatFullCurrency(co.costDelta, country)}
                      </div>
                      <div className="text-[11px] text-ink-soft">
                        +{co.scheduleDeltaDays} يوم
                      </div>
                    </div>
                    <span
                      className={`font-semibold ${
                        co.status === 'approved'
                          ? 'text-pine'
                          : co.status === 'rejected'
                            ? 'text-terracotta'
                            : 'text-ink-dark'
                      }`}
                    >
                      {co.status === 'approved'
                        ? 'معتمد'
                        : co.status === 'rejected'
                          ? 'مرفوض'
                          : 'بانتظار المالك'}
                    </span>
                  </div>
                </div>
              ))}
              {projectChanges.length === 0 && (
                <p className="text-xs text-ink-mid text-center py-6 bg-travertine rounded-xl border border-sand-border">
                  لا توجد أوامر تغيير مسجلة لهذا المشروع.
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: Handover & Warranty */}
        {tab === 'handover' && (
          <div className="flex flex-col gap-4">
            {canManageExecution && (
              <form
                onSubmit={(e) => void handleHandoverSubmit(e)}
                className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3"
              >
                <span className="text-xs font-bold text-ink-dark">
                  تقديم طلب فحص أو محضر استلام (يظهر فوراً في بوابة الاستشاري)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>نوع الطلب</span>
                    <select
                      value={hoKind}
                      onChange={(e) => setHoKind(e.target.value as HandoverKind)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    >
                      <option value="inspection">{HANDOVER_KIND_LABELS.inspection}</option>
                      <option value="initial_handover">{HANDOVER_KIND_LABELS.initial_handover}</option>
                      <option value="final_handover">{HANDOVER_KIND_LABELS.final_handover}</option>
                    </select>
                  </label>
                  <label className="sm:col-span-2 flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>عنوان الفحص / المرحلة</span>
                    <input
                      type="text"
                      required
                      value={hoTitle}
                      onChange={(e) => setHoTitle(e.target.value)}
                      placeholder="مثال: طلب فحص واستلام أعمال السقف الخامس"
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>فترة الضمان (أشهر)</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={hoWarrantyMonths}
                      onChange={(e) => setHoWarrantyMonths(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>اسم المكتب الاستشاري</span>
                    <input
                      type="text"
                      value={hoConsultant}
                      onChange={(e) => setHoConsultant(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-[11px] font-semibold text-ink-dark">
                    <span>نطاق الأعمال المراد فحصها</span>
                    <input
                      type="text"
                      required
                      value={hoScope}
                      onChange={(e) => setHoScope(e.target.value)}
                      placeholder="المخططات والبنود الجاهزة للفحص الميداني"
                      className="px-2.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إرسال طلب الاستلام للاستشاري</span>
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col gap-2.5">
              {projectHandovers.map((ho) => (
                <div
                  key={ho.id}
                  className={`rounded-xl p-4 border flex flex-col gap-2 text-xs ${
                    ho.status === 'approved'
                      ? 'bg-pine-tint border-pine'
                      : ho.status === 'modifications_required' || ho.status === 'rejected'
                        ? 'bg-terracotta-tint border-terracotta'
                        : 'bg-travertine border-sand-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-ink-dark">
                      <span className="text-pine ml-1.5">{HANDOVER_KIND_LABELS[ho.kind]}:</span>
                      {ho.title}
                    </div>
                    <span className="font-bold">
                      {HANDOVER_STATUS_LABELS[ho.status]}
                    </span>
                  </div>
                  <p className="text-ink-mid">{ho.scopeSummary}</p>
                  {ho.consultantNotes && (
                    <p className="text-ink-dark bg-ivory-card/70 rounded-lg p-2">
                      <strong>ملاحظات الاستشاري ({ho.consultantName}):</strong> {ho.consultantNotes}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-soft">
                    <span>
                      الجهة المشرفة: {ho.consultantName || 'الاستشاري'}
                      {ho.warrantyEndDate ? ` · ينتهي الضمان في ${ho.warrantyEndDate}` : ''}
                    </span>

                    {ho.status === 'pending' && isGeneralManager && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void onDecideHandoverRequest(
                              ho.id,
                              'approved',
                              'اعتماد إداري مطابق للاستلام وتفعيل فترة الضمان.',
                              ho.warrantyMonths ?? 12
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-pine text-ivory-card font-semibold"
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>اعتماد وتفعيل الضمان</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void onDecideHandoverRequest(
                              ho.id,
                              'modifications_required',
                              'يرجى استكمال الملاحظات قبل الاستلام النهائي.'
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-terracotta text-ivory-card font-semibold"
                        >
                          <AlertTriangle className="w-3 h-3" />
                          <span>طلب تعديلات</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {projectHandovers.length === 0 && (
                <p className="text-xs text-ink-mid text-center py-6 bg-travertine rounded-xl border border-sand-border">
                  لا توجد محاضر استلام أو فحص لهذا المشروع حتى الآن.
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
