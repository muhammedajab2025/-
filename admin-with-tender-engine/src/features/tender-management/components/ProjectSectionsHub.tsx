import { useState } from 'react';
import { ChevronLeft, Eye, EyeOff, Layers } from 'lucide-react';
import { ScopeId, TenderProject } from '../types/domain';
import { SCOPE_LIST } from '../domain/catalog';
import { computeSectionProgress } from '../domain/progress';
import { getVisibleSectionsForScope } from '../domain/navigation';
import {
  getAllItemsForProjectTree,
  getVisibleSubsectionsForSection,
  getVisibleTreeItemsForSection,
} from '../domain/trees';
import { ProgressRing } from './ProgressRing';

interface ProjectSectionsHubProps {
  project: TenderProject;
  activeScopeId: ScopeId;
  onSelectScope: (scopeId: ScopeId) => void;
  onOpenSection: (scopeId: ScopeId, sectionId: string) => void;
}

export function ProjectSectionsHub({
  project,
  activeScopeId,
  onSelectScope,
  onOpenSection,
}: ProjectSectionsHubProps) {
  const [showExcluded, setShowExcluded] = useState(false);

  const activeScopes = SCOPE_LIST.filter((s) => project.scopes[s.id]?.active);
  const { visible, hidden, metaById } = getVisibleSectionsForScope(project, activeScopeId);
  const displayedSections = showExcluded ? [...visible, ...hidden] : visible;
  const allTreeItems = getAllItemsForProjectTree(activeScopeId, project.projectType);

  return (
    <section className="space-y-4">
      {/* Scope selector & header row (only when multi-scope or hidden sections exist) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {activeScopes.length > 1 ? (
            <div
              role="tablist"
              aria-label="نطاقات العمل"
              className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-1.5 shadow-soft"
            >
              {activeScopes.map((scope) => {
                const selected = scope.id === activeScopeId;
                return (
                  <button
                    key={scope.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onSelectScope(scope.id)}
                    className={`min-h-[38px] rounded-xl px-4 text-xs sm:text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      selected
                        ? 'bg-[#2F5D62] text-[#FEFEFC] shadow-sm'
                        : 'text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
                    }`}
                  >
                    {scope.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <h2 className="text-base font-semibold text-[#1F2328]">أقسام الحصر</h2>
          )}
        </div>

        {hidden.length > 0 && (
          <button
            type="button"
            onClick={() => setShowExcluded((v) => !v)}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-3 text-xs font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] transition-colors cursor-pointer"
          >
            {showExcluded ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>
              {showExcluded
                ? 'إخفاء الأقسام المستبعدة'
                : `عرض الأقسام المستبعدة (${hidden.length})`}
            </span>
          </button>
        )}
      </div>

      {/* Cards Grid — NO section sidebar */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {displayedSections.map((section) => {
          const isHidden = hidden.some((h) => h.id === section.id);
          const visMeta = metaById[section.id];
          const secCfg = project.scopes[activeScopeId]?.sectionConfigs[section.id];
          const applicable = secCfg ? secCfg.applicable : true;
          const items = project.items.filter(
            (i) => i.scopeId === activeScopeId && i.sectionId === section.id
          );
          const progress = computeSectionProgress(items, applicable);
          const visibleSubsections = getVisibleSubsectionsForSection(section, project);
          const visibleTreeItems = getVisibleTreeItemsForSection(section, allTreeItems, project);
          const hasSubsections = visibleSubsections.length > 0;

          return (
            <button
              key={`${activeScopeId}:${section.id}`}
              type="button"
              onClick={() => onOpenSection(activeScopeId, section.id)}
              className={`group flex h-full flex-col justify-between rounded-2xl border p-5 text-right shadow-soft transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2F5D62]/40 ${
                isHidden
                  ? 'border-dashed border-[#D9D9D4] bg-[#F7F7F4] opacity-80 hover:opacity-100'
                  : 'border-[#EBEBE8] bg-[#FEFEFC] hover:border-[#2F5D62]/45 hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      dir="ltr"
                      className="inline-block font-mono text-xs font-semibold text-[#2F5D62] tabular-nums"
                    >
                      {String(section.order).padStart(2, '0')}
                    </span>
                    {hasSubsections && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#EAF2F2] px-1.5 py-0.5 text-[10px] font-medium text-[#2F5D62]">
                        <Layers className="h-3 w-3" />
                        {visibleSubsections.length} فرعي
                      </span>
                    )}
                    {visibleTreeItems.length > 0 && (
                      <span className="inline-flex items-center rounded-md bg-[#F3F3F1] px-1.5 py-0.5 text-[10px] font-medium text-[#5C636B] tabular-nums">
                        {visibleTreeItems.length} بند
                      </span>
                    )}
                    {visMeta?.decisionStatusLabel && !isHidden && (
                      <span
                        className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                          visMeta.decisionStatusTone === 'unknown'
                            ? 'bg-[#FCF6EA] text-[#A86512]'
                            : 'bg-[#EFEFEC] text-[#5C636B]'
                        }`}
                      >
                        {visMeta.decisionStatusLabel}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-2 text-base font-semibold leading-snug text-[#1F2328] group-hover:text-[#2F5D62] transition-colors">
                    {section.title}
                  </h3>
                </div>

                <ProgressRing progress={progress} size={56} strokeWidth={5.5} />
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#EBEBE8] pt-3 w-full text-xs">
                <span
                  className={`font-medium tabular-nums ${
                    progress.unpriced > 0 ? 'text-[#B43E3E]' : 'text-[#5C636B]'
                  }`}
                >
                  غير مسعّر: <strong className="font-semibold">{progress.unpriced}</strong>
                </span>

                <span className="inline-flex items-center gap-1 text-[#788088] group-hover:text-[#2F5D62] transition-colors">
                  {isHidden ? (visMeta?.decisionStatusLabel || 'مستبعد') : 'فتح'}
                  <ChevronLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
