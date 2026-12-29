import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Send,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import type { PublicAuthUser } from '../services/authService';
import {
  HANDOVER_KIND_LABELS,
  HANDOVER_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  type BoqItem,
  type Claim,
  type DailySiteReport,
  type HandoverRequest,
  type Project,
  type PurchaseOrder,
} from '../types/erp';

interface ExternalPortalViewProps {
  country: CountryProfile;
  sessionUser: PublicAuthUser;
  projects: Project[];
  claims: Claim[];
  dailyReports: DailySiteReport[];
  boqItems: BoqItem[];
  handoverRequests: HandoverRequest[];
  purchaseOrders: PurchaseOrder[];
  onSubmitClientNote: (projectName: string, note: string) => Promise<void>;
  onConsultantDecideHandover: (
    handoverId: string,
    decision: 'approved' | 'modifications_required' | 'rejected',
    consultantNotes: string,
    warrantyMonths?: number
  ) => Promise<void>;
  onSupplierAction: (
    poId: string,
    action: 'quote' | 'dispatch',
    quotedAmount?: number,
    deliveryDate?: string,
    notes?: string
  ) => Promise<void>;
}

export function ExternalPortalView({
  country,
  sessionUser,
  projects,
  claims,
  dailyReports,
  boqItems,
  handoverRequests,
  purchaseOrders,
  onSubmitClientNote,
  onConsultantDecideHandover,
  onSupplierAction,
}: ExternalPortalViewProps) {
  const [noteProj, setNoteProj] = useState(projects[0]?.name ?? '');
  const [clientNote, setClientNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  // Consultant notes draft
  const [consNotes, setConsNotes] = useState<Record<string, string>>({});
  const [consWarranty, setConsWarranty] = useState<Record<string, string>>({});

  // Supplier quote draft
  const [quoteAmounts, setQuoteAmounts] = useState<Record<string, string>>({});
  const [quoteDates, setQuoteDates] = useState<Record<string, string>>({});

  const assignedIds = sessionUser.assignedProjectIds ?? [];
  const assignedNames = sessionUser.assignedProjectNames ?? [];

  const matchesAssignedProject = (projId?: string, projName?: string) => {
    if (assignedIds.length === 0 && assignedNames.length === 0) return true;
    if (projId && assignedIds.includes(projId)) return true;
    if (projName && assignedNames.some((n) => n === projName || projName.includes(n))) return true;
    return false;
  };

  const scopedProjects = projects.filter((p) => matchesAssignedProject(p.id, p.name));
  const scopedClaims = claims.filter(
    (c) =>
      matchesAssignedProject(c.projectId, c.projectName) &&
      (c.status === 'approved' || c.status === 'collected')
  );
  const scopedHandovers = handoverRequests.filter((h) =>
    matchesAssignedProject(h.projectId, h.projectName)
  );
  const scopedReports = dailyReports.filter((r) =>
    matchesAssignedProject(r.projectId, r.projectName)
  );
  const scopedBoq = boqItems.filter((b) => matchesAssignedProject(b.projectId));

  const roleTitle =
    sessionUser.role === 'client'
      ? 'بوابة العميل لمتابعة المشروع'
      : sessionUser.role === 'consultant'
        ? 'بوابة الاستشاري الهندسي المشرف'
        : 'بوابة المورّد وطلبات التوريد';

  const handleClientNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientNote.trim()) return;
    setBusy(true);
    try {
      await onSubmitClientNote(noteProj || scopedProjects[0]?.name || 'المشروع', clientNote.trim());
      setClientNote('');
      setFeedback('تم إرسال ملاحظتكم إلى إدارة الشركة وسُجلت في سجل المتابعة.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pine-tint text-pine flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs font-semibold text-pine">{roleTitle}</span>
            <h2 className="font-headline text-xl font-bold text-ink-dark">{sessionUser.name}</h2>
            <p className="text-xs text-ink-mid">
              {sessionUser.jobTitle} · بوابة خارجية معزولة تماماً عن البيانات المالية والإدارية الداخلية
            </p>
          </div>
        </div>
      </section>

      {feedback && (
        <div className="p-3.5 rounded-2xl bg-pine-tint border border-pine text-xs font-semibold text-pine">
          {feedback}
        </div>
      )}

      {/* CLIENT PORTAL */}
      {sessionUser.role === 'client' && (
        <div className="flex flex-col gap-6">
          <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-4">
            <h3 className="font-headline text-lg font-bold text-ink-dark">
              تقدم الأعمال ونسب الإنجاز ({scopedProjects.length})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scopedProjects.map((p) => {
                const approvedWarranty = scopedHandovers.find(
                  (h) => h.projectId === p.id && h.status === 'approved' && h.warrantyEndDate
                );
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl p-5 bg-travertine border border-sand-border flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-pine">{p.code}</span>
                      <span className="text-xs font-semibold text-ink-dark">
                        {PROJECT_STATUS_LABELS[p.status]}
                      </span>
                    </div>
                    <h4 className="font-title text-base font-bold text-ink-dark">{p.name}</h4>
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span>نسبة الإنجاز المعتمدة</span>
                      <strong className="text-pine">{p.progress}%</strong>
                    </div>
                    <div className="w-full h-2.5 bg-sand-soft rounded-full overflow-hidden">
                      <div className="h-full bg-pine rounded-full" style={{ width: `${p.progress}%` }} />
                    </div>
                    <p className="text-xs text-ink-mid">{p.milestoneNote || 'الأعمال جارية وفق المخطط.'}</p>
                    {approvedWarranty && (
                      <div className="rounded-xl bg-pine-tint p-2.5 text-xs font-semibold text-pine flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          الضمان التعاقدي ساري حتى {approvedWarranty.warrantyEndDate}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-4">
            <h3 className="font-headline text-lg font-bold text-ink-dark">
              المستخلصات والفواتير المعتمدة ({scopedClaims.length})
            </h3>
            <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-sand-soft text-ink-soft">
                    <th className="py-3 px-4 font-semibold">المستخلص</th>
                    <th className="py-3 px-4 font-semibold">المشروع</th>
                    <th className="py-3 px-4 font-semibold">الإجمالي (شامل الضريبة)</th>
                    <th className="py-3 px-4 font-semibold">تاريخ الاستحقاق</th>
                    <th className="py-3 px-4 font-semibold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-soft">
                  {scopedClaims.map((cl) => (
                    <tr key={cl.id}>
                      <td className="py-3 px-4 font-mono font-bold">{cl.claimNumber}</td>
                      <td className="py-3 px-4">{cl.projectName}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {formatFullCurrency(cl.amount * (1 + country.vatRate / 100), country)}
                      </td>
                      <td className="py-3 px-4 font-mono">{cl.dueDate}</td>
                      <td className="py-3 px-4 font-semibold text-pine">
                        {cl.status === 'collected' ? 'مسدد' : 'معتمد'}
                      </td>
                    </tr>
                  ))}
                  {scopedClaims.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-ink-mid">
                        لا توجد فواتير معتمدة حتى الآن.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-3">
            <h3 className="font-headline text-base font-bold text-ink-dark">إرسال ملاحظة أو استفسار لإدارة المشروع</h3>
            <form onSubmit={(e) => void handleClientNoteSubmit(e)} className="flex flex-wrap gap-2">
              <select
                value={noteProj}
                onChange={(e) => setNoteProj(e.target.value)}
                className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs"
              >
                {scopedProjects.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                value={clientNote}
                onChange={(e) => setClientNote(e.target.value)}
                placeholder="اكتب ملاحظتك حول التشطيبات أو الجدول..."
                className="flex-1 min-w-[220px] px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>إرسال</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* CONSULTANT PORTAL */}
      {sessionUser.role === 'consultant' && (
        <div className="flex flex-col gap-6">
          <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-4">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-pine" />
              <h3 className="font-headline text-lg font-bold text-ink-dark">
                طلبات الفحص والاستلام الهندسي ({scopedHandovers.length})
              </h3>
            </div>
            <div className="flex flex-col gap-3">
              {scopedHandovers.map((ho) => (
                <div
                  key={ho.id}
                  className={`rounded-2xl p-4 border flex flex-col gap-3 text-xs ${
                    ho.status === 'pending'
                      ? 'bg-travertine border-pine'
                      : 'bg-travertine border-sand-border'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-pine">{HANDOVER_KIND_LABELS[ho.kind]}</span>
                      <h4 className="font-title text-sm font-bold text-ink-dark">
                        {ho.projectName} — {ho.title}
                      </h4>
                    </div>
                    <span className="font-bold text-ink-dark">{HANDOVER_STATUS_LABELS[ho.status]}</span>
                  </div>
                  <p className="text-ink-mid">{ho.scopeSummary}</p>

                  {ho.status === 'pending' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-sand-soft items-end">
                      <input
                        type="text"
                        placeholder="ملاحظات الفحص والمطابقة الهندسية..."
                        value={consNotes[ho.id] ?? ''}
                        onChange={(e) => setConsNotes((p) => ({ ...p, [ho.id]: e.target.value }))}
                        className="sm:col-span-2 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
                      />
                      <input
                        type="number"
                        min={0}
                        max={120}
                        placeholder="مدة الضمان بالأشهر (12)"
                        value={consWarranty[ho.id] ?? String(ho.warrantyMonths ?? 12)}
                        onChange={(e) => setConsWarranty((p) => ({ ...p, [ho.id]: e.target.value }))}
                        className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border tabular-nums"
                      />
                      <div className="sm:col-span-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onConsultantDecideHandover(
                                ho.id,
                                'approved',
                                consNotes[ho.id] || 'مطابق للمواصفات المعتمدة.',
                                Number(consWarranty[ho.id] ?? 12)
                              );
                              setFeedback('تم اعتماد الفحص الهندسي وتوثيقه في ملف المشروع.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-pine text-ivory-card font-semibold"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>اعتماد الاستلام</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            try {
                              await onConsultantDecideHandover(
                                ho.id,
                                'modifications_required',
                                consNotes[ho.id] || 'يلزم استكمال الملاحظات قبل الاعتماد.'
                              );
                              setFeedback('تم إرجاع الطلب بملاحظات التعديل المطلوبة.');
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-terracotta text-ivory-card font-semibold"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>طلب تعديلات فنية</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    ho.consultantNotes && (
                      <p className="text-ink-dark bg-ivory-card rounded-lg p-2.5">
                        <strong>قرار الاستشاري:</strong> {ho.consultantNotes}
                        {ho.warrantyEndDate ? ` · ضمان حتى ${ho.warrantyEndDate}` : ''}
                      </p>
                    )
                  )}
                </div>
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-pine" />
                <h4 className="font-headline text-base font-bold text-ink-dark">التقارير اليومية الميدانية ({scopedReports.length})</h4>
              </div>
              {scopedReports.map((r) => (
                <div key={r.id} className="p-3.5 rounded-xl bg-travertine border border-sand-border text-xs flex flex-col gap-1">
                  <div className="flex justify-between font-semibold text-ink-dark">
                    <span>{r.projectName}</span>
                    <span className="font-mono text-pine">{r.reportDate}</span>
                  </div>
                  <p className="text-ink-mid">{r.workCompleted}</p>
                </div>
              ))}
            </section>

            <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-3">
              <h4 className="font-headline text-base font-bold text-ink-dark">جدول الكميات الهندسي (كميات فقط)</h4>
              {scopedBoq.map((b) => (
                <div key={b.id} className="p-3 rounded-xl bg-travertine border border-sand-border text-xs flex justify-between items-center">
                  <div>
                    <span className="font-mono text-pine ml-1.5">{b.code}</span>
                    <strong className="text-ink-dark">{b.description}</strong>
                  </div>
                  <span className="tabular-nums font-semibold">
                    منفذ {b.actualQty} / {b.estimatedQty} {b.unit}
                  </span>
                </div>
              ))}
            </section>
          </div>
        </div>
      )}

      {/* SUPPLIER PORTAL */}
      {sessionUser.role === 'supplier' && (
        <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Truck className="w-5 h-5 text-pine" />
            <h3 className="font-headline text-lg font-bold text-ink-dark">
              طلبات التسعير وأوامر الشراء ({purchaseOrders.length})
            </h3>
          </div>

          <div className="flex flex-col gap-3">
            {purchaseOrders.map((po) => (
              <div
                key={po.id}
                className="rounded-2xl p-4 bg-travertine border border-sand-border flex flex-col gap-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-pine">{po.poNumber}</span>
                    <h4 className="font-title text-sm font-bold text-ink-dark mt-0.5">
                      {po.itemSummary} — {po.quantity} {po.unit}
                    </h4>
                    <span className="text-ink-mid">المشروع المستفيد: {po.projectName}</span>
                  </div>
                  <span className="font-bold text-pine">
                    {po.status === 'rfq'
                      ? 'مطلوب تقديم عرض سعر'
                      : po.status === 'quoted'
                        ? 'تم تقديم السعر — بانتظار التعميد'
                        : po.status === 'approved'
                          ? 'مُعمّد — جاهز للشحن'
                          : po.status === 'dispatched'
                            ? 'تم الشحن — بانتظار الاستلام'
                            : 'تم التوريد والاستلام'}
                  </span>
                </div>

                {po.status === 'rfq' && (
                  <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-sand-soft">
                    <label className="flex flex-col gap-1 font-semibold">
                      <span>عرض السعر الإجمالي ({country.currencySymbol})</span>
                      <input
                        type="number"
                        min={1}
                        value={quoteAmounts[po.id] ?? String(po.quotedAmount)}
                        onChange={(e) => setQuoteAmounts((p) => ({ ...p, [po.id]: e.target.value }))}
                        className="px-3 py-1.5 rounded-lg bg-ivory-card border border-sand-border tabular-nums"
                      />
                    </label>
                    <label className="flex flex-col gap-1 font-semibold">
                      <span>موعد التوريد المتوقع</span>
                      <input
                        type="date"
                        value={quoteDates[po.id] ?? po.deliveryDate ?? '2026-12-22'}
                        onChange={(e) => setQuoteDates((p) => ({ ...p, [po.id]: e.target.value }))}
                        className="px-3 py-1.5 rounded-lg bg-ivory-card border border-sand-border"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onSupplierAction(
                            po.id,
                            'quote',
                            Number(quoteAmounts[po.id] ?? po.quotedAmount),
                            quoteDates[po.id] ?? po.deliveryDate
                          );
                          setFeedback(`تم إرسال عرض السعر لأمر ${po.poNumber} بنجاح.`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-pine text-ivory-card font-semibold"
                    >
                      تقديم عرض السعر
                    </button>
                  </div>
                )}

                {po.status === 'approved' && (
                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onSupplierAction(po.id, 'dispatch');
                          setFeedback(`تم تأكيد شحن الطلبية ${po.poNumber} نحو مخزن الشركة.`);
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-terracotta text-ivory-card font-semibold"
                    >
                      <Truck className="w-3.5 h-3.5" />
                      <span>تأكيد الشحن وإرسال بوليصة التوريد</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
