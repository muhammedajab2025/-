import { useEffect, useState } from 'react';
import { AlertTriangle, Plus, Trash2, X } from 'lucide-react';
import {
  CURRENCY_LABEL,
  MarketPriceResource,
  PriceResourceKind,
} from '../types/domain';
import {
  formatShortDateAr,
  isPriceStale,
} from '../domain/priceCatalog';

interface MarketPriceCatalogModalProps {
  open: boolean;
  catalog: MarketPriceResource[];
  onClose: () => void;
  onSave: (nextCatalog: MarketPriceResource[]) => Promise<void>;
}

function makeResourceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `res_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `res_${Math.random().toString(36).slice(2, 10)}`;
}

const NEW_KIND_OPTIONS: ReadonlyArray<{ value: PriceResourceKind; label: string; defaultUnit: string }> = [
  { value: 'transport', label: 'نقلة', defaultUnit: 'نقلة' },
  { value: 'custom', label: 'مورد آخر', defaultUnit: 'عدد' },
];

export function MarketPriceCatalogModal({
  open,
  catalog,
  onClose,
  onSave,
}: MarketPriceCatalogModalProps) {
  const [rows, setRows] = useState<MarketPriceResource[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('نقلة');
  const [newKind, setNewKind] = useState<PriceResourceKind>('transport');

  useEffect(() => {
    if (!open) return;
    setRows(catalog.map((r) => ({ ...r })));
    setError(null);
    setSaving(false);
    setAdding(false);
    setNewName('');
    setNewUnit('نقلة');
    setNewKind('transport');
  }, [open, catalog]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const updateRow = (id: string, patch: Partial<MarketPriceResource>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handlePriceChange = (row: MarketPriceResource, raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      updateRow(row.id, { price: null });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    const changed = row.price !== parsed;
    updateRow(row.id, {
      price: parsed,
      updatedAt: changed ? new Date().toISOString() : row.updatedAt,
    });
  };

  const handleMinHoursChange = (row: MarketPriceResource, raw: string) => {
    const trimmed = raw.trim();
    if (trimmed === '') {
      updateRow(row.id, { minHours: null });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return;
    updateRow(row.id, { minHours: parsed });
  };

  const handleAddResource = () => {
    const cleanName = newName.trim();
    const cleanUnit = newUnit.trim();
    if (!cleanName || !cleanUnit) {
      setError('أدخل اسم المورد والوحدة.');
      return;
    }
    setError(null);
    const created: MarketPriceResource = {
      id: makeResourceId(),
      name: cleanName,
      unit: cleanUnit,
      kind: newKind,
      price: null,
      supplier: '',
      updatedAt: null,
      includesCrane: newKind === 'transport' ? false : undefined,
      isDefault: false,
    };
    setRows((prev) => [...prev, created]);
    setNewName('');
    setNewUnit(newKind === 'transport' ? 'نقلة' : 'عدد');
    setAdding(false);
  };

  const handleDeleteRow = (id: string) => {
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSave = async () => {
    setError(null);
    for (const r of rows) {
      if (!r.name.trim() || !r.unit.trim()) {
        setError('أدخل اسم المورد والوحدة لجميع السطور.');
        return;
      }
      if (r.price !== null && (!Number.isFinite(r.price) || r.price < 0)) {
        setError('السعر يجب أن يكون رقماً غير سالب.');
        return;
      }
    }
    // Refresh updatedAt ONLY for rows whose price changed relative to the saved catalog
    const origById = new Map(catalog.map((c) => [c.id, c]));
    const nowIso = new Date().toISOString();
    const normalized = rows.map((r) => {
      const orig = origById.get(r.id);
      const priceChanged = orig ? orig.price !== r.price : r.price !== null;
      return {
        ...r,
        name: r.name.trim(),
        unit: r.unit.trim(),
        supplier: r.supplier.trim(),
        updatedAt: priceChanged
          ? r.price === null
            ? null
            : nowIso
          : r.updatedAt,
      };
    });

    setSaving(true);
    try {
      await onSave(normalized);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ دليل أسعار السوق.');
    } finally {
      setSaving(false);
    }
  };

  const staleCount = rows.filter((r) => isPriceStale(r)).length;
  const unpricedCount = rows.filter((r) => r.price === null).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/45 p-3 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="price-catalog-title"
      onClick={onClose}
    >
      <div
        className="flex h-[88vh] w-[92vw] max-w-[1280px] flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EBEBE8] px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="price-catalog-title" className="text-lg font-semibold text-[#1F2328]">
              دليل أسعار السوق
            </h2>
            {unpricedCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FCF6EA] px-2 py-0.5 text-xs font-medium text-[#A86512]">
                بلا سعر: <strong className="tabular-nums">{unpricedCount}</strong>
              </span>
            )}
            {staleCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[#FDF5F5] px-2 py-0.5 text-xs font-medium text-[#B43E3E]">
                <AlertTriangle className="h-3.5 w-3.5" />
                أكثر من 30 يوماً: <strong className="tabular-nums">{staleCount}</strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAdding((v) => !v)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#2F5D62] bg-[#EAF2F2] px-3.5 text-xs font-medium text-[#2F5D62] hover:bg-[#D8E8E8] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              إضافة مورد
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {error && (
            <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-2.5 text-xs font-medium text-[#7A2424]">
              {error}
            </div>
          )}

          {adding && (
            <div className="flex flex-wrap items-end gap-3 rounded-xl border border-[#BBD5D6] bg-[#EAF2F2]/50 p-4">
              <div className="min-w-[180px] flex-1">
                <label className="mb-1 block text-xs font-medium text-[#1F4B4F]">المورد</label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-[#9EC3C5] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                />
              </div>
              <div className="w-36">
                <label className="mb-1 block text-xs font-medium text-[#1F4B4F]">النوع</label>
                <select
                  value={newKind}
                  onChange={(e) => {
                    const k = e.target.value as PriceResourceKind;
                    setNewKind(k);
                    const meta = NEW_KIND_OPTIONS.find((o) => o.value === k);
                    if (meta) setNewUnit(meta.defaultUnit);
                  }}
                  className="w-full min-h-[38px] rounded-lg border border-[#9EC3C5] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none"
                >
                  {NEW_KIND_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-28">
                <label className="mb-1 block text-xs font-medium text-[#1F4B4F]">الوحدة</label>
                <input
                  type="text"
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-[#9EC3C5] bg-[#FEFEFC] px-3 text-sm focus:border-[#2F5D62] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddResource}
                  className="min-h-[38px] rounded-lg bg-[#2F5D62] px-4 text-xs font-medium text-[#FEFEFC] hover:bg-[#24494D] cursor-pointer"
                >
                  إضافة
                </button>
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="min-h-[38px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs text-[#5C636B] hover:bg-[#F3F3F1] cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto rounded-xl border border-[#EBEBE8]">
            <table className="w-full min-w-[900px] text-right text-sm">
              <thead className="border-b border-[#EBEBE8] bg-[#F7F7F4] text-xs font-semibold text-[#5C636B]">
                <tr>
                  <th className="px-3.5 py-3">المورد</th>
                  <th className="px-3 py-3 w-24">الوحدة</th>
                  <th className="px-3 py-3 w-40">السعر ({CURRENCY_LABEL})</th>
                  <th className="px-3 py-3 w-48">المورّد</th>
                  <th className="px-3 py-3 w-36">تاريخ التحديث</th>
                  <th className="px-3 py-3 w-32 text-center">يشمل الكرين</th>
                  <th className="px-3 py-3 w-28">الحد الأدنى</th>
                  <th className="px-2 py-3 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EBEBE8]">
                {rows.map((row) => {
                  const stale = isPriceStale(row);
                  const missing = row.price === null;
                  return (
                    <tr
                      key={row.id}
                      className={`hover:bg-[#F7F7F4]/60 ${
                        stale ? 'bg-[#FDF5F5]/45' : missing ? 'bg-[#FCF6EA]/30' : ''
                      }`}
                    >
                      <td className="px-3.5 py-2.5">
                        {row.isDefault ? (
                          <span className="font-medium text-[#1F2328]">{row.name}</span>
                        ) : (
                          <input
                            type="text"
                            value={row.name}
                            onChange={(e) => updateRow(row.id, { name: e.target.value })}
                            className="w-full min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none"
                          />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.isDefault ? (
                          <span className="text-xs text-[#5C636B]">{row.unit}</span>
                        ) : (
                          <input
                            type="text"
                            value={row.unit}
                            onChange={(e) => updateRow(row.id, { unit: e.target.value })}
                            className="w-full min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-xs focus:border-[#2F5D62] focus:outline-none"
                          />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          dir="ltr"
                          min={0}
                          step="any"
                          value={row.price === null ? '' : String(row.price)}
                          onChange={(e) => handlePriceChange(row, e.target.value)}
                          placeholder="—"
                          aria-label={`سعر ${row.name}`}
                          className={`w-full min-h-[36px] rounded-lg border bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:outline-none ${
                            missing
                              ? 'border-[#E9CFA3] focus:border-[#A86512]'
                              : 'border-[#D9D9D4] focus:border-[#2F5D62]'
                          }`}
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="text"
                          value={row.supplier}
                          onChange={(e) => updateRow(row.id, { supplier: e.target.value })}
                          aria-label={`مورّد ${row.name}`}
                          className="w-full min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm focus:border-[#2F5D62] focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="tabular-nums text-[#5C636B]">
                            {formatShortDateAr(row.updatedAt)}
                          </span>
                          {stale && (
                            <span
                              title="أقدم من 30 يوماً"
                              className="inline-flex items-center gap-0.5 text-[#B43E3E] font-medium"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {row.kind === 'transport' ? (
                          <input
                            type="checkbox"
                            checked={Boolean(row.includesCrane)}
                            onChange={(e) =>
                              updateRow(row.id, { includesCrane: e.target.checked })
                            }
                            aria-label={`يشمل الكرين ${row.name}`}
                            className="h-4 w-4 accent-[#2F5D62] cursor-pointer"
                          />
                        ) : (
                          <span className="text-xs text-[#788088]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {row.kind === 'crane' ? (
                          <input
                            type="number"
                            dir="ltr"
                            min={0}
                            step="any"
                            value={row.minHours === null || row.minHours === undefined ? '' : String(row.minHours)}
                            onChange={(e) => handleMinHoursChange(row, e.target.value)}
                            placeholder="0"
                            aria-label="الحد الأدنى"
                            className="w-full min-h-[36px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-sm tabular-nums focus:border-[#2F5D62] focus:outline-none"
                          />
                        ) : (
                          <span className="text-xs text-[#788088]">—</span>
                        )}
                      </td>
                      <td className="px-2 py-2.5 text-center">
                        {!row.isDefault && (
                          <button
                            type="button"
                            onClick={() => handleDeleteRow(row.id)}
                            aria-label={`حذف ${row.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#788088] hover:bg-[#F8EAEA] hover:text-[#B43E3E] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#EBEBE8] bg-[#F7F7F4] px-5 py-3.5">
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
            onClick={handleSave}
            className="min-h-[42px] rounded-xl bg-[#2F5D62] px-6 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-60 cursor-pointer"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}
