import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calculator,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { BoqItem, ScopeId, TenderProject } from '../types/domain';
import { ITEM_STATUS_META, SCOPE_LABELS, getUnitLabel } from '../domain/catalog';
import {
  getAllItemsForProjectTree,
  getSectionDefinitionForProject,
  getVisibleSubsectionsForSection,
  getVisibleTreeItemsForSubsection,
  type TreeItemDefinition,
  type TreeSubsectionDefinition,
} from '../domain/trees';
import {
  GENERAL_SITE_BUILDING_ID,
  shouldShowBuildingTabs,
} from '../domain/buildings';
import { getItemById } from '../domain/items/registry';
import type { ItemDefinition } from '../domain/items/types';
import {
  computeBuildingProgress,
  computeSectionProgress,
  formatItemQuantityDisplay,
  resolveItemNotes,
  splitFormulaParts,
} from '../domain/progress';
import { ProgressRing } from './ProgressRing';

interface SectionWorkspaceProps {
  project: TenderProject;
  scopeId: ScopeId;
  sectionId: string;
  activeSubsectionId?: string | null;
  onSelectSubsection?: (subsectionId: string) => void;
  onToggleApplicable: (scopeId: ScopeId, sectionId: string, applicable: boolean) => void;
  onToggleSubsectionApplicable: (
    scopeId: ScopeId,
    sectionId: string,
    subsectionId: string,
    applicable: boolean
  ) => void;
  onToggleItemApplicable: (
    scopeId: ScopeId,
    sectionId: string,
    catalogItemId: string,
    applicable: boolean
  ) => void;
  onAddItem: (buildingId?: string, subsectionId?: string) => void;
  onEditCatalogItem: (catalogItem: TreeItemDefinition, buildingId: string) => void;
  onEditItem: (item: BoqItem) => void;
  onDeleteItem: (item: BoqItem) => void;
  onUpdateItemNotes: (itemId: string, notes: string) => Promise<void>;
  onUpdateCatalogItemNotes: (
    catalogItem: TreeItemDefinition,
    buildingId: string,
    notes: string
  ) => Promise<void>;
  onOpenCalculator: (
    itemDef: ItemDefinition,
    existingItem: BoqItem | null,
    buildingId: string
  ) => void;
}

function formatItemCountLabel(count: number): string {
  if (count === 0) return '0 بنود';
  if (count === 1) return '1 بند';
  if (count === 2) return 'بندان';
  if (count <= 10) return `${count} بنود`;
  return `${count} بنداً`;
}

function findMatchedSavedItem(
  savedItems: ReadonlyArray<BoqItem>,
  catalogItem: TreeItemDefinition
): BoqItem | undefined {
  return (
    savedItems.find((i) => i.catalogItemId === catalogItem.id) ??
    savedItems.find((i) => !i.catalogItemId && i.code === catalogItem.code)
  );
}

function getSubsectionBadge(
  savedItems: ReadonlyArray<BoqItem>,
  catalogItems: ReadonlyArray<TreeItemDefinition>,
  itemApplicableMap: Readonly<Record<string, boolean>>,
  isApplicable: boolean
): { label: string; toneClass: string } {
  if (!isApplicable) {
    return {
      label: 'لا ينطبق',
      toneClass: 'text-[#788088]',
    };
  }
  const matchedIds = new Set<string>();
  let unpricedCount = 0;
  let completedCount = 0;
  let activeCatalogCount = 0;

  for (const cat of catalogItems) {
    const matched = findMatchedSavedItem(savedItems, cat);
    if (matched) matchedIds.add(matched.id);
    const catApp = itemApplicableMap[cat.id] !== false && matched?.status !== 'not_applicable';
    if (!catApp) continue;
    activeCatalogCount++;
    if (matched?.status === 'unpriced') unpricedCount++;
    if (matched && (matched.status === 'measured' || matched.status === 'assumed')) {
      completedCount++;
    }
  }

  const manualItems = savedItems.filter((i) => !matchedIds.has(i.id));
  const activeManualItems = manualItems.filter((i) => i.status !== 'not_applicable');
  unpricedCount += activeManualItems.filter((i) => i.status === 'unpriced').length;
  completedCount += activeManualItems.filter(
    (i) => i.status === 'measured' || i.status === 'assumed'
  ).length;

  const totalVisible = catalogItems.length + manualItems.length;
  const totalActive = activeCatalogCount + activeManualItems.length;

  if (totalVisible === 0) {
    return { label: '0 بنود', toneClass: 'text-[#788088]' };
  }
  if (unpricedCount > 0) {
    return { label: `غير مسعّر (${unpricedCount})`, toneClass: 'text-[#B43E3E]' };
  }
  if (totalActive > 0 && completedCount === totalActive) {
    return { label: 'مكتمل', toneClass: 'text-[#2B6E52]' };
  }
  return {
    label: formatItemCountLabel(totalVisible),
    toneClass: 'text-[#2F5D62]',
  };
}

export function SectionWorkspace({
  project,
  scopeId,
  sectionId,
  activeSubsectionId = null,
  onSelectSubsection,
  onToggleApplicable,
  onToggleSubsectionApplicable,
  onToggleItemApplicable,
  onAddItem,
  onEditCatalogItem,
  onEditItem,
  onDeleteItem,
  onUpdateItemNotes,
  onUpdateCatalogItemNotes,
  onOpenCalculator,
}: SectionWorkspaceProps) {
  const showBuildingTabs = shouldShowBuildingTabs(project);
  const [activeBuildingId, setActiveBuildingId] = useState<string>(
    GENERAL_SITE_BUILDING_ID
  );
  const [internalSubsectionId, setInternalSubsectionId] = useState<string | null>(
    activeSubsectionId
  );
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const section = getSectionDefinitionForProject(
    scopeId,
    project.projectType,
    sectionId
  );

  const allTreeItems = useMemo(
    () => getAllItemsForProjectTree(scopeId, project.projectType),
    [scopeId, project.projectType]
  );

  const subsections = useMemo(() => {
    if (!section) return [];
    return getVisibleSubsectionsForSection(section, project);
  }, [section, project]);
  const hasSubsections = subsections.length > 0;

  // Keep building tab valid when project changes
  useEffect(() => {
    if (!showBuildingTabs) {
      setActiveBuildingId(GENERAL_SITE_BUILDING_ID);
      return;
    }
    const validIds = new Set([
      GENERAL_SITE_BUILDING_ID,
      ...(project.buildings ?? []).map((b) => b.id),
    ]);
    if (!validIds.has(activeBuildingId)) {
      setActiveBuildingId(GENERAL_SITE_BUILDING_ID);
    }
  }, [showBuildingTabs, project.buildings, activeBuildingId]);

  // Keep active subsection synced with props and valid for current visible subsections
  const resolvedSubsectionId = useMemo(() => {
    if (!hasSubsections) return null;
    const candidate = activeSubsectionId ?? internalSubsectionId;
    if (candidate && subsections.some((s) => s.id === candidate)) {
      return candidate;
    }
    return subsections[0].id;
  }, [hasSubsections, activeSubsectionId, internalSubsectionId, subsections]);

  useEffect(() => {
    setInternalSubsectionId(activeSubsectionId);
    setEditingNoteKey(null);
  }, [sectionId, activeSubsectionId]);

  const selectSubsection = (subId: string) => {
    setInternalSubsectionId(subId);
    setEditingNoteKey(null);
    onSelectSubsection?.(subId);
  };

  const groupedSubsections = useMemo(() => {
    const hasGroups = subsections.some((s) => Boolean(s.group));
    if (!hasGroups) {
      return [{ label: null as string | null, items: subsections }];
    }
    const groups: Array<{ label: string | null; items: TreeSubsectionDefinition[] }> = [];
    for (const sub of subsections) {
      const label = sub.group ?? 'أخرى';
      const existing = groups.find((g) => g.label === label);
      if (existing) existing.items.push(sub);
      else groups.push({ label, items: [sub] });
    }
    return groups;
  }, [subsections]);

  if (!section) return null;

  const secConfig = project.scopes[scopeId]?.sectionConfigs[sectionId];
  const sectionApplicable = secConfig ? secConfig.applicable : true;
  const subApplicableMap = secConfig?.subsectionApplicable ?? {};
  const itemApplicableMap = secConfig?.itemApplicable ?? {};
  const isSubsectionApplicable = (subId: string) => subApplicableMap[subId] !== false;
  const isCatalogItemApplicable = (catId: string) => itemApplicableMap[catId] !== false;

  const allSectionItems = project.items.filter(
    (i) => i.scopeId === scopeId && i.sectionId === sectionId
  );
  const buildingScopedItems = showBuildingTabs
    ? allSectionItems.filter(
        (i) => (i.buildingId || GENERAL_SITE_BUILDING_ID) === activeBuildingId
      )
    : allSectionItems;

  const effectiveProgressItems = sectionApplicable
    ? buildingScopedItems.map((it) => {
        const subOff = Boolean(it.subsectionId && !isSubsectionApplicable(it.subsectionId));
        const catOff = Boolean(it.catalogItemId && !isCatalogItemApplicable(it.catalogItemId));
        return subOff || catOff ? { ...it, status: 'not_applicable' as const } : it;
      })
    : buildingScopedItems;
  const sectionProgress = computeSectionProgress(
    effectiveProgressItems,
    sectionApplicable
  );

  const activeSubsection: TreeSubsectionDefinition | null =
    hasSubsections && resolvedSubsectionId
      ? subsections.find((s) => s.id === resolvedSubsectionId) ?? subsections[0]
      : null;

  const activeSubIsApplicable = activeSubsection
    ? isSubsectionApplicable(activeSubsection.id)
    : true;

  const activeSavedItems = hasSubsections && activeSubsection
    ? buildingScopedItems.filter((i) => i.subsectionId === activeSubsection.id)
    : buildingScopedItems;

  const activeCatalogItems = activeSubsection
    ? getVisibleTreeItemsForSubsection(
        allTreeItems,
        sectionId,
        activeSubsection.id,
        project
      )
    : [];

  // Match catalog definitions with any saved BoqItem record (non-destructive)
  const matchedSavedIds = new Set<string>();
  const catalogRows = activeCatalogItems.map((cat) => {
    const matched = findMatchedSavedItem(activeSavedItems, cat);
    if (matched) matchedSavedIds.add(matched.id);
    return { cat, saved: matched ?? null };
  });

  // Extra manually added rows (not linked to any visible catalog definition)
  const manualRows = activeSavedItems.filter((i) => !matchedSavedIds.has(i.id));

  const currentBuildingId = showBuildingTabs
    ? activeBuildingId
    : GENERAL_SITE_BUILDING_ID;

  const handleSaveExistingNote = async (itemId: string) => {
    setSavingNote(true);
    try {
      await onUpdateItemNotes(itemId, noteDraft);
      setEditingNoteKey(null);
    } finally {
      setSavingNote(false);
    }
  };

  const handleSaveCatalogNote = async (cat: TreeItemDefinition) => {
    setSavingNote(true);
    try {
      await onUpdateCatalogItemNotes(cat, currentBuildingId, noteDraft);
      setEditingNoteKey(null);
    } finally {
      setSavingNote(false);
    }
  };

  const renderSubsectionCard = (sub: TreeSubsectionDefinition) => {
    const selected = activeSubsection?.id === sub.id;
    const subApplicable = isSubsectionApplicable(sub.id);
    const subSavedItems = buildingScopedItems.filter((i) => i.subsectionId === sub.id);
    const subCatalogItems = getVisibleTreeItemsForSubsection(
      allTreeItems,
      sectionId,
      sub.id,
      project
    );
    const badge = getSubsectionBadge(
      subSavedItems,
      subCatalogItems,
      itemApplicableMap,
      subApplicable
    );

    return (
      <div
        key={sub.id}
        className={`flex flex-col justify-between rounded-xl border p-2.5 transition-colors ${
          selected
            ? 'border-[#2F5D62] bg-[#EAF2F2]/75 ring-1 ring-[#2F5D62]/30'
            : !subApplicable
            ? 'border-dashed border-[#D9D9D4] bg-[#F3F3F1] opacity-75'
            : 'border-[#EBEBE8] bg-[#FEFEFC] hover:border-[#2F5D62]/45 hover:bg-[#F7F7F4]/70'
        }`}
      >
        <button
          type="button"
          onClick={() => selectSubsection(sub.id)}
          className="w-full text-right cursor-pointer focus:outline-none"
        >
          <div className="flex items-start justify-between gap-2">
            <span
              dir="ltr"
              className="font-mono text-[11px] font-semibold text-[#2F5D62] tabular-nums shrink-0"
            >
              {String(sub.order).padStart(2, '0')}
            </span>
            <span className={`text-[11px] font-medium whitespace-nowrap ${badge.toneClass}`}>
              {badge.label}
            </span>
          </div>
          <div
            className={`mt-1 text-xs font-semibold leading-snug ${
              !subApplicable ? 'text-[#788088] line-through' : 'text-[#1F2328]'
            }`}
          >
            {sub.title}
          </div>
        </button>

        <div className="mt-2 flex items-center justify-end border-t border-[#EBEBE8]/80 pt-1.5">
          <button
            type="button"
            disabled={!sectionApplicable}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSubsectionApplicable(scopeId, sectionId, sub.id, !subApplicable);
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium transition-colors cursor-pointer disabled:opacity-40 ${
              subApplicable
                ? 'text-[#5C636B] hover:bg-[#EBEBE8] hover:text-[#1F2328]'
                : 'text-[#2F5D62] hover:bg-[#EAF2F2]'
            }`}
            title={subApplicable ? 'تحديد كـ لا ينطبق' : 'إرجاع القسم الفرعي'}
          >
            {subApplicable ? (
              <>
                <Ban className="h-3 w-3" />
                <span>لا ينطبق</span>
              </>
            ) : (
              <>
                <RotateCcw className="h-3 w-3" />
                <span>إرجاع</span>
              </>
            )}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Multi-building tabs + «الموقع العام» */}
      {showBuildingTabs && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(project.buildings ?? []).map((b) => {
            const selected = activeBuildingId === b.id;
            const bp = computeBuildingProgress(allSectionItems, b.id);
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBuildingId(b.id)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer ${
                  selected
                    ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                    : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
                }`}
              >
                <span>{b.name}</span>
                <span dir="ltr" className="font-mono text-[11px] opacity-80">
                  {bp.percentComplete}%
                </span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setActiveBuildingId(GENERAL_SITE_BUILDING_ID)}
            className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition cursor-pointer ${
              activeBuildingId === GENERAL_SITE_BUILDING_ID
                ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
            }`}
          >
            <span>الموقع العام</span>
            <span dir="ltr" className="font-mono text-[11px] opacity-80">
              {computeBuildingProgress(allSectionItems, GENERAL_SITE_BUILDING_ID).percentComplete}%
            </span>
          </button>
        </div>
      )}

      <section className="rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-soft overflow-hidden">
        {/* Section Header */}
        <div className="border-b border-[#EBEBE8] p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C636B]">
                <span className="font-medium text-[#2F5D62]">{SCOPE_LABELS[scopeId]}</span>
                <span>/</span>
                <span dir="ltr" className="font-mono tabular-nums">
                  {String(section.order).padStart(2, '0')}
                </span>
              </div>
              <h2 className="mt-1 text-lg font-semibold text-[#1F2328]">{section.title}</h2>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <ProgressRing
                progress={sectionProgress}
                size={60}
                strokeWidth={5.5}
                showLegend={false}
              />
              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#5C636B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sectionApplicable}
                    onChange={(e) =>
                      onToggleApplicable(scopeId, sectionId, e.target.checked)
                    }
                    className="h-4 w-4 accent-[#2F5D62]"
                  />
                  <span>
                    {sectionApplicable ? 'القسم مشمول بالمشروع' : 'القسم مستبعد (لا ينطبق)'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => onAddItem(currentBuildingId, activeSubsection?.id)}
                  disabled={!sectionApplicable || !activeSubIsApplicable}
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#2F5D62] px-4 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  إضافة بند يدوي
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Fixed Small Subsection Cards at the TOP (NO sidebar) */}
        {hasSubsections && (
          <div className="border-b border-[#EBEBE8] bg-[#F7F7F4] p-4 space-y-4">
            {groupedSubsections.map((group) => (
              <div key={group.label ?? 'default'} className="space-y-2">
                {group.label && (
                  <h3 className="text-xs font-semibold text-[#2F5D62] px-0.5">
                    {group.label}
                  </h3>
                )}
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
                  {group.items.map(renderSubsectionCard)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Subsection Title Strip */}
        {activeSubsection && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBE8] px-5 py-3 bg-[#FEFEFC]">
            <div className="flex items-center gap-2.5">
              <span
                dir="ltr"
                className="font-mono text-xs font-semibold text-[#2F5D62] tabular-nums"
              >
                {String(activeSubsection.order).padStart(2, '0')}
              </span>
              <h3 className="text-sm font-semibold text-[#1F2328]">
                {activeSubsection.title}
              </h3>
              {activeSubsection.group && (
                <span className="rounded-md bg-[#F3F3F1] px-2 py-0.5 text-[11px] font-medium text-[#5C636B]">
                  {activeSubsection.group}
                </span>
              )}
              {!activeSubIsApplicable && (
                <span className="rounded-md bg-[#EFEFEC] px-2 py-0.5 text-[11px] font-medium text-[#788088]">
                  لا ينطبق
                </span>
              )}
            </div>

            {sectionApplicable && (
              <button
                type="button"
                onClick={() =>
                  onToggleSubsectionApplicable(
                    scopeId,
                    sectionId,
                    activeSubsection.id,
                    !activeSubIsApplicable
                  )
                }
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
              >
                {activeSubIsApplicable ? (
                  <>
                    <Ban className="h-3.5 w-3.5" />
                    <span>تحديد كـ لا ينطبق</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="h-3.5 w-3.5 text-[#2F5D62]" />
                    <span className="text-[#2F5D62]">إرجاع</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* Items Table — Exact 7 columns: الرمز | البند | الوحدة | الكمية | الحالة | الملاحظة | الإجراءات */}
        {!sectionApplicable ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-medium text-[#1F2328]">
              هذا القسم مستبعد (لا ينطبق).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-right text-sm">
              <thead>
                <tr className="border-b border-[#EBEBE8] bg-[#F7F7F4] text-xs font-medium text-[#5C636B]">
                  <th className="px-4 py-3 whitespace-nowrap w-24">الرمز</th>
                  <th className="px-4 py-3">البند</th>
                  <th className="px-4 py-3 whitespace-nowrap w-24">الوحدة</th>
                  <th className="px-4 py-3 whitespace-nowrap w-28">الكمية</th>
                  <th className="px-4 py-3 whitespace-nowrap w-36">الحالة</th>
                  <th className="px-4 py-3 min-w-[220px]">الملاحظة</th>
                  <th className="px-4 py-3 whitespace-nowrap text-center w-32">
                    الإجراءات
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBE8]">
                {catalogRows.length === 0 && manualRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-sm text-[#5C636B]"
                    >
                      {!activeSubIsApplicable
                        ? 'هذا القسم الفرعي محدد كـ «لا ينطبق».'
                        : 'لا توجد بنود.'}
                    </td>
                  </tr>
                ) : (
                  <>
                    {/* Catalog items (independent files per item) */}
                    {catalogRows.map(({ cat, saved }) => {
                      const catApplicable = isCatalogItemApplicable(cat.id);
                      const effectiveDisabled =
                        !activeSubIsApplicable ||
                        !catApplicable ||
                        saved?.status === 'not_applicable';
                      const effectiveStatus = effectiveDisabled
                        ? 'not_applicable'
                        : saved?.status ?? 'not_started';
                      const statusMeta = ITEM_STATUS_META[effectiveStatus];
                      const noteKey = `cat:${cat.id}`;
                      const isEditingNote = editingNoteKey === noteKey;
                      const noteText = saved ? resolveItemNotes(saved) : '';
                      const calcDef =
                        cat.hasCalculator ? getItemById(saved?.calculatorId ?? cat.id) : undefined;
                      const formulaParts = saved ? splitFormulaParts(saved.formulaText) : null;

                      return (
                        <tr
                          key={noteKey}
                          className={`align-top hover:bg-[#F7F7F4]/60 ${
                            effectiveDisabled ? 'bg-[#F7F7F4]/50 opacity-70' : ''
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              dir="ltr"
                              className="inline-block font-mono text-xs text-[#5C636B]"
                            >
                              {saved?.code || cat.code}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div
                              className={`font-medium break-words ${
                                effectiveDisabled
                                  ? 'text-[#788088] line-through'
                                  : 'text-[#1F2328]'
                              }`}
                            >
                              {saved?.description || cat.title}
                            </div>
                            {saved?.location && (
                              <div className="mt-0.5 text-xs text-[#788088]">
                                {saved.location}
                              </div>
                            )}
                            {saved?.formulaText && formulaParts && (
                              <div
                                dir="ltr"
                                className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[11px] text-[#788088]"
                              >
                                <span className="font-mono tabular-nums">
                                  {formulaParts.expr}
                                </span>
                                {formulaParts.unit && <span dir="rtl">{formulaParts.unit}</span>}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-[#5C636B]">
                            {getUnitLabel(saved?.unit ?? cat.unit)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#1F2328]">
                            {saved && !effectiveDisabled
                              ? saved.status === 'unpriced' &&
                                saved.unit === 'ls' &&
                                saved.quantity === 1
                                ? `1.00 ${getUnitLabel(saved.unit)}`
                                : formatItemQuantityDisplay(saved)
                              : <span className="text-[#788088]">—</span>}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-medium"
                              style={{ color: statusMeta.color }}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: statusMeta.color }}
                              />
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-top">
                            {isEditingNote ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={2}
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  className="w-full rounded-lg border border-[#2F5D62] bg-[#FEFEFC] px-2.5 py-1.5 text-xs text-[#1F2328] focus:outline-none"
                                  autoFocus
                                />
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={savingNote}
                                    onClick={() =>
                                      saved
                                        ? handleSaveExistingNote(saved.id)
                                        : handleSaveCatalogNote(cat)
                                    }
                                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[#2F5D62] px-2.5 text-[11px] font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="h-3 w-3" />
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteKey(null)}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-[11px] font-medium text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
                                  >
                                    <X className="h-3 w-3" />
                                    إلغاء
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteKey(noteKey);
                                  setNoteDraft(noteText);
                                }}
                                className="group w-full text-right text-xs leading-relaxed text-[#5C636B] whitespace-pre-wrap break-words hover:text-[#1F2328] cursor-pointer rounded-md p-1 -m-1 hover:bg-[#F3F3F1]"
                                title="تعديل الملاحظة"
                              >
                                {noteText ? (
                                  <span>{noteText}</span>
                                ) : (
                                  <span className="text-[#9BA2A9] group-hover:text-[#5C636B]">
                                    + إضافة ملاحظة
                                  </span>
                                )}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {calcDef && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCalculator(calcDef, saved, currentBuildingId)
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#2F5D62] hover:bg-[#EAF2F2] cursor-pointer"
                                  aria-label={`حاسبة ${cat.title}`}
                                  title="الحاسبة"
                                >
                                  <Calculator className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  saved
                                    ? onEditItem(saved)
                                    : onEditCatalogItem(cat, currentBuildingId)
                                }
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EBEBE8] hover:text-[#1F2328] cursor-pointer"
                                aria-label={`تعديل ${cat.title}`}
                                title="تعديل"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                disabled={!activeSubIsApplicable}
                                onClick={() =>
                                  onToggleItemApplicable(
                                    scopeId,
                                    sectionId,
                                    cat.id,
                                    !catApplicable
                                  )
                                }
                                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer disabled:opacity-35 ${
                                  catApplicable
                                    ? 'text-[#5C636B] hover:bg-[#EBEBE8] hover:text-[#1F2328]'
                                    : 'text-[#2F5D62] hover:bg-[#EAF2F2]'
                                }`}
                                aria-label={
                                  catApplicable
                                    ? `تحديد ${cat.title} كـ لا ينطبق`
                                    : `إرجاع ${cat.title}`
                                }
                                title={catApplicable ? 'لا ينطبق' : 'إرجاع'}
                              >
                                {catApplicable ? (
                                  <Ban className="h-4 w-4" />
                                ) : (
                                  <RotateCcw className="h-4 w-4" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {/* Manual / custom saved items */}
                    {manualRows.map((item) => {
                      const statusMeta = ITEM_STATUS_META[item.status];
                      const noteText = resolveItemNotes(item);
                      const noteKey = `item:${item.id}`;
                      const isEditingNote = editingNoteKey === noteKey;
                      const calcDef = getItemById(item.calculatorId);
                      const formulaParts = splitFormulaParts(item.formulaText);

                      return (
                        <tr
                          key={noteKey}
                          className={`align-top hover:bg-[#F7F7F4]/60 ${
                            item.status === 'not_applicable' || !activeSubIsApplicable
                              ? 'opacity-70'
                              : ''
                          }`}
                        >
                          <td className="px-4 py-3 whitespace-nowrap">
                            {item.code ? (
                              <span
                                dir="ltr"
                                className="inline-block font-mono text-xs text-[#5C636B]"
                              >
                                {item.code}
                              </span>
                            ) : (
                              <span className="text-[#788088]">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-[#1F2328] break-words">
                              {item.description}
                            </div>
                            {item.location && (
                              <div className="mt-0.5 text-xs text-[#788088]">
                                {item.location}
                              </div>
                            )}
                            {item.formulaText && (
                              <div
                                dir="ltr"
                                className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[11px] text-[#788088]"
                              >
                                <span className="font-mono tabular-nums">
                                  {formulaParts.expr}
                                </span>
                                {formulaParts.unit && <span dir="rtl">{formulaParts.unit}</span>}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-xs text-[#5C636B]">
                            {getUnitLabel(item.unit)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#1F2328]">
                            {formatItemQuantityDisplay(item)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span
                              className="inline-flex items-center gap-1.5 text-xs font-medium"
                              style={{ color: statusMeta.color }}
                            >
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: statusMeta.color }}
                              />
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3 align-top">
                            {isEditingNote ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={2}
                                  value={noteDraft}
                                  onChange={(e) => setNoteDraft(e.target.value)}
                                  className="w-full rounded-lg border border-[#2F5D62] bg-[#FEFEFC] px-2.5 py-1.5 text-xs text-[#1F2328] focus:outline-none"
                                  autoFocus
                                />
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={savingNote}
                                    onClick={() => handleSaveExistingNote(item.id)}
                                    className="inline-flex h-7 items-center gap-1 rounded-md bg-[#2F5D62] px-2.5 text-[11px] font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-50 cursor-pointer"
                                  >
                                    <Check className="h-3 w-3" />
                                    حفظ
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingNoteKey(null)}
                                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-[11px] font-medium text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
                                  >
                                    <X className="h-3 w-3" />
                                    إلغاء
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingNoteKey(noteKey);
                                  setNoteDraft(noteText);
                                }}
                                className="group w-full text-right text-xs leading-relaxed text-[#5C636B] whitespace-pre-wrap break-words hover:text-[#1F2328] cursor-pointer rounded-md p-1 -m-1 hover:bg-[#F3F3F1]"
                                title="تعديل الملاحظة"
                              >
                                {noteText ? (
                                  <span>{noteText}</span>
                                ) : (
                                  <span className="text-[#9BA2A9] group-hover:text-[#5C636B]">
                                    + إضافة ملاحظة
                                  </span>
                                )}
                              </button>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="flex items-center justify-center gap-1">
                              {calcDef && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenCalculator(
                                      calcDef,
                                      item,
                                      item.buildingId || GENERAL_SITE_BUILDING_ID
                                    )
                                  }
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#2F5D62] hover:bg-[#EAF2F2] cursor-pointer"
                                  aria-label={`حاسبة ${item.description}`}
                                  title="الحاسبة"
                                >
                                  <Calculator className="h-4 w-4" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onEditItem(item)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EBEBE8] hover:text-[#1F2328] cursor-pointer"
                                aria-label={`تعديل ${item.description}`}
                                title="تعديل"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteItem(item)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F8EAEA] hover:text-[#B43E3E] cursor-pointer"
                                aria-label={`حذف ${item.description}`}
                                title="حذف"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
