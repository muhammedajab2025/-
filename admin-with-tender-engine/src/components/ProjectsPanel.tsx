import { useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  FolderOpen,
  HardHat,
  Lock,
  Plus,
  Printer,
  Receipt,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  formatCompactCurrency,
  formatFullCurrency,
  type CountryProfile,
} from '../data/countries';
import {
  BUILDING_SECTOR_LABELS,
  CLAIM_STATUS_LABELS,
  HSE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  resolveUserPermissions,
  type AuthorityComplianceItem,
  type AuthorizedUser,
  type BoqItem,
  type BuildingSector,
  type ChangeOrder,
  type Claim,
  type ClaimStatus,
  type DailySiteReport,
  type HandoverRequest,
  type HseLog,
  type HseStatus,
  type Project,
  type ProjectStatus,
  type ProjectSubTab,
  type ProjectType,
} from '../types/erp';
import type { LetterPreset } from './IdentityAndUsersPanel';

interface ProjectsPanelProps {
  country: CountryProfile;
  activeUser: AuthorizedUser;
  projects: Project[];
  claims: Claim[];
  hseLogs: HseLog[];
  boqItems?: BoqItem[];
  dailyReports?: DailySiteReport[];
  changeOrders?: ChangeOrder[];
  handoverRequests?: HandoverRequest[];
  sectorAssignments?: Record<string, BuildingSector>;
  authorityChecklists?: AuthorityComplianceItem[];
  onOpenProjectDossier?: (project: Project) => void;
  onPrintLetter: (preset: LetterPreset) => void;
  onOpenModal: (tab: 'project' | 'claim' | 'hse') => void;
  onUpdateProjectProgress: (
    id: string,
    patch: { progress: number; status: ProjectStatus; scheduleDeltaDays: number; milestoneNote: string }
  ) => Promise<void>;
  onDeleteProject: (id: string) => Promise<void>;
  onUpdateClaimStatus: (claim: Claim, nextStatus: ClaimStatus) => Promise<void>;
  onDeleteClaim: (id: string) => Promise<void>;
  onUpdateHseStatus: (id: string, status: HseStatus, summary: string) => Promise<void>;
  onDeleteHseLog: (id: string) => Promise<void>;
}

export function ProjectsPanel({
  country,
  activeUser,
  projects,
  claims,
  hseLogs,
  boqItems = [],
  dailyReports = [],
  changeOrders = [],
  handoverRequests = [],
  sectorAssignments = {},
  authorityChecklists = [],
  onOpenProjectDossier,
  onPrintLetter,
  onOpenModal,
  onUpdateProjectProgress,
  onDeleteProject,
  onUpdateClaimStatus,
  onDeleteClaim,
  onUpdateHseStatus,
  onDeleteHseLog,
}: ProjectsPanelProps) {
  const permissions = resolveUserPermissions(activeUser);
  const allowedTabs = permissions.allowedProjectTabs;
  const [subTab, setSubTab] = useState<ProjectSubTab>(allowedTabs[0] ?? 'active');
  const [projectTypeFilter, setProjectTypeFilter] = useState<'all' | ProjectType>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingProgressId, setEditingProgressId] = useState<string | null>(null);
  const [draftProgress, setDraftProgress] = useState<number>(0);
  const [draftDelta, setDraftDelta] = useState<number>(0);
  const [draftStatus, setDraftStatus] = useState<ProjectStatus>('active');
  const [draftNote, setDraftNote] = useState<string>('');

  useEffect(() => {
    if (allowedTabs.length > 0 && !allowedTabs.includes(subTab)) {
      setSubTab(allowedTabs[0]);
    }
  }, [activeUser.id, allowedTabs]);

  const avgProgress =
    projects.length > 0
      ? Math.round(projects.reduce((s, p) => s + p.progress, 0) / projects.length)
      : 0;
  const maxDelay = projects.reduce((m, p) => Math.max(m, p.scheduleDeltaDays), 0);
  const pendingClaimsVal = claims
    .filter((c) => c.status !== 'collected')
    .reduce((s, c) => s + c.amount, 0);
  const maxHseStreak = projects.reduce((m, p) => Math.max(m, p.hseDays), 0);

  const q = searchTerm.trim().toLowerCase();

  const filteredProjects = projects.filter((p) => {
    const resolvedType: ProjectType = p.projectType ?? 'full_contract';
    const matchesType = projectTypeFilter === 'all' || resolvedType === projectTypeFilter;
    const matchesQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.location.toLowerCase().includes(q) ||
      p.managerName.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  const filteredClaims = claims.filter(
    (c) =>
      !q ||
      c.projectName.toLowerCase().includes(q) ||
      c.claimNumber.toLowerCase().includes(q)
  );

  const filteredHse = hseLogs.filter(
    (h) =>
      !q ||
      h.projectName.toLowerCase().includes(q) ||
      h.inspector.toLowerCase().includes(q) ||
      h.summary.toLowerCase().includes(q)
  );

  const startEditProgress = (project: Project) => {
    setEditingProgressId(project.id);
    setDraftProgress(project.progress);
    setDraftDelta(project.scheduleDeltaDays);
    setDraftStatus(project.status);
    setDraftNote(project.milestoneNote ?? '');
  };

  const saveProgress = async (project: Project) => {
    await onUpdateProjectProgress(project.id, {
      progress: draftProgress,
      status: draftProgress >= 100 ? 'completed' : draftStatus,
      scheduleDeltaDays: draftDelta,
      milestoneNote: draftNote,
    });
    setEditingProgressId(null);
  };

  const subCards: {
    key: ProjectSubTab;
    code: string;
    title: string;
    metric: string;
    detail: string;
    alert?: boolean;
    Icon: typeof HardHat;
  }[] = [
    {
      key: 'active',
      code: 'PRJ-01',
      title: 'المشاريع الجارية',
      metric: `${avgProgress}% إنجاز`,
      detail: `${projects.length} مواقع قيد المتابعة`,
      Icon: HardHat,
    },
    {
      key: 'schedule',
      code: maxDelay > 0 ? 'PRJ-02 · تنبيه' : 'PRJ-02',
      title: 'المخططات والجدول',
      metric: maxDelay > 0 ? `+${maxDelay} أيام` : 'في الموعد',
      detail: maxDelay > 0 ? 'يتطلب معالجة المسار الحرج' : 'جميع الجداول منضبطة',
      alert: maxDelay > 0,
      Icon: CalendarClock,
    },
    {
      key: 'claims',
      code: 'PRJ-03',
      title: 'المستخلصات الجارية',
      metric: formatCompactCurrency(pendingClaimsVal, country),
      detail: `شامل ضريبة ${country.vatRate}% · ${claims.filter((c) => c.status === 'pending').length} بانتظار الاعتماد`,
      Icon: Receipt,
    },
    {
      key: 'hse',
      code: 'PRJ-04',
      title: 'الجودة والسلامة (HSE)',
      metric: `${maxHseStreak} يوماً`,
      detail: `${country.buildingCode}`,
      Icon: ShieldCheck,
    },
  ];

  const modalTabMap: Record<ProjectSubTab, 'project' | 'claim' | 'hse'> = {
    active: 'project',
    schedule: 'project',
    claims: 'claim',
    hse: 'hse',
  };

  const addLabelMap: Record<ProjectSubTab, string> = {
    active: 'إضافة مشروع جديد',
    schedule: 'إضافة مشروع جديد',
    claims: 'رفع مستخلص جديد',
    hse: 'تسجيل فحص سلامة',
  };

  const visibleSubCards = subCards.filter((card) => allowedTabs.includes(card.key));
  const subColClass =
    visibleSubCards.length <= 1
      ? 'lg:grid-cols-1'
      : visibleSubCards.length === 2
        ? 'lg:grid-cols-2'
        : visibleSubCards.length === 3
          ? 'lg:grid-cols-3'
          : 'lg:grid-cols-4';

  const canAddCurrentTab =
    ((subTab === 'active' || subTab === 'schedule') && permissions.canManageProjects) ||
    (subTab === 'claims' && (permissions.canManageProjects || permissions.canApproveClaims)) ||
    (subTab === 'hse' && permissions.canManageHse);

  return (
    <div className="flex flex-col gap-6">
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${subColClass} gap-4 items-stretch`}>
        {visibleSubCards.map(({ key, code, title, metric, detail, alert, Icon }) => {
          const isSelected = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`min-w-0 text-right h-full rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-pine-tint border-pine'
                  : alert
                    ? 'bg-terracotta-tint border-terracotta'
                    : 'bg-travertine border-sand-border hover:border-pine'
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <Icon className={`w-5 h-5 ${alert ? 'text-terracotta' : 'text-pine'}`} />
                <span className={`font-mono text-xs ${alert ? 'text-terracotta' : 'text-pine'}`}>
                  {code}
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="font-title text-base font-semibold text-ink-dark">{title}</h4>
                <p className={`font-headline text-2xl font-bold tabular-nums ${alert ? 'text-terracotta' : 'text-pine'}`}>
                  {metric}
                </p>
                <p className="text-xs text-ink-mid truncate">{detail}</p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-soft">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-ink-soft absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث في المشاريع أو المستخلصات..."
              className="w-full pr-9 pl-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm text-ink-dark placeholder:text-ink-soft"
            />
          </div>

          {(subTab === 'active' || subTab === 'schedule') && (
            <div className="flex items-center gap-1 p-1 bg-travertine border border-sand-border rounded-lg text-xs">
              {(
                [
                  ['all', 'كل المشاريع'],
                  ['full_contract', 'عقود مقاولات'],
                  ['small_maintenance', 'صيانة وترميم'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setProjectTypeFilter(key)}
                  className={`px-2.5 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors ${
                    projectTypeFilter === key
                      ? 'bg-pine text-ivory-card'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {canAddCurrentTab && (
          <button
            type="button"
            onClick={() => onOpenModal(modalTabMap[subTab])}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{addLabelMap[subTab]}</span>
          </button>
        )}
      </div>

      {(subTab === 'active' || subTab === 'schedule') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredProjects.map((project) => {
            const isEditing = editingProgressId === project.id;
            const budgetPct =
              project.contractValue > 0
                ? Math.round((project.spentValue / project.contractValue) * 100)
                : 0;

            return (
              <article
                key={project.id}
                className={`rounded-2xl p-6 border flex flex-col gap-4 ${
                  project.status === 'delayed'
                    ? 'bg-terracotta-tint border-terracotta'
                    : 'bg-travertine border-sand-border'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                      <span className="font-mono">{project.code}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold text-pine">
                        {sectorAssignments[project.id]
                          ? BUILDING_SECTOR_LABELS[sectorAssignments[project.id]]
                          : project.projectType === 'small_maintenance'
                            ? 'صيانة وترميم'
                            : 'عقد متكامل'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{project.location}</span>
                    </div>
                    <h5 className="font-headline text-lg font-bold text-ink-dark">{project.name}</h5>
                    <p className="text-xs text-ink-mid">
                      المالك: {project.client} · مدير الموقع: {project.managerName}
                      {(() => {
                        const auths = authorityChecklists.filter((a) => a.projectId === project.id);
                        if (auths.length === 0) return '';
                        const ok = auths.filter((a) => a.status === 'approved').length;
                        return ` · تراخيص الجهات ${ok}/${auths.length}`;
                      })()}
                    </p>
                  </div>

                  <span
                    className={`text-xs font-semibold whitespace-nowrap ${
                      project.status === 'delayed' ? 'text-terracotta' : 'text-pine'
                    }`}
                  >
                    {PROJECT_STATUS_LABELS[project.status]}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-ink-mid">نسبة الإنجاز الفعلي</span>
                    <span className="font-semibold text-pine">{project.progress}%</span>
                  </div>
                  <div className="w-full h-2.5 bg-sand-soft rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        project.status === 'delayed' ? 'bg-terracotta' : 'bg-pine'
                      }`}
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3 pt-2 border-t border-sand-soft text-xs tabular-nums">
                  <div>
                    <div className="text-ink-soft">قيمة العقد</div>
                    <div className="font-semibold text-ink-dark mt-0.5">
                      {formatCompactCurrency(project.contractValue, country)}
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-soft">المنصرف ({budgetPct}%)</div>
                    <div className="font-semibold text-ink-dark mt-0.5">
                      {formatCompactCurrency(project.spentValue, country)}
                    </div>
                  </div>
                  <div>
                    <div className="text-ink-soft">الانحراف / العمالة</div>
                    <div className="font-semibold text-ink-dark mt-0.5">
                      {project.scheduleDeltaDays > 0 ? `+${project.scheduleDeltaDays} يوم` : 'منضبط'} · {project.workersCount} عامل
                    </div>
                  </div>
                </div>

                {project.milestoneNote && !isEditing && (
                  <p className="text-xs text-ink-dark bg-ivory-card border border-sand-soft rounded-lg p-3 leading-5">
                    {project.milestoneNote}
                  </p>
                )}

                {isEditing ? (
                  <div className="bg-ivory-card border border-sand-border rounded-xl p-4 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>الإنجاز ({draftProgress}%)</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={draftProgress}
                          onChange={(e) => setDraftProgress(Number(e.target.value))}
                          className="accent-pine"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>الانحراف (أيام)</span>
                        <input
                          type="number"
                          min={-30}
                          max={365}
                          value={draftDelta}
                          onChange={(e) => setDraftDelta(Number(e.target.value))}
                          className="px-2.5 py-1.5 rounded-lg bg-travertine border border-sand-border text-xs"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>الحالة</span>
                        <select
                          value={draftStatus}
                          onChange={(e) => setDraftStatus(e.target.value as ProjectStatus)}
                          className="px-2.5 py-1.5 rounded-lg bg-travertine border border-sand-border text-xs"
                        >
                          <option value="active">{PROJECT_STATUS_LABELS.active}</option>
                          <option value="delayed">{PROJECT_STATUS_LABELS.delayed}</option>
                          <option value="completed">{PROJECT_STATUS_LABELS.completed}</option>
                        </select>
                      </label>
                    </div>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                      <span>ملاحظة المخطط والمرحلة</span>
                      <input
                        type="text"
                        maxLength={300}
                        value={draftNote}
                        onChange={(e) => setDraftNote(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border text-xs"
                      />
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void saveProgress(project)}
                        className="px-3.5 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                      >
                        حفظ التحديث
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingProgressId(null)}
                        className="px-3.5 py-1.5 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenProjectDossier && (
                        <button
                          type="button"
                          onClick={() => onOpenProjectDossier(project)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                          <span>
                            ملف التنفيذ ({dailyReports.filter((r) => r.projectId === project.id).length} تقارير ·{' '}
                            {changeOrders.filter((c) => c.projectId === project.id).length} تغيير ·{' '}
                            {boqItems.filter((b) => b.projectId === project.id).length} BOQ ·{' '}
                            {handoverRequests.filter((h) => h.projectId === project.id).length} استلام)
                          </span>
                        </button>
                      )}
                      {!permissions.canManageProjects ? (
                        <span className="text-xs text-ink-soft">عرض ميداني حسب الصلاحية</span>
                      ) : project.status !== 'completed' ? (
                        <button
                          type="button"
                          onClick={() => startEditProgress(project)}
                          className="px-3.5 py-1.5 rounded-lg bg-ivory-card border border-sand-border hover:border-pine text-xs font-semibold text-ink-dark transition-colors whitespace-nowrap"
                        >
                          تحديث الإنجاز والجدول
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-pine">مشروع مكتمل ومغلق</span>
                      )}
                    </div>
                    {permissions.canManageProjects && (
                      <button
                        type="button"
                        onClick={() => void onDeleteProject(project.id)}
                        aria-label={`حذف ${project.name}`}
                        className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-ivory-card transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
          {filteredProjects.length === 0 && (
            <div className="lg:col-span-2 p-8 bg-travertine border border-sand-border rounded-xl text-center text-sm text-ink-mid">
              لا توجد مشاريع مطابقة. أضف مشروعاً جديداً أو حوّل مناقصة مرسي عليها.
            </div>
          )}
        </div>
      )}

      {subTab === 'claims' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">رقم المستخلص</th>
                <th className="py-3 px-4 font-semibold">المشروع</th>
                <th className="py-3 px-4 font-semibold">الصافي</th>
                <th className="py-3 px-4 font-semibold">الإجمالي (ضريبة {country.vatRate}%)</th>
                <th className="py-3 px-4 font-semibold">الاستحقاق</th>
                <th className="py-3 px-4 font-semibold">الحالة</th>
                <th className="py-3 px-4 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredClaims.map((claim) => {
                const gross = claim.amount * (1 + country.vatRate / 100);
                return (
                  <tr key={claim.id} className="hover:bg-ivory-card/60 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-ink-dark">
                      {claim.claimNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark">{claim.projectName}</div>
                      {claim.notes && <div className="text-xs text-ink-soft">{claim.notes}</div>}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatFullCurrency(claim.amount, country)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-pine">
                      {formatFullCurrency(gross, country)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-mid">
                      {claim.dueDate}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      <span
                        className={
                          claim.status === 'collected'
                            ? 'text-pine'
                            : claim.status === 'approved'
                              ? 'text-ink-dark'
                              : 'text-terracotta'
                        }
                      >
                        {CLAIM_STATUS_LABELS[claim.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {claim.status === 'pending' && permissions.canApproveClaims && claim.amount <= activeUser.approvalLimit && (
                          <button
                            type="button"
                            onClick={() => void onUpdateClaimStatus(claim, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>اعتماد مالي</span>
                          </button>
                        )}
                        {claim.status === 'pending' && (!permissions.canApproveClaims || claim.amount > activeUser.approvalLimit) && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-soft">
                            <Lock className="w-3 h-3" />
                            <span>{permissions.canApproveClaims ? 'يتجاوز السقف' : 'بانتظار المالية'}</span>
                          </span>
                        )}
                        {claim.status === 'approved' && permissions.canApproveClaims && (
                          <button
                            type="button"
                            onClick={() => void onUpdateClaimStatus(claim, 'collected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90 whitespace-nowrap"
                          >
                            <span>تأكيد التحصيل</span>
                          </button>
                        )}
                        {permissions.allowedLetterTypes.includes('claim_certificate') && (
                          <button
                            type="button"
                            onClick={() =>
                              onPrintLetter({
                                type: 'claim_certificate',
                                recipient: `السادة / إدارة المشاريع والشؤون المالية — ${claim.projectName}`,
                                subject: `شهادة اعتماد وصرف مستخلص رقم ${claim.claimNumber} — ${claim.projectName}`,
                                refNumber: `CLM-${country.code}-${claim.claimNumber.replace('#', '')}`,
                                body: `نرفع لسعادتكم مستخلص الأعمال رقم (${claim.claimNumber}) الخاص بمشروع "${claim.projectName}" بمبلغ صافي قدره (${formatFullCurrency(claim.amount, country)})، وبإجمالي شامل ضريبة القيمة المضافة (${country.vatRate}%) قدره (${formatFullCurrency(gross, country)}).\n\nتاريخ الاستحقاق المجدول: ${claim.dueDate}.\nتمت مراجعة الكميات والمطابقة الهندسية وفق ${country.buildingCode}.`,
                              })
                            }
                            aria-label={`طباعة شهادة مستخلص ${claim.claimNumber}`}
                            title="إصدار شهادة المستخلص على الترويسة الرسمية"
                            className="p-1.5 rounded-lg text-pine hover:bg-pine-tint"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}
                        {permissions.canApproveClaims && (
                          <button
                            type="button"
                            onClick={() => void onDeleteClaim(claim.id)}
                            aria-label={`حذف مستخلص ${claim.claimNumber}`}
                            className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredClaims.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد مستخلصات مسجلة حتى الآن.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'hse' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">المشروع</th>
                <th className="py-3 px-4 font-semibold">مراقب السلامة</th>
                <th className="py-3 px-4 font-semibold">التاريخ</th>
                <th className="py-3 px-4 font-semibold">ملخص التفتيش</th>
                <th className="py-3 px-4 font-semibold">التقييم</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredHse.map((log) => (
                <tr key={log.id} className="hover:bg-ivory-card/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-ink-dark">{log.projectName}</td>
                  <td className="py-3 px-4 text-ink-mid">{log.inspector}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-soft">{log.date}</td>
                  <td className="py-3 px-4 text-xs text-ink-dark max-w-md">{log.summary}</td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`تقييم فحص ${log.projectName}`}
                      disabled={!permissions.canManageHse}
                      value={log.status}
                      onChange={(e) => void onUpdateHseStatus(log.id, e.target.value as HseStatus, log.summary)}
                      className="px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark disabled:opacity-60"
                    >
                      <option value="pass">{HSE_STATUS_LABELS.pass}</option>
                      <option value="observation">{HSE_STATUS_LABELS.observation}</option>
                      <option value="hazard">{HSE_STATUS_LABELS.hazard}</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1">
                      {permissions.allowedLetterTypes.includes('hse_compliance') && (
                        <button
                          type="button"
                          onClick={() =>
                            onPrintLetter({
                              type: 'hse_compliance',
                              recipient: `السادة / إدارة الجودة والسلامة — ${log.projectName}`,
                              subject: `شهادة مطابقة وسلامة ميدانية (HSE) — ${log.projectName}`,
                              refNumber: `HSE-${country.code}-${log.date.replace(/-/g, '')}`,
                              body: `نشهد بأن موقع مشروع "${log.projectName}" خضع للفحص الميداني بتاريخ ${log.date} بإشراف (${log.inspector}) وفق اشتراطات ${country.buildingCode}.\n\nنتيجة التقييم: ${HSE_STATUS_LABELS[log.status]}.\nملخص الفحص: ${log.summary}`,
                            })
                          }
                          aria-label={`طباعة شهادة سلامة ${log.projectName}`}
                          title="إصدار شهادة سلامة على الترويسة الرسمية"
                          className="p-1.5 rounded-lg text-pine hover:bg-pine-tint"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                      {permissions.canManageHse && (
                        <button
                          type="button"
                          onClick={() => void onDeleteHseLog(log.id)}
                          aria-label={`حذف سجل ${log.projectName}`}
                          className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredHse.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد تقارير جودة وسلامة مسجلة حتى الآن.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
