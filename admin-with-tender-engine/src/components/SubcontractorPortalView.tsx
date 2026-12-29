import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Gavel,
  Handshake,
  Receipt,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import type { SubcontractorPortalSummary } from '../services/portalService';
import type {
  NoticeSeverity,
  SubcontractorBidStatus,
  SubcontractorClaimStatus,
} from '../types/erp';

interface SubcontractorPortalViewProps {
  country: CountryProfile;
  portal: SubcontractorPortalSummary | null;
  onSubmitBid: (input: {
    tenderId: string;
    amount: number;
    durationDays: number;
    notes: string;
  }) => Promise<void>;
  onSubmitInquiry?: (tenderId: string, question: string) => Promise<void>;
  onSubmitClaim: (input: {
    projectName: string;
    contractTitle: string;
    claimNumber: string;
    amount: number;
    notes: string;
  }) => Promise<void>;
  onRespondNotice: (noticeId: string, responseNote: string) => Promise<void>;
}

type PortalTab = 'tenders' | 'bids' | 'claims' | 'notices';

const BID_STATUS_LABELS: Record<SubcontractorBidStatus, string> = {
  pending: 'تحت المراجعة',
  recommended: 'موصى به — بانتظار قرار القيادة',
  awarded: 'تمت الترسية عليكم',
  rejected: 'مرفوض',
};

const CLAIM_STATUS_LABELS: Record<SubcontractorClaimStatus, string> = {
  submitted: 'مرفوع للشركة',
  reviewed: 'مُراجع — بانتظار اعتماد القيادة',
  approved: 'معتمد للصرف',
  paid: 'تم الصرف',
  rejected: 'مرفوض',
};

const SEVERITY_LABELS: Record<NoticeSeverity, string> = {
  warning: 'إنذار تعاقدي',
  hse: 'ملاحظة سلامة HSE',
  delay: 'إنذار تأخير',
};

export function SubcontractorPortalView({
  country,
  portal,
  onSubmitBid,
  onSubmitInquiry,
  onSubmitClaim,
  onRespondNotice,
}: SubcontractorPortalViewProps) {
  const [tab, setTab] = useState<PortalTab>('tenders');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Bid form
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [bidAmount, setBidAmount] = useState('');
  const [bidDays, setBidDays] = useState('45');
  const [bidNotes, setBidNotes] = useState('');
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});

  // Claim form
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [cProject, setCProject] = useState('');
  const [cContract, setCContract] = useState('');
  const [cNum, setCNum] = useState('#1');
  const [cAmount, setCAmount] = useState('');
  const [cNotes, setCNotes] = useState('');

  // Notice response
  const [replyTargetId, setReplyTargetId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');

  const profile = portal?.myProfile;
  const openTenders = portal?.openTenders ?? [];
  const myBids = portal?.myBids ?? [];
  const myClaims = portal?.myClaims ?? [];
  const myNotices = portal?.myNotices ?? [];
  const inquiries = portal?.inquiries ?? [];

  const handleBidSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedTenderId) return;
    setErrMsg('');
    setBusy(true);
    try {
      await onSubmitBid({
        tenderId: selectedTenderId,
        amount: Number(bidAmount) || 0,
        durationDays: Number(bidDays) || 30,
        notes: bidNotes,
      });
      setSelectedTenderId(null);
      setBidAmount('');
      setBidNotes('');
      setTab('bids');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر تقديم العرض.');
    } finally {
      setBusy(false);
    }
  };

  const handleClaimSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      await onSubmitClaim({
        projectName: cProject,
        contractTitle: cContract,
        claimNumber: cNum,
        amount: Number(cAmount) || 0,
        notes: cNotes,
      });
      setShowClaimForm(false);
      setCProject('');
      setCContract('');
      setCAmount('');
      setCNotes('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر رفع المستخلص.');
    } finally {
      setBusy(false);
    }
  };

  const handleNoticeReply = async (e: FormEvent, noticeId: string) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      await onRespondNotice(noticeId, replyText);
      setReplyTargetId(null);
      setReplyText('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر إرسال الرد.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Subcontractor Overview Header */}
      <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pine-tint text-pine flex items-center justify-center shrink-0">
            <Handshake className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-xs font-semibold text-pine">بوابة مقاول الباطن الإلكترونية</span>
            <h2 className="font-headline text-xl font-bold text-ink-dark">
              {profile?.companyName ?? 'منشأة مقاول باطن معتمدة'}
            </h2>
            {profile && (
              <p className="text-xs text-ink-mid">
                {profile.specialty} · سجل تجاري {profile.commercialReg} · المفوض: {profile.contactName}
                {typeof profile.avgRating === 'number' ? ` · تقييم الأداء: ${profile.avgRating.toFixed(1)}/5` : ''}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="px-3.5 py-1.5 rounded-full bg-pine-tint text-pine">
            {openTenders.length} مناقصات متاحة
          </span>
          <span className="px-3.5 py-1.5 rounded-full bg-travertine border border-sand-border text-ink-dark">
            {myClaims.length} مستخلصات
          </span>
          <span
            className={`px-3.5 py-1.5 rounded-full ${
              myNotices.some((n) => n.status === 'open')
                ? 'bg-terracotta-tint text-terracotta'
                : 'bg-travertine border border-sand-border text-ink-mid'
            }`}
          >
            {myNotices.filter((n) => n.status === 'open').length} إنذارات مفتوحة
          </span>
        </div>
      </section>

      {/* Isolated Subcontractor Navigation */}
      <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border">
            <button
              type="button"
              onClick={() => setTab('tenders')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === 'tenders' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>المناقصات المطروحة ({openTenders.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('bids')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === 'bids' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>عروضي المقدمة ({myBids.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('claims')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === 'claims' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>المستخلصات المالية ({myClaims.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('notices')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
                tab === 'notices' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>الإنذارات والإشعارات ({myNotices.length})</span>
            </button>
          </div>

          {tab === 'claims' && (
            <button
              type="button"
              onClick={() => setShowClaimForm((v) => !v)}
              className="px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
            >
              + رفع مستخلص إلكتروني
            </button>
          )}
        </div>

        {errMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-terracotta-tint border border-terracotta text-xs font-semibold text-terracotta"
          >
            {errMsg}
          </div>
        )}

        {tab === 'tenders' && (
          <div className="flex flex-col gap-4">
            {openTenders.map((t) => {
              const alreadyBid = myBids.some((b) => b.tenderId === t.id);
              const isSelected = selectedTenderId === t.id;
              return (
                <div
                  key={t.id}
                  className="rounded-2xl bg-travertine border border-sand-border p-5 flex flex-col gap-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-pine font-semibold">{t.code}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-pine-tint text-pine text-[11px] font-semibold">
                          {t.specialty}
                        </span>
                      </div>
                      <h4 className="font-title text-base font-bold text-ink-dark">{t.title}</h4>
                      <p className="text-xs text-ink-mid">
                        المشروع: {t.projectName} · آخر موعد للتقديم: {t.deadline}
                      </p>
                      <p className="text-xs text-ink-soft">{t.scopeSummary}</p>
                    </div>

                    {alreadyBid ? (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-pine-tint text-pine text-xs font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم تقديم عرضكم</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTenderId(isSelected ? null : t.id);
                          setBidAmount(t.estimatedBudget ? String(t.estimatedBudget) : '');
                        }}
                        className="px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                      >
                        {isSelected ? 'إغلاق النموذج' : 'تقديم عرض فني ومالي'}
                      </button>
                    )}
                  </div>

                  {isSelected && (
                    <form
                      onSubmit={(e) => void handleBidSubmit(e)}
                      className="pt-3 border-t border-sand-soft grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                    >
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>قيمة العرض ({country.currencySymbol})</span>
                        <input
                          type="number"
                          min={1}
                          required
                          value={bidAmount}
                          onChange={(e) => setBidAmount(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>مدة التنفيذ (بالأيام)</span>
                        <input
                          type="number"
                          min={1}
                          required
                          value={bidDays}
                          onChange={(e) => setBidDays(e.target.value)}
                          className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                        <span>ملاحظات واشتراطات فنية</span>
                        <input
                          type="text"
                          value={bidNotes}
                          onChange={(e) => setBidNotes(e.target.value)}
                          placeholder="شامل التوريد والتركيب والضمان"
                          className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={busy}
                        className="py-2 px-4 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>إرسال العرض للشركة</span>
                      </button>
                    </form>
                  )}

                  {/* Q&A Section per Tender */}
                  <div className="pt-2 border-t border-sand-soft flex flex-col gap-2 text-xs">
                    {inquiries
                      .filter((q) => q.tenderId === t.id)
                      .map((q) => (
                        <div key={q.id} className="bg-ivory-card rounded-lg p-2.5 flex flex-col gap-1">
                          <span className="font-semibold text-ink-dark">سؤال: {q.question}</span>
                          {q.answer ? (
                            <span className="text-pine">الرد الرسمي: {q.answer}</span>
                          ) : (
                            <span className="text-ink-soft">بانتظار رد إدارة المناقصات</span>
                          )}
                        </div>
                      ))}
                    {onSubmitInquiry && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={questionDrafts[t.id] ?? ''}
                          onChange={(e) => setQuestionDrafts((p) => ({ ...p, [t.id]: e.target.value }))}
                          placeholder="أرسل استفساراً فنياً حول هذه المناقصة..."
                          className="flex-1 px-3 py-1.5 rounded-lg bg-ivory-card border border-sand-border text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const txt = (questionDrafts[t.id] ?? '').trim();
                            if (!txt) return;
                            setBusy(true);
                            try {
                              await onSubmitInquiry(t.id, txt);
                              setQuestionDrafts((p) => ({ ...p, [t.id]: '' }));
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg border border-pine text-pine font-semibold"
                        >
                          طرح استفسار
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {openTenders.length === 0 && (
              <p className="py-8 text-center text-sm text-ink-mid">
                لا توجد مناقصات مفتوحة لمقاولي الباطن حالياً.
              </p>
            )}
          </div>
        )}

        {tab === 'bids' && (
          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-sand-soft text-xs text-ink-soft">
                  <th className="py-3 px-4 font-semibold">المناقصة</th>
                  <th className="py-3 px-4 font-semibold">قيمة العرض</th>
                  <th className="py-3 px-4 font-semibold">المدة</th>
                  <th className="py-3 px-4 font-semibold">الملاحظات</th>
                  <th className="py-3 px-4 font-semibold">حالة الترسية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {myBids.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark">{b.tenderTitle}</div>
                      <div className="font-mono text-xs text-ink-soft">{b.tenderCode}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                      {formatFullCurrency(b.amount, country)}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">{b.durationDays} يوم</td>
                    <td className="py-3 px-4 text-xs text-ink-mid">{b.notes}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          b.status === 'awarded'
                            ? 'bg-pine-tint text-pine'
                            : b.status === 'rejected'
                              ? 'bg-terracotta-tint text-terracotta'
                              : 'bg-ivory-card border border-sand-border text-ink-dark'
                        }`}
                      >
                        {BID_STATUS_LABELS[b.status]}
                      </span>
                    </td>
                  </tr>
                ))}
                {myBids.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-sm text-ink-mid">
                      لم تقدموا أي عروض أسعار حتى الآن.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'claims' && (
          <div className="flex flex-col gap-4">
            {showClaimForm && (
              <form
                onSubmit={(e) => void handleClaimSubmit(e)}
                className="rounded-2xl bg-travertine border border-pine p-5 flex flex-col gap-3"
              >
                <h5 className="font-title text-sm font-bold text-ink-dark">
                  رفع مستخلص أعمال إلكتروني للاعتماد
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="اسم المشروع"
                    value={cProject}
                    onChange={(e) => setCProject(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="مسمى العقد / البند"
                    value={cContract}
                    onChange={(e) => setCContract(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                  />
                  <input
                    type="text"
                    required
                    placeholder="رقم المستخلص (#1)"
                    value={cNum}
                    onChange={(e) => setCNum(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    required
                    placeholder={`القيمة (${country.currencySymbol})`}
                    value={cAmount}
                    onChange={(e) => setCAmount(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                  />
                </div>
                <input
                  type="text"
                  placeholder="وصف الأعمال المنجزة في هذا المستخلص..."
                  value={cNotes}
                  onChange={(e) => setCNotes(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClaimForm(false)}
                    className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                  >
                    إرسال المستخلص للمراجعة والاعتماد
                  </button>
                </div>
              </form>
            )}

            <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-sand-soft text-xs text-ink-soft">
                    <th className="py-3 px-4 font-semibold">المستخلص والمشروع</th>
                    <th className="py-3 px-4 font-semibold">العقد والوصف</th>
                    <th className="py-3 px-4 font-semibold">المبلغ</th>
                    <th className="py-3 px-4 font-semibold">حالة الاعتماد والصرف</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-soft">
                  {myClaims.map((c) => (
                    <tr key={c.id}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink-dark">
                          {c.claimNumber} · {c.projectName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-ink-mid">
                        {c.contractTitle} · {c.notes}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                        {formatFullCurrency(c.amount, country)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            c.status === 'approved' || c.status === 'paid'
                              ? 'bg-pine-tint text-pine'
                              : c.status === 'rejected'
                                ? 'bg-terracotta-tint text-terracotta'
                                : 'bg-ivory-card border border-sand-border text-ink-dark'
                          }`}
                        >
                          {CLAIM_STATUS_LABELS[c.status]}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {myClaims.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-sm text-ink-mid">
                        لم يتم رفع مستخلصات حتى الآن.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'notices' && (
          <div className="divide-y divide-sand-soft border border-sand-border rounded-xl bg-travertine">
            {myNotices.map((n) => (
              <div key={n.id} className="p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-terracotta shrink-0" />
                      <span className="px-2 py-0.5 rounded-full bg-terracotta-tint text-terracotta text-[11px] font-semibold">
                        {SEVERITY_LABELS[n.severity]}
                      </span>
                      <span className="font-semibold text-sm text-ink-dark">{n.title}</span>
                    </div>
                    <p className="text-xs text-ink-mid">
                      {n.projectName} · صدر بواسطة {n.issuedBy}
                    </p>
                    <p className="text-xs text-ink-dark">{n.details}</p>
                  </div>

                  {n.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTargetId(replyTargetId === n.id ? null : n.id);
                        setReplyText('');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                    >
                      تقديم إفادة ورد رسمي
                    </button>
                  )}
                </div>

                {n.responseNote && (
                  <p className="text-xs font-semibold text-pine bg-pine-tint px-3 py-2 rounded-lg">
                    ردكم المسجل: {n.responseNote}
                  </p>
                )}

                {replyTargetId === n.id && (
                  <form
                    onSubmit={(e) => void handleNoticeReply(e, n.id)}
                    className="flex flex-col sm:flex-row gap-2 pt-2"
                  >
                    <input
                      type="text"
                      required
                      placeholder="اكتب الإفادة والإجراء التصحيحي المتخذ..."
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      className="flex-1 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                    >
                      إرسال الرد
                    </button>
                  </form>
                )}
              </div>
            ))}
            {myNotices.length === 0 && (
              <div className="p-8 text-center text-sm text-ink-mid">
                لا توجد إنذارات أو ملاحظات مسجلة بحق منشأتكم.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
