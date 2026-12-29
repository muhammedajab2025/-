import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, FileDown, Pencil, Plus, Search, X } from 'lucide-react';
import {
  BoqItem,
  CompanyProfile,
  ItemStatus,
  ScopeId,
  TenderProject,
} from '../types/domain';
import {
  ITEM_STATUS_META,
  SCOPE_LABELS,
  SCOPE_LIST,
  getUnitLabel,
} from '../domain/catalog';
import {
  getSectionDisplayTitle,
  getSectionsForProject,
} from '../domain/trees';
import {
  GENERAL_SITE_BUILDING_ID,
  getBuildingDisplayLabel,
  shouldShowBuildingTabs,
} from '../domain/buildings';
import {
  computeProjectTotals,
  formatCurrency,
  formatItemQuantityDisplay,
  formatItemTotalDisplay,
  formatNumber,
  resolveItemNotes,
  splitFormulaParts,
} from '../domain/progress';
import {
  BoqPrintDocument,
  formatDocumentDate,
  formatProjectLocation,
  renderCompanyContactParts,
} from './BoqPrintDocument';

interface BoqModalProps {
  open: boolean;
  project: TenderProject | null;
  companyProfile: CompanyProfile | null;
  onClose: () => void;
  onEditItem: (item: BoqItem) => void;
  onAddManualItem: () => void;
  onUpdateItemNotes: (itemId: string, notes: string) => Promise<void>;
  onBulkUpdateItemStatus: (
    updates: Array<{ itemId: string; status: ItemStatus }>
  ) => Promise<void>;
}

export function BoqModal({
  open,
  project,
  companyProfile,
  onClose,
  onEditItem,
  onAddManualItem,
  onUpdateItemNotes,
  onBulkUpdateItemStatus,
}: BoqModalProps) {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | ScopeId>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grouped' | 'per_building'>('grouped');
  const [expandedNotes, setExpandedNotes] = useState<Record<string, boolean>>({});
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [exportChecklistOpen, setExportChecklistOpen] = useState(false);
  const [pendingDecisions, setPendingDecisions] = useState<Record<string, 'calculate' | 'unpriced' | 'not_applicable'>>({});
  const [printSnapshotProject, setPrintSnapshotProject] = useState<TenderProject | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (exportChecklistOpen) setExportChecklistOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, exportChecklistOpen]);

  const activeScopes = useMemo(
    () => (project ? SCOPE_LIST.filter((s) => project.scopes[s.id]?.active) : []),
    [project]
  );

  const totals = useMemo(() => (project ? computeProjectTotals(project) : null), [project]);

  const hasMultipleBuildings = project ? shouldShowBuildingTabs(project) : false;

  const filteredItems = useMemo(() => {
    if (!project) return [];
    const q = search.trim().toLowerCase();
    const activeScopeSet = new Set(activeScopes.map((s) => s.id));
    return project.items.filter((item) => {
      if (!activeScopeSet.has(item.scopeId)) return false;
      if (scopeFilter !== 'all' && item.scopeId !== scopeFilter) return false;
      if (sectionFilter !== 'all' && item.sectionId !== sectionFilter) return false;
      if (!q) return true;
      return (
        item.description.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.location ?? '').toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [project, activeScopes, scopeFilter, sectionFilter, search]);

  const groupedByScope = useMemo(() => {
    return activeScopes
      .filter((s) => scopeFilter === 'all' || scopeFilter === s.id)
      .map((s) => ({
        key: s.id,
        title: SCOPE_LABELS[s.id],
        items: filteredItems.filter((i) => i.scopeId === s.id),
        subtotal: totals?.byScope.find((t) => t.scopeId === s.id)?.subtotal ?? 0,
      }));
  }, [activeScopes, scopeFilter, filteredItems, totals]);

  const groupedByBuilding = useMemo(() => {
    if (!project) return [];
    const groups: Array<{ key: string; title: string; items: BoqItem[]; subtotal: number }> = [];
    const buildingIds = [
      ...(project.buildings ?? []).map((b) => ({ id: b.id, label: b.name })),
      { id: GENERAL_SITE_BUILDING_ID, label: 'الموقع العام' },
    ];
    for (const bg of buildingIds) {
      const bItems = filteredItems.filter(
        (i) => (i.buildingId || GENERAL_SITE_BUILDING_ID) === bg.id
      );
      if (bItems.length === 0) continue;
      const subtotal = bItems.reduce((sum, item) => {
        if (item.status === 'unpriced' || item.status === 'not_applicable' || item.status === 'not_started') {
          return sum;
        }
        if (item.quantity === null || item.unitRate === null) return sum;
        return sum + item.quantity * item.unitRate;
      }, 0);
      groups.push({ key: bg.id, title: bg.label, items: bItems, subtotal });
    }
    return groups;
  }, [project, filteredItems]);

  if (!open || !project || !totals) return null;

  const availableSections =
    scopeFilter === 'all' ? [] : getSectionsForProject(scopeFilter, project.projectType);
  const activeScopeSet = new Set(activeScopes.map((s) => s.id));
  const notStartedItems = project.items.filter(
    (i) => activeScopeSet.has(i.scopeId) && i.status === 'not_started'
  );
  const noPriceItems = project.items.filter(
    (i) =>
      activeScopeSet.has(i.scopeId) &&
      (i.status === 'measured' || i.status === 'assumed') &&
      i.unitRate === null
  );

  const handleSaveNote = async (itemId: string) => {
    await onUpdateItemNotes(itemId, noteDraft);
    setEditingNoteId(null);
  };

  const triggerPdfPrint = (sourceProject: TenderProject) => {
    setPrintSnapshotProject(sourceProject);
    window.requestAnimationFrame(() => {
      window.setTimeout(() => {
        window.print();
        setPrintSnapshotProject(null);
      }, 60);
    });
  };

  const handleRequestExport = () => {
    if (notStartedItems.length > 0 || noPriceItems.length > 0) {
      const initial: Record<string, 'calculate' | 'unpriced' | 'not_applicable'> = {};
      for (const item of notStartedItems) {
        initial[item.id] = 'unpriced';
      }
      setPendingDecisions(initial);
      setExportChecklistOpen(true);
      return;
    }
    triggerPdfPrint(project);
  };

  const handleApplyChecklistAndExport = async () => {
    const firstToCalculate = notStartedItems.find(
      (i) => pendingDecisions[i.id] === 'calculate'
    );
    if (firstToCalculate) {
      setExportChecklistOpen(false);
      onEditItem(firstToCalculate);
      return;
    }
    const updates = notStartedItems
      .filter((i) => pendingDecisions[i.id] === 'unpriced' || pendingDecisions[i.id] === 'not_applicable')
      .map((i) => ({
        itemId: i.id,
        status: pendingDecisions[i.id] as ItemStatus,
      }));
    if (updates.length > 0) {
      await onBulkUpdateItemStatus(updates);
    }
    const updatedProject: TenderProject = {
      ...project,
      items: project.items.map((item) => {
        const hit = updates.find((u) => u.itemId === item.id);
        return hit ? { ...item, status: hit.status } : item;
      }),
    };
    setExportChecklistOpen(false);
    triggerPdfPrint(updatedProject);
  };

  const contactParts = renderCompanyContactParts(companyProfile);
  const locationText = formatProjectLocation(project);
  const docDate = formatDocumentDate(project);

  const activeGroups =
    viewMode === 'per_building' && hasMultipleBuildings
      ? groupedByBuilding
      : groupedByScope;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/45 p-1.5 sm:p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="boq-modal-title"
      onClick={onClose}
    >
      <div
        className="flex h-[96vh] w-full max-w-[98vw] flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBE8] px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="boq-modal-title" className="text-lg font-semibold text-[#1F2328]">
                جدول الكميات الموحد
              </h2>
              <span
                dir="ltr"
                className="inline-block rounded-md border border-[#EBEBE8] bg-[#F3F3F1] px-2 py-0.5 font-mono text-xs text-[#2F5D62]"
              >
                {project.reference}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#5C636B] truncate">{project.name}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onAddManualItem}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#2F5D62] px-3.5 text-xs sm:text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              إضافة بند يدوي
            </button>
            <button
              type="button"
              onClick={handleRequestExport}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-xs sm:text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
            >
              <FileDown className="h-4 w-4 text-[#2F5D62]" />
              تصدير PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-xs sm:text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
            >
              <X className="h-4 w-4" />
              إغلاق
            </button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="border-b border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative w-full max-w-lg">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#788088]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="بحث في جدول الكميات"
                className="w-full min-h-[40px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] pr-9 pl-3 text-sm text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            {hasMultipleBuildings && (
              <div className="inline-flex rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] p-0.5">
                <button
                  type="button"
                  aria-pressed={viewMode === 'grouped'}
                  onClick={() => setViewMode('grouped')}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition cursor-pointer ${
                    viewMode === 'grouped'
                      ? 'bg-[#2F5D62] text-[#FEFEFC]'
                      : 'text-[#5C636B] hover:text-[#1F2328]'
                  }`}
                >
                  مجمّع
                </button>
                <button
                  type="button"
                  aria-pressed={viewMode === 'per_building'}
                  onClick={() => setViewMode('per_building')}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-medium transition cursor-pointer ${
                    viewMode === 'per_building'
                      ? 'bg-[#2F5D62] text-[#FEFEFC]'
                      : 'text-[#5C636B] hover:text-[#1F2328]'
                  }`}
                >
                  مفصّل لكل مبنى
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setScopeFilter('all');
                setSectionFilter('all');
              }}
              className={`min-h-[36px] shrink-0 rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                scopeFilter === 'all'
                  ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                  : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
              }`}
            >
              كل النطاقات ({activeScopes.length})
            </button>
            {activeScopes.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setScopeFilter(s.id);
                  setSectionFilter('all');
                }}
                className={`min-h-[36px] shrink-0 rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                  scopeFilter === s.id
                    ? 'border-[#2F5D62] bg-[#2F5D62] text-[#FEFEFC]'
                    : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {availableSections.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSectionFilter('all')}
                className={`min-h-[32px] shrink-0 rounded-lg border px-2.5 text-[11px] font-medium cursor-pointer ${
                  sectionFilter === 'all'
                    ? 'border-[#1F2328] bg-[#1F2328] text-[#FEFEFC]'
                    : 'border-[#EBEBE8] bg-[#FEFEFC] text-[#5C636B]'
                }`}
              >
                كل الأقسام
              </button>
              {availableSections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setSectionFilter(sec.id)}
                  className={`min-h-[32px] shrink-0 rounded-lg border px-2.5 text-[11px] font-medium cursor-pointer ${
                    sectionFilter === sec.id
                      ? 'border-[#1F2328] bg-[#1F2328] text-[#FEFEFC]'
                      : 'border-[#EBEBE8] bg-[#FEFEFC] text-[#5C636B]'
                  }`}
                >
                  {sec.title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Table Body (Formatted as Consultant Document) */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Consultant Document Header */}
          <div className="rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EBEBE8] pb-3">
              <div className="flex items-center gap-3 min-w-0">
                {companyProfile?.logoDataUrl && (
                  <img
                    src={companyProfile.logoDataUrl}
                    alt="شعار الشركة"
                    className="h-12 w-12 shrink-0 rounded-lg border border-[#EBEBE8] object-contain bg-[#FEFEFC] p-1"
                  />
                )}
                <div className="min-w-0">
                  <div className="text-base font-bold text-[#1F2328]">
                    {companyProfile?.companyName || 'جدول الكميات'}
                  </div>
                  {contactParts.length > 0 && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[#5C636B]">
                      {contactParts.map((part, idx) => (
                        <span key={idx} className="inline-flex items-center gap-1.5">
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          {part.ltr ? (
                            <span dir="ltr" className="inline-block">
                              {part.text}
                            </span>
                          ) : (
                            <span>{part.text}</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="text-right sm:text-left text-xs text-[#5C636B] space-y-0.5 shrink-0">
                <div>
                  الرقم المرجعي:{' '}
                  <span dir="ltr" className="inline-block font-mono font-semibold text-[#1F2328]">
                    {project.reference || '—'}
                  </span>
                </div>
                <div>
                  التاريخ:{' '}
                  <span dir="ltr" className="inline-block font-mono tabular-nums text-[#1F2328]">
                    {docDate}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <span className="text-[#788088] block">المشروع</span>
                <span className="font-semibold text-[#1F2328]">{project.name || '—'}</span>
              </div>
              <div>
                <span className="text-[#788088] block">المالك</span>
                <span className="font-medium text-[#1F2328]">{project.client || '—'}</span>
              </div>
              <div>
                <span className="text-[#788088] block">الاستشاري</span>
                <span className="font-medium text-[#1F2328]">{project.consultant || '—'}</span>
              </div>
              <div>
                <span className="text-[#788088] block">الموقع</span>
                <span className="font-medium text-[#1F2328]">{locationText}</span>
              </div>
            </div>
          </div>

          {activeGroups.length === 0 ? (
            <div className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-10 text-center text-sm text-[#5C636B]">
              لا توجد بنود مسجلة بعد.
            </div>
          ) : (
            activeGroups.map(({ key, title, items, subtotal }) => (
              <div
                key={key}
                className="overflow-hidden rounded-xl border border-[#EBEBE8] bg-[#FEFEFC]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EBEBE8] bg-[#F7F7F4] px-4 py-2.5">
                  <h3 className="text-sm font-semibold text-[#1F2328]">{title}</h3>
                  <div className="text-xs text-[#5C636B]">
                    المجموع الفرعي:{' '}
                    <strong className="tabular-nums text-[#1F2328]">
                      {formatCurrency(subtotal)}
                    </strong>
                  </div>
                </div>

                {items.length === 0 ? (
                  <p className="px-4 py-6 text-center text-xs text-[#788088]">
                    لا توجد بنود مطابقة.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[900px] text-right text-sm">
                      <thead>
                        <tr className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                          <th className="px-4 py-2.5">القسم</th>
                          {hasMultipleBuildings && (
                            <th className="px-4 py-2.5">المبنى</th>
                          )}
                          <th className="px-4 py-2.5">الرمز</th>
                          <th className="px-4 py-2.5">وصف البند والملاحظات</th>
                          <th className="px-4 py-2.5">الحالة</th>
                          <th className="px-4 py-2.5">الكمية</th>
                          <th className="px-4 py-2.5">سعر الوحدة</th>
                          <th className="px-4 py-2.5">الإجمالي</th>
                          <th className="px-4 py-2.5 text-center">تعديل</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBE8]">
                        {items.map((item) => {
                          const meta = ITEM_STATUS_META[item.status];
                          const secTitle = getSectionDisplayTitle(
                            item.scopeId,
                            project.projectType,
                            item.sectionId
                          );
                          const resolvedNote = resolveItemNotes(item);
                          const isLongNote = resolvedNote.length > 60 || resolvedNote.includes('\n');
                          const isNoteExpanded = Boolean(expandedNotes[item.id]);
                          const isEditingNote = editingNoteId === item.id;

                          const isDimmed =
                            item.status === 'not_started' || item.status === 'not_applicable';

                          return (
                            <tr
                              key={item.id}
                              className={`align-top hover:bg-[#F7F7F4]/50 ${
                                isDimmed ? 'opacity-50 bg-[#F7F7F4]/40' : ''
                              }`}
                            >
                              <td className="px-4 py-3 text-xs text-[#5C636B] whitespace-nowrap">
                                {secTitle}
                              </td>
                              {hasMultipleBuildings && (
                                <td className="px-4 py-3 text-xs text-[#5C636B] whitespace-nowrap">
                                  {getBuildingDisplayLabel(project, item.buildingId)}
                                </td>
                              )}
                              <td className="px-4 py-3 whitespace-nowrap">
                                {item.code ? (
                                  <span
                                    dir="ltr"
                                    className="inline-block font-mono text-xs text-[#5C636B]"
                                  >
                                    {item.code}
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="px-4 py-3 max-w-lg">
                                <div className="font-medium text-[#1F2328]">{item.description}</div>
                                {item.formulaText && (() => {
                                  const parts = splitFormulaParts(item.formulaText);
                                  return (
                                    <div
                                      dir="ltr"
                                      className="mt-1 flex flex-wrap items-center justify-end gap-1 text-[11px] text-[#788088]"
                                    >
                                      <span className="font-mono tabular-nums">
                                        {parts.expr}
                                      </span>
                                      {parts.unit && <span dir="rtl">{parts.unit}</span>}
                                    </div>
                                  );
                                })()}

                                {isEditingNote ? (
                                  <div className="mt-2 space-y-1.5">
                                    <textarea
                                      rows={4}
                                      value={noteDraft}
                                      onChange={(e) => setNoteDraft(e.target.value)}
                                      className="w-full rounded-lg border border-[#2F5D62] px-2.5 py-1.5 text-xs resize-y focus:outline-none"
                                    />
                                    <div className="flex gap-2">
                                      <button
                                        type="button"
                                        onClick={() => handleSaveNote(item.id)}
                                        className="rounded-lg bg-[#2F5D62] px-3 py-1 text-xs text-[#FEFEFC] cursor-pointer"
                                      >
                                        حفظ
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setEditingNoteId(null)}
                                        className="rounded-lg border border-[#EBEBE8] px-3 py-1 text-xs text-[#5C636B] cursor-pointer"
                                      >
                                        إلغاء
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <div className="mt-1 space-y-1">
                                    {resolvedNote && (
                                      <p
                                        className={`whitespace-pre-wrap break-words text-xs text-[#5C636B] leading-relaxed ${
                                          isLongNote && !isNoteExpanded ? 'line-clamp-2' : ''
                                        }`}
                                      >
                                        {resolvedNote}
                                      </p>
                                    )}
                                    <div className="flex flex-wrap items-center gap-3 text-[11px]">
                                      {isLongNote && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setExpandedNotes((p) => ({
                                              ...p,
                                              [item.id]: !p[item.id],
                                            }))
                                          }
                                          className="inline-flex items-center gap-0.5 text-[#2F5D62] hover:underline cursor-pointer"
                                        >
                                          {isNoteExpanded ? (
                                            <>
                                              طي <ChevronUp className="h-3 w-3" />
                                            </>
                                          ) : (
                                            <>
                                              توسيع <ChevronDown className="h-3 w-3" />
                                            </>
                                          )}
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingNoteId(item.id);
                                          setNoteDraft(item.notes);
                                        }}
                                        className="text-[#5C636B] hover:text-[#1F2328] hover:underline cursor-pointer"
                                      >
                                        {resolvedNote ? 'تعديل الملاحظة' : 'إضافة ملاحظة'}
                                      </button>
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                <span
                                  className="inline-flex items-center gap-1.5 text-xs font-medium"
                                  style={{ color: meta.color }}
                                >
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: meta.color }}
                                  />
                                  {meta.label}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#1F2328]">
                                {item.status === 'unpriced' &&
                                item.unit === 'ls' &&
                                item.quantity === 1
                                  ? `${formatNumber(1, 2)} ${getUnitLabel(item.unit)}`
                                  : formatItemQuantityDisplay(item)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#1F2328]">
                                {item.status === 'unpriced' ||
                                item.status === 'not_applicable' ||
                                item.unitRate === null
                                  ? '—'
                                  : formatCurrency(item.unitRate)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap font-semibold tabular-nums text-[#1F2328]">
                                {formatItemTotalDisplay(item)}
                              </td>
                              <td className="px-4 py-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => onEditItem(item)}
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#EBEBE8] hover:text-[#1F2328] cursor-pointer"
                                  aria-label={`تعديل ${item.description}`}
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer Totals */}
        <div className="border-t border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-[#5C636B]">
              <span>
                مسعّر: <strong className="tabular-nums text-[#1F2328]">{totals.pricedItemsCount}</strong>
              </span>
              <span>
                غير مسعّر:{' '}
                <strong className="tabular-nums text-[#B43E3E]">{totals.unpricedItemsCount}</strong>
              </span>
              {totals.notApplicableCount > 0 && (
                <span>
                  لا ينطبق:{' '}
                  <strong className="tabular-nums text-[#5C636B]">{totals.notApplicableCount}</strong>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5 text-sm">
              <div>
                <span className="text-[#5C636B]">المجموع الفرعي: </span>
                <strong className="tabular-nums text-[#1F2328]">
                  {formatCurrency(totals.subtotal)}
                </strong>
              </div>
              {project.vatEnabled && (
                <div>
                  <span className="text-[#5C636B]">الضريبة ({project.vatRate}%): </span>
                  <strong className="tabular-nums text-[#1F2328]">
                    {formatCurrency(totals.vatAmount)}
                  </strong>
                </div>
              )}
              <div className="text-base">
                <span className="text-[#5C636B]">الإجمالي الكلي: </span>
                <strong className="tabular-nums text-[#2F5D62]">
                  {formatCurrency(totals.grandTotal)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Pre-export checklist for «لم يُحسب بعد» & «لا سعر له» items */}
      {exportChecklistOpen && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1F2328]/50 p-3"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            e.stopPropagation();
            setExportChecklistOpen(false);
          }}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#EBEBE8] px-5 py-4">
              <h3 className="text-base font-semibold text-[#1F2328]">
                مراجعة قبل التصدير
              </h3>
              <button
                type="button"
                onClick={() => setExportChecklistOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
              {notStartedItems.length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-[#1F2328]">
                    لم يُحسب بعد ({notStartedItems.length})
                  </h4>
                  <div className="divide-y divide-[#EBEBE8] rounded-xl border border-[#EBEBE8]">
                    {notStartedItems.map((item) => {
                      const choice = pendingDecisions[item.id] ?? 'unpriced';
                      return (
                        <div
                          key={item.id}
                          className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#1F2328]">
                              {item.description}
                            </div>
                            <div className="text-xs text-[#5C636B]">
                              {getBuildingDisplayLabel(project, item.buildingId)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {(
                              [
                                { id: 'calculate', label: 'أحسبه' },
                                { id: 'unpriced', label: 'ينقصه معطيات' },
                                { id: 'not_applicable', label: 'لا ينطبق' },
                              ] as const
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                aria-pressed={choice === opt.id}
                                onClick={() =>
                                  setPendingDecisions((prev) => ({
                                    ...prev,
                                    [item.id]: opt.id,
                                  }))
                                }
                                className={`min-h-[34px] rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
                                  choice === opt.id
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
              )}

              {noPriceItems.length > 0 && (
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-[#A86512]">
                    لا سعر له ({noPriceItems.length})
                  </h4>
                  <div className="divide-y divide-[#EBEBE8] rounded-xl border border-[#E9CFA3] bg-[#FCF6EA]/40">
                    {noPriceItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-[#1F2328]">
                            {item.description}
                          </div>
                          <div className="text-xs text-[#5C636B]">
                            {getBuildingDisplayLabel(project, item.buildingId)} · {formatItemQuantityDisplay(item)}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setExportChecklistOpen(false);
                            onEditItem(item);
                          }}
                          className="min-h-[34px] shrink-0 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs font-medium text-[#2F5D62] hover:bg-[#EAF2F2] cursor-pointer"
                        >
                          تسعير
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3.5">
              <button
                type="button"
                onClick={() => setExportChecklistOpen(false)}
                className="min-h-[40px] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 text-sm text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleApplyChecklistAndExport}
                className="min-h-[40px] rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
              >
                متابعة التصدير
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden on screen; visible as pure consultant PDF document in @media print */}
      <BoqPrintDocument
        project={printSnapshotProject ?? project}
        companyProfile={companyProfile}
        viewMode={viewMode}
      />
    </div>
  );
}
