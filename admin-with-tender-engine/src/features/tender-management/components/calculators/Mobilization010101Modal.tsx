import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Lock,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  BoqItem,
  CURRENCY_LABEL,
  FacilityLogRow,
  ItemStatus,
  MarketPriceResource,
  ScopeId,
  TenderProject,
} from '../../types/domain';
import {
  RESOURCE_ID_LARGE_TRUCK,
  getEffectiveCatalogForProject,
  getEffectiveMarkups,
  getTransportResources,
  computeSellingPrice,
} from '../../domain/priceCatalog';
import { formatCurrency, formatNumber } from '../../domain/progress';
import { GENERAL_SITE_BUILDING_ID, getBuildingDisplayLabel } from '../../domain/buildings';
import {
  Mobilization010101Data,
  computeMobilizationRateAnalysis,
  makeEmptyAssemblyRow,
  makeEmptyBaseRow,
  makeEmptyExtraComponentRow,
  makeEmptyExtraCostRow,
  makeEmptyFacilityRow,
  makeEmptyLevelingRow,
  parsePositiveNum,
  readMobilizationDataFromItem,
  serializeMobilizationRateAnalysis,
} from '../../domain/items/calculators/nbv_01_01_01';

interface Mobilization010101ModalProps {
  open: boolean;
  project: TenderProject;
  marketPriceCatalog: MarketPriceResource[];
  scopeId: ScopeId;
  sectionId: string;
  buildingId: string;
  existingItem: BoqItem | null;
  hasNext: boolean;
  onClose: () => void;
  onAddTransportType: (name: string) => Promise<MarketPriceResource>;
  onSave: (params: {
    item: BoqItem;
    facilitiesLog: FacilityLogRow[];
    facilitiesLogApplicable: boolean;
    saveAndNext: boolean;
  }) => Promise<void>;
}

function makeItemId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `item-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `item-${Math.random().toString(36).slice(2, 10)}`;
}

export function Mobilization010101Modal({
  open,
  project,
  marketPriceCatalog,
  scopeId,
  sectionId,
  buildingId,
  existingItem,
  hasNext,
  onClose,
  onAddTransportType,
  onSave,
}: Mobilization010101ModalProps) {
  const [activeTab, setActiveTab] = useState<'quantities' | 'rate'>('quantities');
  const [facilitiesLog, setFacilitiesLog] = useState<FacilityLogRow[]>([]);
  const [data, setData] = useState<Mobilization010101Data>(() =>
    readMobilizationDataFromItem(null, project)
  );
  const [userNote, setUserNote] = useState('');
  const [itemNotApplicable, setItemNotApplicable] = useState(false);
  const [addingTransport, setAddingTransport] = useState(false);
  const [newTransportName, setNewTransportName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFrozen = Boolean(project.priceFreeze?.frozen);

  const effectiveCatalog = useMemo(
    () => getEffectiveCatalogForProject(project, marketPriceCatalog),
    [project, marketPriceCatalog]
  );

  const transportOptions = useMemo(
    () => getTransportResources(effectiveCatalog),
    [effectiveCatalog]
  );

  useEffect(() => {
    if (!open) return;
    setActiveTab('quantities');
    setFacilitiesLog((project.facilitiesLog ?? []).map((r) => ({ ...r })));
    setData(readMobilizationDataFromItem(existingItem, project));
    setUserNote(existingItem?.notes ?? '');
    setItemNotApplicable(existingItem?.status === 'not_applicable');
    setAddingTransport(false);
    setNewTransportName('');
    setSaving(false);
    setError(null);
  }, [open, existingItem, project]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const analysis = useMemo(
    () =>
      computeMobilizationRateAnalysis({
        facilitiesLog,
        data,
        catalog: effectiveCatalog,
      }),
    [facilitiesLog, data, effectiveCatalog]
  );

  if (!open) return null;

  const updateData = (patch: Partial<Mobilization010101Data>) => {
    setData((prev) => ({ ...prev, ...patch }));
  };

  const handleAddTransport = async () => {
    const clean = newTransportName.trim();
    if (!clean) return;
    try {
      const created = await onAddTransportType(clean);
      setNewTransportName('');
      setAddingTransport(false);
      setFacilitiesLog((prev) =>
        prev.length === 0 ? [makeEmptyFacilityRow(created.id)] : prev
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّرت إضافة نوع النقلة.');
    }
  };

  const handleOverrideChange = (resourceId: string, raw: string) => {
    const trimmed = raw.trim();
    setData((prev) => {
      const nextOverrides = { ...prev.priceOverrides };
      if (trimmed === '') {
        delete nextOverrides[resourceId];
      } else {
        const val = Number(trimmed);
        if (!Number.isFinite(val) || val < 0) return prev;
        nextOverrides[resourceId] = val;
      }
      return { ...prev, priceOverrides: nextOverrides };
    });
  };

  const clearOverride = (resourceId: string) => {
    setData((prev) => {
      const nextOverrides = { ...prev.priceOverrides };
      delete nextOverrides[resourceId];
      return { ...prev, priceOverrides: nextOverrides };
    });
  };

  const handleSave = async (saveAndNext: boolean) => {
    setError(null);
    const markups = getEffectiveMarkups(project);

    let effectiveStatus: ItemStatus;
    let directCost: number | null;
    let unitRate: number | null;

    if (itemNotApplicable) {
      effectiveStatus = 'not_applicable';
      directCost = null;
      unitRate = null;
    } else if (analysis.hasMissingPrices) {
      effectiveStatus = 'unpriced';
      directCost = null;
      unitRate = null;
    } else {
      effectiveStatus = existingItem?.status === 'assumed' ? 'assumed' : 'measured';
      directCost = analysis.directCost;
      unitRate = computeSellingPrice(directCost, markups);
    }

    const item: BoqItem = {
      id: existingItem?.id ?? makeItemId(),
      scopeId,
      sectionId,
      subsectionId: 'mobilization',
      buildingId: buildingId || GENERAL_SITE_BUILDING_ID,
      code: '01.01.01',
      location: existingItem?.location ?? getBuildingDisplayLabel(project, buildingId),
      description: existingItem?.description ?? 'التعبئة وتجهيز الموقع',
      measurementType: 'lump_sum',
      unit: 'ls',
      status: effectiveStatus,
      quantity: 1,
      formulaText: '',
      unitRate,
      directCost,
      rateBreakdown: null,
      notes: userNote.trim(),
      assumptionNote: existingItem?.assumptionNote ?? '',
      manualOverride: false,
      isManual: false,
      catalogItemId: existingItem?.catalogItemId ?? 'nbv_01_01_01',
      groupKey: existingItem?.groupKey ?? `${sectionId}:mobilization`,
      calculatorId: 'nbv_01_01_01',
      rateAnalysis: serializeMobilizationRateAnalysis(data),
      noteEditedByUser:
        Boolean(existingItem?.noteEditedByUser) ||
        userNote.trim() !== (existingItem?.notes ?? '').trim(),
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onSave({
        item,
        facilitiesLog,
        facilitiesLogApplicable: data.facilitiesApplicable,
        saveAndNext,
      });
      if (!saveAndNext) onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ البند.');
    } finally {
      setSaving(false);
    }
  };

  const renderCardToggle = (applicable: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      onClick={onToggle}
      aria-label={`${applicable ? 'لا ينطبق' : 'تفعيل'} ${label}`}
      className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer ${
        applicable
          ? 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328]'
          : 'border-[#2F5D62] bg-[#EAF2F2] text-[#2F5D62] hover:bg-[#D8E8E8]'
      }`}
    >
      {applicable ? <Ban className="h-3.5 w-3.5" /> : <RotateCcw className="h-3.5 w-3.5" />}
      <span>{applicable ? 'لا ينطبق' : 'تفعيل'}</span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/50 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mob-010101-title"
      onClick={onClose}
    >
      <div
        className="flex h-[90vh] w-[92vw] max-w-[92vw] flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#F7F7F4] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBE8] bg-[#FEFEFC] px-5 py-3.5">
          <div className="min-w-0 flex flex-wrap items-center gap-3">
            <h2 id="mob-010101-title" className="text-lg font-semibold text-[#1F2328]">
              01.01.01 التعبئة وتجهيز الموقع
            </h2>
            <span className="text-xs text-[#5C636B]">
              الوحدة: <strong className="text-[#1F2328]">مقطوعية</strong>
            </span>
            <span className="text-xs text-[#5C636B]">
              الكمية: <strong className="tabular-nums text-[#1F2328]">1</strong>
            </span>
            {isFrozen && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#BBD5D6] bg-[#EAF2F2] px-2 py-0.5 text-xs font-medium text-[#1F4B4F]">
                <Lock className="h-3 w-3" />
                الأسعار مجمَّدة
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setItemNotApplicable((v) => !v)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                itemNotApplicable
                  ? 'border-[#2F5D62] bg-[#EAF2F2] text-[#2F5D62]'
                  : 'border-[#D9D9D4] bg-[#FEFEFC] text-[#5C636B] hover:bg-[#F3F3F1]'
              }`}
            >
              {itemNotApplicable ? <RotateCcw className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
              <span>لا ينطبق</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-[#EBEBE8] bg-[#FEFEFC] px-5">
          <div role="tablist" className="flex items-center gap-1">
            {(
              [
                { id: 'quantities', label: 'الحصر' },
                { id: 'rate', label: 'تحليل السعر' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-h-[44px] px-5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[#2F5D62] border-b-2 border-[#2F5D62]'
                      : 'text-[#5C636B] hover:text-[#1F2328] border-b-2 border-transparent'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'rate' && analysis.hasMissingPrices && (
                    <span className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#B43E3E]" />
                  )}
                </button>
              );
            })}
          </div>

          {analysis.hasMissingPrices && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B43E3E]">
              <AlertTriangle className="h-3.5 w-3.5" />
              غير مسعّر
            </span>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-2.5 text-xs font-medium text-[#7A2424]">
              {error}
            </div>
          )}

          {activeTab === 'quantities' ? (
            <>
              {/* Card 1: سجل التجهيزات (shared on project) */}
              <section
                className={`rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                  !data.facilitiesApplicable ? 'opacity-60' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1F2328]">سجل التجهيزات</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {data.facilitiesApplicable && !isFrozen && (
                      <button
                        type="button"
                        onClick={() => setAddingTransport((v) => !v)}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs text-[#2F5D62] hover:bg-[#EAF2F2] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        إضافة نوع نقلة
                      </button>
                    )}
                    {data.facilitiesApplicable && (
                      <button
                        type="button"
                        onClick={() =>
                          setFacilitiesLog((prev) => [
                            ...prev,
                            makeEmptyFacilityRow(
                              transportOptions[0]?.id ?? RESOURCE_ID_LARGE_TRUCK
                            ),
                          ])
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        إضافة
                      </button>
                    )}
                    {renderCardToggle(
                      data.facilitiesApplicable,
                      () => updateData({ facilitiesApplicable: !data.facilitiesApplicable }),
                      'سجل التجهيزات'
                    )}
                  </div>
                </div>

                {addingTransport && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#BBD5D6] bg-[#EAF2F2]/50 p-3">
                    <input
                      type="text"
                      value={newTransportName}
                      onChange={(e) => setNewTransportName(e.target.value)}
                      placeholder="نوع النقلة"
                      className="min-h-[36px] flex-1 min-w-[180px] rounded-lg border border-[#9EC3C5] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddTransport}
                      className="min-h-[36px] rounded-lg bg-[#2F5D62] px-4 text-xs font-medium text-[#FEFEFC] cursor-pointer"
                    >
                      حفظ
                    </button>
                    <button
                      type="button"
                      onClick={() => setAddingTransport(false)}
                      className="min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs text-[#5C636B] cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                )}

                {facilitiesLog.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D9D9D4] py-4 text-center text-xs text-[#788088]">
                    —
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[820px] text-right text-sm">
                      <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                        <tr>
                          <th className="px-2 py-2">التجهيز</th>
                          <th className="px-2 py-2">الاستخدام</th>
                          <th className="px-2 py-2 w-24">العدد</th>
                          <th className="px-2 py-2 w-48">نوع النقلة</th>
                          <th className="px-2 py-2 w-24">النقلات</th>
                          <th className="px-2 py-2 w-28">كرين (ساعة)</th>
                          <th className="px-1 py-2 w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBE8]">
                        {facilitiesLog.map((row) => (
                          <tr key={row.id}>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                disabled={!data.facilitiesApplicable}
                                value={row.equipment}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, equipment: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                disabled={!data.facilitiesApplicable}
                                value={row.usage}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, usage: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                step="any"
                                disabled={!data.facilitiesApplicable}
                                value={row.count}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, count: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <select
                                disabled={!data.facilitiesApplicable}
                                value={row.transportTypeId}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? { ...r, transportTypeId: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              >
                                <option value="">—</option>
                                {transportOptions.map((opt) => (
                                  <option key={opt.id} value={opt.id}>
                                    {opt.name}
                                    {opt.includesCrane ? ' (يشمل الكرين)' : ''}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                step="any"
                                disabled={!data.facilitiesApplicable}
                                value={row.trips}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, trips: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                step="any"
                                disabled={!data.facilitiesApplicable}
                                value={row.craneHours}
                                onChange={(e) =>
                                  setFacilitiesLog((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id ? { ...r, craneHours: e.target.value } : r
                                    )
                                  )
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <button
                                type="button"
                                disabled={!data.facilitiesApplicable}
                                onClick={() =>
                                  setFacilitiesLog((prev) => prev.filter((r) => r.id !== row.id))
                                }
                                aria-label="حذف"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Grid for Cards 2 & 3 */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* Card 2: التمهيد */}
                <section
                  className={`rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                    !data.levelingApplicable ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1F2328]">التمهيد</h3>
                    <div className="flex items-center gap-2">
                      {data.levelingApplicable && (
                        <button
                          type="button"
                          onClick={() =>
                            updateData({
                              levelingRows: [...data.levelingRows, makeEmptyLevelingRow()],
                            })
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          إضافة
                        </button>
                      )}
                      {renderCardToggle(
                        data.levelingApplicable,
                        () => updateData({ levelingApplicable: !data.levelingApplicable }),
                        'التمهيد'
                      )}
                    </div>
                  </div>
                  {data.levelingRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D9D9D4] py-4 text-center text-xs text-[#788088]">
                      —
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-sm">
                        <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                          <tr>
                            <th className="px-2 py-2">المكان</th>
                            <th className="px-2 py-2 w-24">الطول</th>
                            <th className="px-2 py-2 w-24">العرض</th>
                            <th className="px-2 py-2 w-24">م²</th>
                            <th className="px-1 py-2 w-10" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEBE8]">
                          {data.levelingRows.map((row) => {
                            const area =
                              parsePositiveNum(row.length) * parsePositiveNum(row.width);
                            return (
                              <tr key={row.id}>
                                <td className="px-2 py-2">
                                  <input
                                    type="text"
                                    disabled={!data.levelingApplicable}
                                    value={row.place}
                                    onChange={(e) =>
                                      updateData({
                                        levelingRows: data.levelingRows.map((r) =>
                                          r.id === row.id ? { ...r, place: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    dir="ltr"
                                    min={0}
                                    step="any"
                                    disabled={!data.levelingApplicable}
                                    value={row.length}
                                    onChange={(e) =>
                                      updateData({
                                        levelingRows: data.levelingRows.map((r) =>
                                          r.id === row.id ? { ...r, length: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    dir="ltr"
                                    min={0}
                                    step="any"
                                    disabled={!data.levelingApplicable}
                                    value={row.width}
                                    onChange={(e) =>
                                      updateData({
                                        levelingRows: data.levelingRows.map((r) =>
                                          r.id === row.id ? { ...r, width: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2 text-xs font-semibold tabular-nums text-[#1F2328] whitespace-nowrap">
                                  {area > 0 ? formatNumber(area, 2) : '—'}
                                </td>
                                <td className="px-1 py-2 text-center">
                                  <button
                                    type="button"
                                    disabled={!data.levelingApplicable}
                                    onClick={() =>
                                      updateData({
                                        levelingRows: data.levelingRows.filter(
                                          (r) => r.id !== row.id
                                        ),
                                      })
                                    }
                                    aria-label="حذف"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Card 3: قواعد التجهيزات */}
                <section
                  className={`rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                    !data.basesApplicable ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1F2328]">قواعد التجهيزات</h3>
                    <div className="flex items-center gap-2">
                      {data.basesApplicable && (
                        <button
                          type="button"
                          onClick={() =>
                            updateData({
                              baseRows: [...data.baseRows, makeEmptyBaseRow()],
                            })
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          إضافة
                        </button>
                      )}
                      {renderCardToggle(
                        data.basesApplicable,
                        () => updateData({ basesApplicable: !data.basesApplicable }),
                        'قواعد التجهيزات'
                      )}
                    </div>
                  </div>
                  {data.baseRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D9D9D4] py-4 text-center text-xs text-[#788088]">
                      —
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-sm">
                        <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                          <tr>
                            <th className="px-2 py-2">النوع</th>
                            <th className="px-2 py-2 w-28">العدد</th>
                            <th className="px-1 py-2 w-10" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEBE8]">
                          {data.baseRows.map((row) => (
                            <tr key={row.id}>
                              <td className="px-2 py-2">
                                <input
                                  type="text"
                                  disabled={!data.basesApplicable}
                                  value={row.type}
                                  onChange={(e) =>
                                    updateData({
                                      baseRows: data.baseRows.map((r) =>
                                        r.id === row.id ? { ...r, type: e.target.value } : r
                                      ),
                                    })
                                  }
                                  className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  dir="ltr"
                                  min={0}
                                  step="any"
                                  disabled={!data.basesApplicable}
                                  value={row.count}
                                  onChange={(e) =>
                                    updateData({
                                      baseRows: data.baseRows.map((r) =>
                                        r.id === row.id ? { ...r, count: e.target.value } : r
                                      ),
                                    })
                                  }
                                  className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                />
                              </td>
                              <td className="px-1 py-2 text-center">
                                <button
                                  type="button"
                                  disabled={!data.basesApplicable}
                                  onClick={() =>
                                    updateData({
                                      baseRows: data.baseRows.filter((r) => r.id !== row.id),
                                    })
                                  }
                                  aria-label="حذف"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] disabled:opacity-40 cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              {/* Grid for Cards 4 & 5 */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {/* Card 4: التركيب والتجميع */}
                <section
                  className={`lg:col-span-2 rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                    !data.assemblyApplicable ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1F2328]">التركيب والتجميع</h3>
                    <div className="flex items-center gap-2">
                      {data.assemblyApplicable && (
                        <button
                          type="button"
                          onClick={() =>
                            updateData({
                              assemblyRows: [...data.assemblyRows, makeEmptyAssemblyRow()],
                            })
                          }
                          className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          إضافة
                        </button>
                      )}
                      {renderCardToggle(
                        data.assemblyApplicable,
                        () => updateData({ assemblyApplicable: !data.assemblyApplicable }),
                        'التركيب والتجميع'
                      )}
                    </div>
                  </div>
                  {data.assemblyRows.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#D9D9D4] py-4 text-center text-xs text-[#788088]">
                      —
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-right text-sm">
                        <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                          <tr>
                            <th className="px-2 py-2">العمل</th>
                            <th className="px-2 py-2 w-28">عدد العمال</th>
                            <th className="px-2 py-2 w-28">عدد الأيام</th>
                            <th className="px-2 py-2 w-24">يومية</th>
                            <th className="px-1 py-2 w-10" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EBEBE8]">
                          {data.assemblyRows.map((row) => {
                            const manDays =
                              parsePositiveNum(row.workers) * parsePositiveNum(row.days);
                            return (
                              <tr key={row.id}>
                                <td className="px-2 py-2">
                                  <input
                                    type="text"
                                    disabled={!data.assemblyApplicable}
                                    value={row.work}
                                    onChange={(e) =>
                                      updateData({
                                        assemblyRows: data.assemblyRows.map((r) =>
                                          r.id === row.id ? { ...r, work: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    dir="ltr"
                                    min={0}
                                    step="any"
                                    disabled={!data.assemblyApplicable}
                                    value={row.workers}
                                    onChange={(e) =>
                                      updateData({
                                        assemblyRows: data.assemblyRows.map((r) =>
                                          r.id === row.id ? { ...r, workers: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2">
                                  <input
                                    type="number"
                                    dir="ltr"
                                    min={0}
                                    step="any"
                                    disabled={!data.assemblyApplicable}
                                    value={row.days}
                                    onChange={(e) =>
                                      updateData({
                                        assemblyRows: data.assemblyRows.map((r) =>
                                          r.id === row.id ? { ...r, days: e.target.value } : r
                                        ),
                                      })
                                    }
                                    className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                                  />
                                </td>
                                <td className="px-2 py-2 text-xs font-semibold tabular-nums text-[#1F2328]">
                                  {manDays > 0 ? formatNumber(manDays, 2) : '—'}
                                </td>
                                <td className="px-1 py-2 text-center">
                                  <button
                                    type="button"
                                    disabled={!data.assemblyApplicable}
                                    onClick={() =>
                                      updateData({
                                        assemblyRows: data.assemblyRows.filter(
                                          (r) => r.id !== row.id
                                        ),
                                      })
                                    }
                                    aria-label="حذف"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] disabled:opacity-40 cursor-pointer"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                {/* Card 5: زيارات الكرين */}
                <section
                  className={`rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                    !data.craneVisitsApplicable ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#1F2328]">زيارات الكرين</h3>
                    {renderCardToggle(
                      data.craneVisitsApplicable,
                      () => updateData({ craneVisitsApplicable: !data.craneVisitsApplicable }),
                      'زيارات الكرين'
                    )}
                  </div>
                  <div className="space-y-2">
                    <label className="block text-xs font-medium text-[#5C636B]">عدد</label>
                    <input
                      type="number"
                      dir="ltr"
                      min={0}
                      step={1}
                      disabled={!data.craneVisitsApplicable}
                      value={data.craneVisits}
                      onChange={(e) => updateData({ craneVisits: e.target.value })}
                      className="w-full min-h-[42px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                    />
                  </div>
                  {analysis.quantities.craneMinHours > 0 && (
                    <div className="flex items-center justify-between rounded-lg bg-[#F7F7F4] px-3 py-2 text-xs text-[#5C636B]">
                      <span>الحد الأدنى</span>
                      <span className="font-semibold tabular-nums text-[#1F2328]">
                        {analysis.quantities.craneMinHours} ساعة
                      </span>
                    </div>
                  )}
                </section>
              </div>

              {/* Extra components: إضافة مكوّن */}
              <section
                className={`rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3 ${
                  !data.extraComponentsApplicable ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1F2328]">إضافة مكوّن</h3>
                  <div className="flex items-center gap-2">
                    {data.extraComponentsApplicable && (
                      <button
                        type="button"
                        onClick={() =>
                          updateData({
                            extraComponents: [
                              ...data.extraComponents,
                              makeEmptyExtraComponentRow(),
                            ],
                          })
                        }
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        إضافة
                      </button>
                    )}
                    {renderCardToggle(
                      data.extraComponentsApplicable,
                      () =>
                        updateData({
                          extraComponentsApplicable: !data.extraComponentsApplicable,
                        }),
                      'إضافة مكوّن'
                    )}
                  </div>
                </div>
                {data.extraComponents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D9D9D4] py-3 text-center text-xs text-[#788088]">
                    —
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                        <tr>
                          <th className="px-2 py-2">الوصف</th>
                          <th className="px-2 py-2 w-32">الوحدة</th>
                          <th className="px-2 py-2 w-28">الكمية</th>
                          <th className="px-1 py-2 w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBE8]">
                        {data.extraComponents.map((row) => (
                          <tr key={row.id}>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                disabled={!data.extraComponentsApplicable}
                                value={row.description}
                                onChange={(e) =>
                                  updateData({
                                    extraComponents: data.extraComponents.map((r) =>
                                      r.id === row.id ? { ...r, description: e.target.value } : r
                                    ),
                                  })
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                disabled={!data.extraComponentsApplicable}
                                value={row.unit}
                                onChange={(e) =>
                                  updateData({
                                    extraComponents: data.extraComponents.map((r) =>
                                      r.id === row.id ? { ...r, unit: e.target.value } : r
                                    ),
                                  })
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                step="any"
                                disabled={!data.extraComponentsApplicable}
                                value={row.quantity}
                                onChange={(e) =>
                                  updateData({
                                    extraComponents: data.extraComponents.map((r) =>
                                      r.id === row.id ? { ...r, quantity: e.target.value } : r
                                    ),
                                  })
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none disabled:bg-[#F3F3F1]"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <button
                                type="button"
                                disabled={!data.extraComponentsApplicable}
                                onClick={() =>
                                  updateData({
                                    extraComponents: data.extraComponents.filter(
                                      (r) => r.id !== row.id
                                    ),
                                  })
                                }
                                aria-label="حذف"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Unit-separated Summary Bar */}
              <div className="rounded-2xl border border-[#BBD5D6] bg-[#EAF2F2]/70 px-4 py-3">
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  {analysis.quantities.summaryByUnit.length === 0 ? (
                    <span className="text-[#5C636B]">—</span>
                  ) : (
                    analysis.quantities.summaryByUnit.map((entry) => (
                      <div key={entry.key} className="inline-flex items-center gap-1.5">
                        <span className="text-[#1F4B4F]">{entry.label}:</span>
                        <strong className="tabular-nums text-[#1F2328]">
                          {formatNumber(entry.total, entry.total % 1 === 0 ? 0 : 2)}
                        </strong>
                        <span className="text-[#5C636B]">{entry.unit}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Tab 2: تحليل السعر */}
              {analysis.hasMissingPrices && (
                <div className="flex items-center gap-2 rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-xs font-medium text-[#7A2424]">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-[#B43E3E]" />
                  <span>
                    مورد بلا سعر ({analysis.missingPriceCount}) — غير مسعّر
                  </span>
                </div>
              )}

              <div className="overflow-x-auto rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-soft">
                <table className="w-full min-w-[780px] text-right text-sm">
                  <thead className="border-b border-[#EBEBE8] bg-[#F7F7F4] text-xs font-semibold text-[#5C636B]">
                    <tr>
                      <th className="px-4 py-3">المورد</th>
                      <th className="px-3 py-3 w-28">الكمية</th>
                      <th className="px-3 py-3 w-24">الوحدة</th>
                      <th className="px-3 py-3 w-56">السعر ({CURRENCY_LABEL})</th>
                      <th className="px-4 py-3 w-36">الإجمالي ({CURRENCY_LABEL})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EBEBE8]">
                    {analysis.lines.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-xs text-[#788088]">
                          —
                        </td>
                      </tr>
                    ) : (
                      analysis.lines.map((line) => (
                        <tr
                          key={line.resourceId}
                          className={
                            line.missingPrice ? 'bg-[#FDF5F5]/55' : 'hover:bg-[#F7F7F4]/50'
                          }
                        >
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-[#1F2328]">{line.name}</span>
                              {line.noteTag && (
                                <span className="rounded bg-[#EAF2F2] px-1.5 py-0.5 text-[10px] font-medium text-[#2F5D62]">
                                  {line.noteTag}
                                </span>
                              )}
                              {line.missingPrice && (
                                <span className="inline-flex items-center gap-1 rounded bg-[#FDF5F5] border border-[#E6C7C7] px-1.5 py-0.5 text-[10px] font-medium text-[#B43E3E]">
                                  <AlertTriangle className="h-3 w-3" />
                                  غير مسعّر
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 tabular-nums font-medium text-[#1F2328]">
                            {formatNumber(line.quantity, line.quantity % 1 === 0 ? 0 : 2)}
                          </td>
                          <td className="px-3 py-3 text-xs text-[#5C636B]">{line.unit}</td>
                          <td className="px-3 py-3">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  dir="ltr"
                                  min={0}
                                  step="any"
                                  value={
                                    line.isOverride && line.overridePrice !== null
                                      ? String(line.overridePrice)
                                      : line.catalogPrice !== null
                                      ? String(line.catalogPrice)
                                      : ''
                                  }
                                  placeholder="—"
                                  onChange={(e) =>
                                    handleOverrideChange(line.resourceId, e.target.value)
                                  }
                                  aria-label={`سعر خاص بهذا المشروع ${line.name}`}
                                  className={`w-28 min-h-[36px] rounded-lg border bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:outline-none ${
                                    line.missingPrice
                                      ? 'border-[#E6C7C7] focus:border-[#B43E3E]'
                                      : line.differsFromCatalog
                                      ? 'border-[#E9CFA3] focus:border-[#A86512]'
                                      : 'border-[#D9D9D4] focus:border-[#2F5D62]'
                                  }`}
                                />
                                {line.isOverride && (
                                  <button
                                    type="button"
                                    onClick={() => clearOverride(line.resourceId)}
                                    title="العودة لسعر الدليل"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                              {line.differsFromCatalog && (
                                <div className="text-[11px] font-medium text-[#A86512]">
                                  سعر خاص بهذا المشروع
                                  {line.catalogPrice !== null
                                    ? ` (${formatNumber(line.catalogPrice, 2)})`
                                    : ''}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold tabular-nums text-[#1F2328]">
                            {line.lineTotal === null ? (
                              <span className="text-[#B43E3E]">—</span>
                            ) : (
                              formatNumber(line.lineTotal, 2)
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Extra Costs: إضافة تكلفة */}
              <section className="rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#1F2328]">إضافة تكلفة</h3>
                  <button
                    type="button"
                    onClick={() =>
                      updateData({
                        extraCosts: [...data.extraCosts, makeEmptyExtraCostRow()],
                      })
                    }
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#2F5D62] px-3 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    إضافة
                  </button>
                </div>

                {data.extraCosts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#D9D9D4] py-3 text-center text-xs text-[#788088]">
                    —
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead className="border-b border-[#EBEBE8] text-xs font-medium text-[#5C636B]">
                        <tr>
                          <th className="px-2 py-2">الوصف</th>
                          <th className="px-2 py-2 w-40">المبلغ ({CURRENCY_LABEL})</th>
                          <th className="px-1 py-2 w-10" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EBEBE8]">
                        {data.extraCosts.map((row) => (
                          <tr key={row.id}>
                            <td className="px-2 py-2">
                              <input
                                type="text"
                                value={row.description}
                                onChange={(e) =>
                                  updateData({
                                    extraCosts: data.extraCosts.map((r) =>
                                      r.id === row.id ? { ...r, description: e.target.value } : r
                                    ),
                                  })
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none"
                              />
                            </td>
                            <td className="px-2 py-2">
                              <input
                                type="number"
                                dir="ltr"
                                min={0}
                                step="any"
                                value={row.amount}
                                onChange={(e) =>
                                  updateData({
                                    extraCosts: data.extraCosts.map((r) =>
                                      r.id === row.id ? { ...r, amount: e.target.value } : r
                                    ),
                                  })
                                }
                                className="w-full min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none"
                              />
                            </td>
                            <td className="px-1 py-2 text-center">
                              <button
                                type="button"
                                onClick={() =>
                                  updateData({
                                    extraCosts: data.extraCosts.filter((r) => r.id !== row.id),
                                  })
                                }
                                aria-label="حذف"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Output bar: التكلفة المباشرة only (NO overhead/risk/profit here) */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BBD5D6] bg-[#EAF2F2] px-5 py-4">
                <span className="text-sm font-semibold text-[#1F4B4F]">التكلفة المباشرة</span>
                <span
                  className={`text-2xl font-bold tabular-nums ${
                    analysis.hasMissingPrices ? 'text-[#B43E3E]' : 'text-[#1F2328]'
                  }`}
                >
                  {analysis.directCost === null
                    ? 'غير مسعّر'
                    : formatCurrency(analysis.directCost)}
                </span>
              </div>
            </>
          )}

          {/* Note */}
          <div className="rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 shadow-soft">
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

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#EBEBE8] bg-[#FEFEFC] px-5 py-3.5">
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
