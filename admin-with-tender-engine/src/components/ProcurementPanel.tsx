import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  Boxes,
  CheckCircle2,
  PackageCheck,
  Plus,
  QrCode,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { formatCompactCurrency, formatFullCurrency, type CountryProfile } from '../data/countries';
import type {
  ExternalParty,
  InventoryItem,
  Project,
  PurchaseOrder,
  PurchaseRequest,
} from '../types/erp';

interface ProcurementPanelProps {
  country: CountryProfile;
  projects: Project[];
  inventoryItems: InventoryItem[];
  purchaseRequests: PurchaseRequest[];
  purchaseOrders: PurchaseOrder[];
  suppliers: ExternalParty[];
  approvalLimit: number;
  canManage: boolean;
  onOpenQrTag: (payload: { code: string; title: string; subtitle: string; location: string }) => void;
  onUpsertInventory: (input: {
    sku?: string;
    name: string;
    category: string;
    unit: string;
    quantity: number;
    minThreshold: number;
    unitCost: number;
    location: string;
  }) => Promise<void>;
  onIssueStock: (itemId: string, quantity: number, projectName: string) => Promise<void>;
  onSubmitPurchaseRequest: (input: {
    projectId?: string;
    projectName: string;
    itemName: string;
    inventoryItemId?: string;
    quantity: number;
    unit: string;
    estimatedCost: number;
    stockWarningAck?: boolean;
    fulfillFromStock?: boolean;
    supplierId?: string;
    supplierName?: string;
    notes?: string;
  }) => Promise<void>;
  onPurchaseOrderAction: (
    poId: string,
    action: 'approve_quote' | 'receive'
  ) => Promise<void>;
}

export function ProcurementPanel({
  country,
  projects,
  inventoryItems,
  purchaseRequests,
  purchaseOrders,
  suppliers,
  approvalLimit,
  canManage,
  onOpenQrTag,
  onUpsertInventory,
  onIssueStock,
  onSubmitPurchaseRequest,
  onPurchaseOrderAction,
}: ProcurementPanelProps) {
  const [subView, setSubView] = useState<'inventory' | 'requests' | 'orders'>('inventory');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // Inventory add form
  const [showAddInv, setShowAddInv] = useState(false);
  const [invSku, setInvSku] = useState('');
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState('مواد إنشائية');
  const [invUnit, setInvUnit] = useState('طن');
  const [invQty, setInvQty] = useState('50');
  const [invMin, setInvMin] = useState('15');
  const [invCost, setInvCost] = useState('2500');
  const [invLoc, setInvLoc] = useState('المستودع المركزي');

  // Stock Issue inline
  const [issueItemId, setIssueItemId] = useState<string | null>(null);
  const [issueQty, setIssueQty] = useState('5');
  const [issueProj, setIssueProj] = useState(projects[0]?.name ?? 'الموقع العام');

  // Purchase request form
  const [prProjId, setPrProjId] = useState(projects[0]?.id ?? '');
  const [prInvId, setPrInvId] = useState('');
  const [prItemName, setPrItemName] = useState('');
  const [prQty, setPrQty] = useState('10');
  const [prUnit, setPrUnit] = useState('طن');
  const [prEstCost, setPrEstCost] = useState('25000');
  const [prSupplierId, setPrSupplierId] = useState(suppliers[0]?.id ?? '');
  const [prNotes, setPrNotes] = useState('');
  const [stockWarnConfirm, setStockWarnConfirm] = useState(false);

  const matchedStockItem =
    inventoryItems.find((i) => i.id === prInvId) ??
    inventoryItems.find((i) =>
      prItemName.trim().length >= 2 &&
      i.name.toLowerCase().includes(prItemName.trim().toLowerCase())
    );
  const hasStockAvailable = Boolean(matchedStockItem && matchedStockItem.quantity > 0);
  const exceedsLimit = (Number(prEstCost) || 0) > approvalLimit;

  const lowStockItems = inventoryItems.filter((i) => i.quantity <= i.minThreshold);

  const handleAddInventory = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await onUpsertInventory({
        sku: invSku.trim() || undefined,
        name: invName.trim(),
        category: invCat.trim(),
        unit: invUnit.trim(),
        quantity: Math.max(0, Number(invQty) || 0),
        minThreshold: Math.max(0, Number(invMin) || 0),
        unitCost: Math.max(0, Number(invCost) || 0),
        location: invLoc.trim(),
      });
      setInvName('');
      setInvSku('');
      setShowAddInv(false);
      setStatusMsg('تم تسجيل الصنف في المخزن وإصدار رمز QR له تلقائياً.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر إضافة الصنف.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueSubmit = async (itemId: string) => {
    setErrMsg('');
    setBusy(true);
    try {
      await onIssueStock(itemId, Math.max(1, Number(issueQty) || 1), issueProj);
      setIssueItemId(null);
      setStatusMsg('تم صرف الكمية من المخزن وتوجيهها للمشروع.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر صرف الكمية.');
    } finally {
      setBusy(false);
    }
  };

  const submitPr = async (fulfillFromStock: boolean) => {
    setErrMsg('');
    setStatusMsg('');
    const selectedProj = projects.find((p) => p.id === prProjId);
    const chosenName = prItemName.trim() || matchedStockItem?.name || '';
    if (!chosenName) {
      setErrMsg('يرجى كتابة اسم الصنف أو اختياره من قائمة المخزن.');
      return;
    }
    if (!fulfillFromStock && hasStockAvailable && !stockWarnConfirm) {
      setErrMsg('تنبيه المخزن نشط: الصنف متوفر بالمستودع. اختر الصرف الداخلي أو فعّل تأكيد الاستمرار بالشراء.');
      return;
    }
    const chosenSupplier = suppliers.find((s) => s.id === prSupplierId);
    setBusy(true);
    try {
      await onSubmitPurchaseRequest({
        projectId: selectedProj?.id,
        projectName: selectedProj?.name ?? 'المشتريات العامة',
        itemName: chosenName,
        inventoryItemId: matchedStockItem?.id,
        quantity: Math.max(1, Number(prQty) || 1),
        unit: prUnit.trim() || matchedStockItem?.unit || 'وحدة',
        estimatedCost: Math.max(0, Number(prEstCost) || 0),
        stockWarningAck: stockWarnConfirm,
        fulfillFromStock,
        supplierId: chosenSupplier?.id,
        supplierName: chosenSupplier?.organization ?? chosenSupplier?.name,
        notes: prNotes.trim() || undefined,
      });
      setPrItemName('');
      setPrInvId('');
      setPrNotes('');
      setStockWarnConfirm(false);
      setStatusMsg(
        fulfillFromStock
          ? 'تم الصرف المباشر من المخزن الداخلي وإغلاق طلب الشراء لتوفير السيولة.'
          : exceedsLimit
            ? 'طلب الشراء يتجاوز سقف صلاحيتك وتم رفعه لصندوق موافقات المالك.'
            : 'تم اعتماد طلب الشراء وتحويله لأمر شراء/تسعير عند المورّد.'
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر إرسال طلب الشراء.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border">
          <button
            type="button"
            onClick={() => setSubView('inventory')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              subView === 'inventory' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Boxes className="w-3.5 h-3.5" />
            <span>المخزون وأكواد QR ({inventoryItems.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('requests')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              subView === 'requests' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>طلبات الشراء والفحص المخزني ({purchaseRequests.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('orders')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              subView === 'orders' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>أوامر الشراء والتوريد PO ({purchaseOrders.length})</span>
          </button>
        </div>

        {subView === 'inventory' && canManage && (
          <button
            type="button"
            onClick={() => setShowAddInv((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة صنف للمخزن</span>
          </button>
        )}
      </div>

      {lowStockItems.length > 0 && (
        <div className="rounded-xl bg-terracotta-tint border border-terracotta p-3.5 flex items-center gap-2 text-xs font-semibold text-terracotta">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            تنبيه نقص مخزون: يوجد {lowStockItems.length} أصناف وصلت للحد الحرج ({lowStockItems.map((i) => i.name).join('، ')}).
          </span>
        </div>
      )}

      {(statusMsg || errMsg) && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold ${
            errMsg
              ? 'bg-terracotta-tint border-terracotta text-terracotta'
              : 'bg-pine-tint border-pine text-pine'
          }`}
        >
          {errMsg || statusMsg}
        </div>
      )}

      {/* SUBVIEW 1: INVENTORY & QR */}
      {subView === 'inventory' && (
        <div className="flex flex-col gap-4">
          {showAddInv && (
            <form
              onSubmit={(e) => void handleAddInventory(e)}
              className="rounded-2xl bg-travertine border border-pine p-4 grid grid-cols-1 sm:grid-cols-4 gap-3"
            >
              <input
                type="text"
                placeholder="رمز الصنف SKU (اختياري)"
                value={invSku}
                onChange={(e) => setInvSku(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
              />
              <input
                type="text"
                required
                placeholder="اسم المادة / الصنف"
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <input
                type="text"
                required
                placeholder="التصنيف"
                value={invCat}
                onChange={(e) => setInvCat(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <input
                type="text"
                required
                placeholder="الوحدة (طن، متر، كيس)"
                value={invUnit}
                onChange={(e) => setInvUnit(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <input
                type="number"
                min={0}
                required
                placeholder="الكمية المتوفرة"
                value={invQty}
                onChange={(e) => setInvQty(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                required
                placeholder="الحد الأدنى للتنبيه"
                value={invMin}
                onChange={(e) => setInvMin(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
              <input
                type="number"
                min={0}
                required
                placeholder={`تكلفة الوحدة (${country.currencySymbol})`}
                value={invCost}
                onChange={(e) => setInvCost(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
              />
              <input
                type="text"
                required
                placeholder="المخزن / الرف"
                value={invLoc}
                onChange={(e) => setInvLoc(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
              >
                حفظ وإصدار QR
              </button>
            </form>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-sand-soft text-ink-soft">
                  <th className="py-3 px-4 font-semibold">الصنف ورمز QR</th>
                  <th className="py-3 px-4 font-semibold">التصنيف والموقع</th>
                  <th className="py-3 px-4 font-semibold">الرصيد المتاح</th>
                  <th className="py-3 px-4 font-semibold">حد الأمان</th>
                  <th className="py-3 px-4 font-semibold">سعر الوحدة</th>
                  <th className="py-3 px-4 font-semibold">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {inventoryItems.map((item) => {
                  const isLow = item.quantity <= item.minThreshold;
                  return (
                    <tr key={item.id} className={isLow ? 'bg-terracotta-tint/45' : 'hover:bg-ivory-card/60'}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink-dark">{item.name}</div>
                        <div className="font-mono text-[11px] text-pine">
                          {item.sku} · {item.qrTag}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-ink-mid">
                        <div>{item.category}</div>
                        <div className="text-[11px] text-ink-soft">{item.location}</div>
                      </td>
                      <td className="py-3 px-4 font-bold tabular-nums whitespace-nowrap">
                        <span className={isLow ? 'text-terracotta' : 'text-pine'}>
                          {item.quantity} {item.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 tabular-nums text-ink-mid">
                        {item.minThreshold} {item.unit}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        {formatFullCurrency(item.unitCost, country)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onOpenQrTag({
                                code: item.qrTag,
                                title: item.name,
                                subtitle: `${item.sku} · ${item.category}`,
                                location: item.location,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-ink-dark hover:border-pine font-semibold"
                          >
                            <QrCode className="w-3.5 h-3.5 text-pine" />
                            <span>QR</span>
                          </button>
                          {canManage && item.quantity > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setIssueItemId(issueItemId === item.id ? null : item.id);
                                setIssueQty('1');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pine text-ivory-card font-semibold"
                            >
                              <ArrowDownToLine className="w-3.5 h-3.5" />
                              <span>صرف لموقع</span>
                            </button>
                          )}
                        </div>
                        {issueItemId === item.id && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 bg-ivory-card p-2 rounded-lg border border-sand-border">
                            <input
                              type="number"
                              min={1}
                              max={item.quantity}
                              value={issueQty}
                              onChange={(e) => setIssueQty(e.target.value)}
                              className="w-16 px-2 py-1 rounded bg-travertine border border-sand-border tabular-nums"
                            />
                            <input
                              type="text"
                              value={issueProj}
                              onChange={(e) => setIssueProj(e.target.value)}
                              className="w-36 px-2 py-1 rounded bg-travertine border border-sand-border"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleIssueSubmit(item.id)}
                              className="px-2.5 py-1 rounded bg-terracotta text-ivory-card font-semibold"
                            >
                              تأكيد
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: PURCHASE REQUESTS WITH AUTO STOCK CHECK */}
      {subView === 'requests' && (
        <div className="flex flex-col gap-5">
          {canManage && (
            <div className="rounded-2xl bg-travertine border border-sand-border p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h5 className="font-title text-sm font-bold text-ink-dark">
                  طلب شراء مواد مع فحص الرصيد المخزني قبل الشراء
                </h5>
                <span className="text-[11px] text-ink-mid tabular-nums">
                  سقف صلاحيتك المباشر: {formatCompactCurrency(approvalLimit, country)}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>ربط بصنف مخزني (اختياري)</span>
                  <select
                    value={prInvId}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPrInvId(val);
                      setStockWarnConfirm(false);
                      const found = inventoryItems.find((i) => i.id === val);
                      if (found) {
                        setPrItemName(found.name);
                        setPrUnit(found.unit);
                        setPrEstCost(String(found.unitCost * (Number(prQty) || 1)));
                      }
                    }}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                  >
                    <option value="">إدخال مادة جديدة / غير مدرجة بالمخزن</option>
                    {inventoryItems.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} (المتوفر: {i.quantity} {i.unit})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>المادة المطلوبة</span>
                  <input
                    type="text"
                    value={prItemName}
                    onChange={(e) => {
                      setPrItemName(e.target.value);
                      setStockWarnConfirm(false);
                    }}
                    placeholder="اكتب اسم المادة..."
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                  />
                </label>
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>المشروع الطالب</span>
                  <select
                    value={prProjId}
                    onChange={(e) => setPrProjId(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>الكمية</span>
                  <input
                    type="number"
                    min={1}
                    value={prQty}
                    onChange={(e) => setPrQty(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>الوحدة</span>
                  <input
                    type="text"
                    value={prUnit}
                    onChange={(e) => setPrUnit(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                  />
                </label>
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>التكلفة التقديرية ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    value={prEstCost}
                    onChange={(e) => setPrEstCost(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1 font-semibold text-ink-dark">
                  <span>المورّد المرشح</span>
                  <select
                    value={prSupplierId}
                    onChange={(e) => setPrSupplierId(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                  >
                    <option value="">مورّد مفتوح / عام</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.organization} ({s.specialty || s.name})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {hasStockAvailable && matchedStockItem && (
                <div className="rounded-xl bg-terracotta-tint border border-terracotta p-4 flex flex-col gap-2 text-xs">
                  <div className="font-bold text-terracotta flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    <span>
                      تنبيه مخزني ذكي: الصنف "{matchedStockItem.name}" متوفر حالياً في المخزن بكمية (
                      {matchedStockItem.quantity} {matchedStockItem.unit})!
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void submitPr(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-pine text-ivory-card font-semibold"
                    >
                      <ArrowDownToLine className="w-3.5 h-3.5" />
                      <span>توفير السيولة: الصرف مباشرة من المخزن</span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 text-ink-dark font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={stockWarnConfirm}
                        onChange={(e) => setStockWarnConfirm(e.target.checked)}
                        className="accent-terracotta w-4 h-4"
                      />
                      <span>رغم التوفر بالمخزن، أؤكد وجود حاجة فعلية للشراء</span>
                    </label>
                  </div>
                </div>
              )}

              {exceedsLimit && (
                <p className="text-[11px] font-semibold text-terracotta">
                  ملاحظة الصلاحيات: المبلغ يتجاوز سقفك المالي، لذا سيُعلّق الطلب لحين موافقة المالك في لوحة التحكم.
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <input
                  type="text"
                  value={prNotes}
                  onChange={(e) => setPrNotes(e.target.value)}
                  placeholder="ملاحظات التسليم ومواصفات التوريد..."
                  className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submitPr(false)}
                  className="px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                >
                  {exceedsLimit ? 'إرسال طلب الشراء لاعتماد المالك' : 'اعتماد وإصدار أمر شراء PO'}
                </button>
              </div>
            </div>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-sand-soft text-ink-soft">
                  <th className="py-3 px-4 font-semibold">الرمز والصنف</th>
                  <th className="py-3 px-4 font-semibold">المشروع</th>
                  <th className="py-3 px-4 font-semibold">الكمية</th>
                  <th className="py-3 px-4 font-semibold">التكلفة المقدرة</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {purchaseRequests.map((pr) => (
                  <tr key={pr.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark">{pr.itemName}</div>
                      <div className="font-mono text-[11px] text-ink-soft">
                        {pr.code} · طالب الطلب: {pr.requestedBy}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-ink-mid">{pr.projectName}</td>
                    <td className="py-3 px-4 tabular-nums">
                      {pr.quantity} {pr.unit}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                      {formatFullCurrency(pr.estimatedCost, country)}
                    </td>
                    <td className="py-3 px-4 font-semibold">
                      <span
                        className={
                          pr.status === 'fulfilled_from_stock' || pr.status === 'ordered' || pr.status === 'approved'
                            ? 'text-pine'
                            : pr.status === 'rejected'
                              ? 'text-terracotta'
                              : 'text-ink-dark'
                        }
                      >
                        {pr.status === 'pending_gm'
                          ? 'بانتظار موافقة المالك'
                          : pr.status === 'ordered'
                            ? 'أُصدر أمر شراء PO'
                            : pr.status === 'fulfilled_from_stock'
                              ? 'تم الصرف من المخزن'
                              : pr.status === 'rejected'
                                ? 'مرفوض'
                                : 'معتمد'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: PURCHASE ORDERS LIFECYCLE */}
      {subView === 'orders' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-sand-soft text-ink-soft">
                <th className="py-3 px-4 font-semibold">أمر الشراء والمورّد</th>
                <th className="py-3 px-4 font-semibold">الصنف والمشروع</th>
                <th className="py-3 px-4 font-semibold">المبلغ</th>
                <th className="py-3 px-4 font-semibold">الحالة</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {purchaseOrders.map((po) => (
                <tr key={po.id}>
                  <td className="py-3 px-4">
                    <div className="font-mono font-bold text-pine">{po.poNumber}</div>
                    <div className="text-ink-dark font-semibold">{po.supplierName}</div>
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink-dark">
                      {po.itemSummary} ({po.quantity} {po.unit})
                    </div>
                    <div className="text-[11px] text-ink-soft">{po.projectName}</div>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap font-semibold">
                    {formatFullCurrency(po.quotedAmount, country)}
                  </td>
                  <td className="py-3 px-4 font-semibold text-pine">
                    {po.status === 'rfq'
                      ? 'طلب تسعير RFQ'
                      : po.status === 'quoted'
                        ? 'تم التسعير من المورّد'
                        : po.status === 'approved'
                          ? 'معتمد للتوريد'
                          : po.status === 'dispatched'
                            ? 'تم الشحن في الطريق'
                            : 'تم الاستلام والتخزين'}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      {canManage && po.status === 'quoted' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onPurchaseOrderAction(po.id, 'approve_quote')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pine text-ivory-card font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>اعتماد عرض المورّد</span>
                        </button>
                      )}
                      {canManage && (po.status === 'approved' || po.status === 'dispatched') && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onPurchaseOrderAction(po.id, 'receive')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-terracotta text-ivory-card font-semibold"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          <span>تأكيد الاستلام بالمخزن</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {purchaseOrders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-ink-mid">
                    لا توجد أوامر شراء صادرة بعد.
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
