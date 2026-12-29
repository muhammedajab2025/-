import {
  AlertTriangle,
  Building2,
  Calendar,
  FolderOpen,
  Plus,
  ShieldCheck,
  Tags,
  Trash2,
} from 'lucide-react';
import {
  BackupMeta,
  CompanyProfile,
  ScopeId,
  TenderProject,
} from '../types/domain';
import { PROJECT_TYPE_LABELS, SCOPE_LABELS } from '../domain/catalog';
import { computeProjectProgress, computeProjectTotals, formatCurrency } from '../domain/progress';
import {
  computeProjectMissingItems,
  getSubmissionAlert,
  shouldRemindBackup,
} from '../domain/reference';
import { ProgressRing } from './ProgressRing';

interface ProjectsHubProps {
  projects: TenderProject[];
  companyProfile: CompanyProfile | null;
  backupMeta: BackupMeta;
  onOpenProject: (projectId: string) => void;
  onNewProject: () => void;
  onDeleteProject: (project: TenderProject) => void;
  onOpenCompanyProfile: () => void;
  onOpenBackupModal: () => void;
  onOpenPriceCatalog: () => void;
  onSnoozeBackup: () => void;
  onDeleteAllPreview: () => void;
  onAddPreviewProjects: () => void;
}

function formatLastBackupShort(iso: string | null): string {
  if (!iso) return 'لم تُصدَّر نسخة بعد';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ar-AE', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ProjectsHub({
  projects,
  companyProfile,
  backupMeta,
  onOpenProject,
  onNewProject,
  onDeleteProject,
  onOpenCompanyProfile,
  onOpenBackupModal,
  onOpenPriceCatalog,
  onSnoozeBackup,
}: ProjectsHubProps) {
  const hasData = projects.length > 0 || Boolean(companyProfile);
  const backupReminder = shouldRemindBackup(backupMeta, hasData);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Backup 7-day reminder banner */}
      {backupReminder.remind && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E9CFA3] bg-[#FCF6EA] px-5 py-3.5 text-sm text-[#7D4A0A]">
          <div className="flex items-center gap-2.5 min-w-0">
            <AlertTriangle className="h-5 w-5 shrink-0 text-[#A86512]" />
            <span>{backupReminder.reason}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenBackupModal}
              className="min-h-[38px] rounded-xl bg-[#A86512] px-3.5 text-xs font-medium text-[#FEFEFC] hover:bg-[#8E540E] cursor-pointer"
            >
              تصدير الآن
            </button>
            <button
              type="button"
              onClick={onSnoozeBackup}
              className="min-h-[38px] rounded-xl border border-[#E9CFA3] bg-[#FEFEFC] px-3 text-xs font-medium text-[#7D4A0A] hover:bg-[#F7E8CC] cursor-pointer"
            >
              تذكير لاحقاً
            </button>
          </div>
        </div>
      )}

      {/* Hub Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1F2328] tracking-tight">
            إدارة المناقصات
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C636B]">
            <button
              type="button"
              onClick={onOpenCompanyProfile}
              className="inline-flex items-center gap-2 hover:text-[#1F2328] transition-colors cursor-pointer"
            >
              {companyProfile?.logoDataUrl ? (
                <img
                  src={companyProfile.logoDataUrl}
                  alt="شعار الشركة"
                  className="h-5 w-5 rounded object-contain border border-[#EBEBE8] bg-[#FEFEFC]"
                />
              ) : (
                <Building2 className="h-4 w-4 text-[#2F5D62]" />
              )}
              <span>
                {companyProfile ? (
                  <>
                    {companyProfile.companyName} (
                    <span dir="ltr" className="inline-block font-mono font-semibold text-[#2F5D62]">
                      {companyProfile.companyCode}
                    </span>
                    )
                  </>
                ) : (
                  'إعداد ملف الشركة (الاختصار والشعار)'
                )}
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenBackupModal}
              className="inline-flex items-center gap-1.5 hover:text-[#1F2328] transition-colors cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-[#5C636B]" />
              <span>آخر نسخة احتياطية: {formatLastBackupShort(backupMeta.lastBackupAt)}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenPriceCatalog}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-sm font-medium text-[#1F2328] hover:border-[#2F5D62] hover:bg-[#EAF2F2]/40 transition-colors cursor-pointer shrink-0"
        >
          <Tags className="h-4 w-4 text-[#2F5D62]" />
          دليل أسعار السوق
        </button>
      </div>

      {/* Empty state */}
      {projects.length === 0 ? (
        <div className="rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] px-6 py-16 text-center shadow-soft">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F3F3F1] text-[#5C636B]">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[#1F2328]">لا توجد مناقصات مسجلة بعد</h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              إنشاء أول مناقصة
            </button>
            {!companyProfile && (
              <button
                type="button"
                onClick={onOpenCompanyProfile}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
              >
                <Building2 className="h-4 w-4 text-[#2F5D62]" />
                إعداد ملف الشركة أولاً
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const progress = computeProjectProgress(
              project.scopes,
              project.items,
              project.projectType
            );
            const totals = computeProjectTotals(project);
            const alert = getSubmissionAlert(project.submissionDate);
            const missing = computeProjectMissingItems(project);
            const activeScopes = (Object.keys(project.scopes) as ScopeId[])
              .filter((s) => project.scopes[s]?.active)
              .map((s) => SCOPE_LABELS[s]);
            const locSummary = [project.locationFields.emirate, project.locationFields.area]
              .filter(Boolean)
              .join(' — ');

            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-5 shadow-soft transition hover:border-[#D9D9D4]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          dir="ltr"
                          className="inline-block font-mono text-xs font-semibold text-[#2F5D62]"
                        >
                          {project.reference || '—'}
                        </span>
                        <span className="text-[#D9D9D4]">|</span>
                        <span className="text-xs text-[#5C636B]">
                          {PROJECT_TYPE_LABELS[project.projectType]}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProject(project.id)}
                        className="mt-1 block text-right text-base font-semibold text-[#1F2328] hover:text-[#2F5D62] transition-colors cursor-pointer"
                      >
                        {project.name}
                      </button>
                      {(project.client || locSummary) && (
                        <p className="mt-0.5 text-xs text-[#5C636B] truncate">
                          {[project.client, locSummary].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>

                    <ProgressRing progress={progress} size={54} strokeWidth={5.5} />
                  </div>

                  <div className="text-xs text-[#5C636B]">
                    <span className="text-[#788088]">النطاقات: </span>
                    <span className="text-[#1F2328] font-medium">
                      {activeScopes.join(' · ')}
                    </span>
                  </div>

                  {/* Deadline & Missing info */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                    {project.submissionDate && (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          alert.level === 'urgent' || alert.level === 'overdue'
                            ? 'text-[#B43E3E]'
                            : alert.level === 'warning'
                            ? 'text-[#A86512]'
                            : 'text-[#5C636B]'
                        }`}
                      >
                        {alert.level !== 'none' ? (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        ) : (
                          <Calendar className="h-3.5 w-3.5 shrink-0" />
                        )}
                        {alert.label}
                      </span>
                    )}
                    {missing.length > 0 && (
                      <span className="text-[#788088]">
                        معطيات ناقصة: <strong className="tabular-nums text-[#5C636B]">{missing.length}</strong>
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#EBEBE8] pt-3.5">
                  <div className="text-xs text-[#5C636B]">
                    الإجمالي:{' '}
                    <strong className="text-sm font-semibold tabular-nums text-[#1F2328]">
                      {formatCurrency(totals.grandTotal)}
                    </strong>
                    {totals.unpricedItemsCount > 0 && (
                      <span className="mr-2 text-[#B43E3E] tabular-nums">
                        ({totals.unpricedItemsCount} غير مسعّر)
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project)}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] transition-colors cursor-pointer"
                      aria-label={`حذف ${project.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenProject(project.id)}
                      className="min-h-[38px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-xs font-medium text-[#1F2328] hover:bg-[#F3F3F1] transition-colors cursor-pointer"
                    >
                      فتح المناقصة
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
