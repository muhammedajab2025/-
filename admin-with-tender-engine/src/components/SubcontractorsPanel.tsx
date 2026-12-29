import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  FileCheck2,
  Gavel,
  Handshake,
  MessageSquare,
  Plus,
  Receipt,
  ShieldAlert,
  Star,
  Trash2,
  XCircle,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import type { CompanyPortalSummary } from '../services/portalService';
import type {
  AuthorizedUser,
  NoticeSeverity,
  Project,
  SubcontractorBidStatus,
  SubcontractorClaimStatus,
  SubcontractorStatus,
  SubcontractorTenderVisibility,
} from '../types/erp';

interface SubcontractorsPanelProps {
  country: CountryProfile;
  activeUser: AuthorizedUser;
  projects: Project[];
  portal: CompanyPortalSummary | null;
  searchTerm: string;
  onCreateSubcontractor: (input: {
    companyName: string;
    contactName: string;
    commercialReg: string;
    specialty: string;
    phone: string;
    email: string;
    username: string;
    passcode: string;
  }) => Promise<void>;
  onUpdateSubcontractorStatus: (id: string, status: 'approved' | 'suspended') => Promise<void>;
  onDeleteSubcontractor: (id: string) => Promise<void>;
  onCreateOpenTender: (input: {
    code?: string;
    title: string;
    specialty: string;
    projectName: string;
    deadline: string;
    scopeSummary: string;
    estimatedBudget?: number;
    visibility?: SubcontractorTenderVisibility;
    invitedSubcontractorIds?: string[];
  }) => Promise<void>;
  onAnswerInquiry?: (inquiryId: string, answer: string) => Promise<void>;
  onEvaluateSubcontractor?: (input: {
    subcontractorId: string;
    projectName: string;
    qualityScore: number;
    scheduleScore: number;
    safetyScore: number;
    notes: string;
  }) => Promise<void>;
  onRecommendBid: (bidId: string) => Promise<void>;
  onReviewOrPayClaim: (claimId: string, action: 'review' | 'paid') => Promise<void>;
  onIssueNotice: (input: {
    subcontractorId: string;
    projectName: string;
    severity: NoticeSeverity;
    title: string;
    details: string;
  }) => Promise<void>;
  onResolveNotice: (noticeId: string) => Promise<void>;
}

type SubView = 'registry' | 'tenders_bids' | 'claims' | 'notices';

const SUB_STATUS_LABELS: Record<SubcontractorStatus, string> = {
  pending: 'بانتظار موافقة القيادة',
  approved: 'معتمد ومفعل',
  suspended: 'موقوف',
};

const BID_STATUS_LABELS: Record<SubcontractorBidStatus, string> = {
  pending: 'مقدم — بانتظار التوصية/القرار',
  recommended: 'موصى به — بانتظار قرار القيادة',
  awarded: 'مُرسى (معتمد)',
  rejected: 'مرفوض',
};

const CLAIM_STATUS_LABELS: Record<SubcontractorClaimStatus, string> = {
  submitted: 'مرفوع من المقاول',
  reviewed: 'مُراجع — بانتظار اعتماد القيادة',
  approved: 'معتمد من القيادة',
  paid: 'تم الصرف',
  rejected: 'مرفوض',
};

const SEVERITY_LABELS: Record<NoticeSeverity, string> = {
  warning: 'إنذار تعاقدي',
  hse: 'مخالفة سلامة HSE',
  delay: 'إنذار تأخير زمني',
};

export function SubcontractorsPanel({
  country,
  activeUser,
  projects,
  portal,
  searchTerm,
  onCreateSubcontractor,
  onUpdateSubcontractorStatus,
  onDeleteSubcontractor,
  onCreateOpenTender,
  onAnswerInquiry,
  onEvaluateSubcontractor,
  onRecommendBid,
  onReviewOrPayClaim,
  onIssueNotice,
  onResolveNotice,
}: SubcontractorsPanelProps) {
  const [view, setView] = useState<SubView>('registry');
  const [showAddSub, setShowAddSub] = useState(false);
  const [showAddTender, setShowAddTender] = useState(false);
  const [showAddNotice, setShowAddNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  // Add Subcontractor form
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [commercialReg, setCommercialReg] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');

  // Add Tender form
  const [tCode, setTCode] = useState('');
  const [tTitle, setTTitle] = useState('');
  const [tSpecialty, setTSpecialty] = useState('');
  const [tProj, setTProj] = useState(projects[0]?.name ?? 'المشروع الرئيسي');
  const [tDeadline, setTDeadline] = useState('2027-01-20');
  const [tBudget, setTBudget] = useState('750000');
  const [tScope, setTScope] = useState('');
  const [tVisibility, setTVisibility] = useState<SubcontractorTenderVisibility>('public');
  const [tInvitedIds, setTInvitedIds] = useState<string[]>([]);

  // Answer inquiry draft & Evaluation inline form
  const [inquiryReplies, setInquiryReplies] = useState<Record<string, string>>({});
  const [evalTargetId, setEvalTargetId] = useState<string | null>(null);
  const [evalProj, setEvalProj] = useState(projects[0]?.name ?? 'المشروع الرئيسي');
  const [evalQuality, setEvalQuality] = useState('5');
  const [evalSchedule, setEvalSchedule] = useState('5');
  const [evalSafety, setEvalSafety] = useState('5');
  const [evalNotes, setEvalNotes] = useState('');

  // Issue Notice form
  const [nSubId, setNSubId] = useState('');
  const [nProj, setNProj] = useState(projects[0]?.name ?? 'الموقع العام');
  const [nSeverity, setNSeverity] = useState<NoticeSeverity>('warning');
  const [nTitle, setNTitle] = useState('');
  const [nDetails, setNDetails] = useState('');

  const isGm = activeUser.role === 'general_manager';
  const canTenderControl =
    isGm || activeUser.role === 'tenders_director' || activeUser.role === 'project_manager';
  const canReviewClaim =
    isGm || activeUser.role === 'finance_manager' || activeUser.role === 'project_manager';
  const canPayClaim = isGm || activeUser.role === 'finance_manager';

  const subcontractors = portal?.subcontractors ?? [];
  const openTenders = portal?.openTenders ?? [];
  const bids = portal?.bids ?? [];
  const claims = portal?.claims ?? [];
  const notices = portal?.notices ?? [];
  const inquiries = portal?.inquiries ?? [];

  const q = searchTerm.trim().toLowerCase();
  const filteredSubs = subcontractors.filter(
    (s) =>
      !q ||
      s.companyName.toLowerCase().includes(q) ||
      s.specialty.toLowerCase().includes(q) ||
      s.username.toLowerCase().includes(q)
  );
  const approvedSubs = subcontractors.filter((s) => s.status === 'approved');

  const handleAddSub = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      await onCreateSubcontractor({
        companyName,
        contactName,
        commercialReg,
        specialty,
        phone,
        email,
        username,
        passcode,
      });
      setCompanyName('');
      setContactName('');
      setCommercialReg('');
      setSpecialty('');
      setPhone('');
      setEmail('');
      setUsername('');
      setPasscode('');
      setShowAddSub(false);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر تسجيل مقاول الباطن.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddTender = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      await onCreateOpenTender({
        code: tCode || undefined,
        title: tTitle,
        specialty: tSpecialty,
        projectName: tProj,
        deadline: tDeadline,
        scopeSummary: tScope,
        estimatedBudget: Number(tBudget) || undefined,
        visibility: tVisibility,
        invitedSubcontractorIds: tVisibility === 'public' ? undefined : tInvitedIds,
      });
      setTCode('');
      setTTitle('');
      setTSpecialty('');
      setTScope('');
      setTVisibility('public');
      setTInvitedIds([]);
      setShowAddTender(false);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر طرح المناقصة.');
    } finally {
      setBusy(false);
    }
  };

  const handleIssueNotice = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    const targetId = nSubId || approvedSubs[0]?.id || subcontractors[0]?.id || '';
    if (!targetId) {
      setErrMsg('لا يوجد مقاول باطن محدد لتوجيه الإنذار إليه.');
      return;
    }
    setBusy(true);
    try {
      await onIssueNotice({
        subcontractorId: targetId,
        projectName: nProj,
        severity: nSeverity,
        title: nTitle,
        details: nDetails,
      });
      setNTitle('');
      setNDetails('');
      setShowAddNotice(false);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر إرسال الإنذار.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Sub-navigation inside Subcontractors */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border">
          <button
            type="button"
            onClick={() => setView('registry')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              view === 'registry' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Handshake className="w-3.5 h-3.5" />
            <span>المقاولون وطلبات التأهيل ({subcontractors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setView('tenders_bids')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              view === 'tenders_bids' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Gavel className="w-3.5 h-3.5" />
            <span>المناقصات وعروض الباطن ({bids.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setView('claims')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              view === 'claims' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>مستخلصات الباطن ({claims.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setView('notices')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              view === 'notices' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>الإنذارات والملاحظات ({notices.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {view === 'registry' && (
            <button
              type="button"
              onClick={() => setShowAddSub((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>تسجيل مقاول باطن</span>
            </button>
          )}
          {view === 'tenders_bids' && canTenderControl && (
            <button
              type="button"
              onClick={() => setShowAddTender((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>طرح مناقصة لمقاولي الباطن</span>
            </button>
          )}
          {view === 'notices' && (
            <button
              type="button"
              onClick={() => setShowAddNotice((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-terracotta text-ivory-card text-xs font-semibold hover:opacity-90"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>إصدار إنذار رسمي</span>
            </button>
          )}
        </div>
      </div>

      {errMsg && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-terracotta-tint border border-terracotta text-xs font-semibold text-terracotta"
        >
          {errMsg}
        </div>
      )}

      {/* Registry & Qualification */}
      {view === 'registry' && (
        <div className="flex flex-col gap-4">
          {showAddSub && (
            <form
              onSubmit={(e) => void handleAddSub(e)}
              className="rounded-2xl bg-travertine border border-pine p-5 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between">
                <h5 className="font-title text-sm font-bold text-ink-dark">
                  تسجيل مقاول باطن وإنشاء بيانات دخوله
                </h5>
                {!isGm && (
                  <span className="text-xs font-semibold text-terracotta">
                    يُرسل الطلب لاعتماد صاحب العمل / المدير العام في لوحة القيادة
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  placeholder="اسم المنشأة"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="اسم المسؤول المفوض"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="السجل التجاري"
                  value={commercialReg}
                  onChange={(e) => setCommercialReg(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="text"
                  required
                  placeholder="التخصص (تكييف، كهرباء...)"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="رقم الجوال"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="email"
                  required
                  dir="ltr"
                  placeholder="البريد الإلكتروني"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="اسم المستخدم (إنجليزي)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  placeholder="رمز المرور (6 خانات+)"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono text-left"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSub(false)}
                  className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover disabled:opacity-50"
                >
                  {busy ? 'جاري الحفظ...' : isGm ? 'تسجيل واعتماد فوري' : 'إرسال للموافقة'}
                </button>
              </div>
            </form>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-sand-soft text-xs text-ink-soft">
                  <th className="py-3 px-4 font-semibold">المنشأة والتخصص</th>
                  <th className="py-3 px-4 font-semibold">المفوض والتواصل</th>
                  <th className="py-3 px-4 font-semibold">حساب الدخول</th>
                  <th className="py-3 px-4 font-semibold">حالة الاعتماد</th>
                  <th className="py-3 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {filteredSubs.map((sub) => (
                  <tr key={sub.id} className="hover:bg-ivory-card/60">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark flex items-center gap-2">
                        <span>{sub.companyName}</span>
                        {typeof sub.avgRating === 'number' && (
                          <span className="inline-flex items-center gap-0.5 text-xs font-mono text-pine">
                            <Star className="w-3.5 h-3.5 fill-pine text-pine" />
                            {sub.avgRating.toFixed(1)} ({sub.evaluationsCount ?? 1})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-ink-mid">
                        {sub.specialty} · سجل {sub.commercialReg}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-ink-mid">
                      <div className="font-semibold text-ink-dark">{sub.contactName}</div>
                      <div dir="ltr" className="text-right font-mono">
                        {sub.phone} · {sub.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-pine" dir="ltr">
                      @{sub.username}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                          sub.status === 'approved'
                            ? 'bg-pine-tint text-pine'
                            : sub.status === 'pending'
                              ? 'bg-terracotta-tint text-terracotta'
                              : 'bg-sand-soft text-ink-mid'
                        }`}
                      >
                        {SUB_STATUS_LABELS[sub.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {onEvaluateSubcontractor && sub.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => setEvalTargetId(evalTargetId === sub.id ? null : sub.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sand-border bg-ivory-card text-pine text-xs font-semibold hover:border-pine"
                          >
                            <Star className="w-3.5 h-3.5" />
                            <span>تقييم</span>
                          </button>
                        )}
                        {isGm && sub.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateSubcontractorStatus(sub.id, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>اعتماد</span>
                          </button>
                        )}
                        {isGm && sub.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateSubcontractorStatus(sub.id, 'suspended')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sand-border bg-ivory-card text-terracotta text-xs font-semibold hover:border-terracotta"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>إيقاف</span>
                          </button>
                        )}
                        {isGm && (
                          <button
                            type="button"
                            onClick={() => void onDeleteSubcontractor(sub.id)}
                            aria-label={`حذف ${sub.companyName}`}
                            className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredSubs.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-sm text-ink-mid">
                      لا يوجد مقاولي باطن مسجلين بعد. يمكنهم التقديم من شاشة الدخول أو تسجيلهم هنا.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {evalTargetId && onEvaluateSubcontractor && (
            <div className="rounded-2xl bg-ivory-card border border-pine p-4 flex flex-col gap-3 text-xs">
              <div className="flex items-center justify-between">
                <strong className="text-ink-dark">
                  تقييم ما بعد التنفيذ — {subcontractors.find((s) => s.id === evalTargetId)?.companyName}
                </strong>
                <button
                  type="button"
                  onClick={() => setEvalTargetId(null)}
                  className="text-ink-mid hover:text-ink-dark"
                >
                  إغلاق
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  placeholder="المشروع"
                  value={evalProj}
                  onChange={(e) => setEvalProj(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border"
                />
                <label className="flex flex-col gap-1">
                  <span>الجودة (1-5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={evalQuality}
                    onChange={(e) => setEvalQuality(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span>الالتزام بالجدول (1-5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={evalSchedule}
                    onChange={(e) => setEvalSchedule(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span>السلامة المهنية (1-5)</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={evalSafety}
                    onChange={(e) => setEvalSafety(e.target.value)}
                    className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border tabular-nums"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={evalNotes}
                  onChange={(e) => setEvalNotes(e.target.value)}
                  placeholder="ملاحظات التقييم الميداني..."
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-travertine border border-sand-border"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onEvaluateSubcontractor({
                        subcontractorId: evalTargetId,
                        projectName: evalProj,
                        qualityScore: Number(evalQuality) || 5,
                        scheduleScore: Number(evalSchedule) || 5,
                        safetyScore: Number(evalSafety) || 5,
                        notes: evalNotes,
                      });
                      setEvalTargetId(null);
                      setEvalNotes('');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="px-4 py-1.5 rounded-lg bg-pine text-ivory-card font-semibold"
                >
                  حفظ التقييم
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Open Tenders & Bids */}
      {view === 'tenders_bids' && (
        <div className="flex flex-col gap-5">
          {showAddTender && (
            <form
              onSubmit={(e) => void handleAddTender(e)}
              className="rounded-2xl bg-travertine border border-pine p-5 flex flex-col gap-3"
            >
              <h5 className="font-title text-sm font-bold text-ink-dark">
                طرح حزمة مناقصة إلكترونية لمقاولي الباطن
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="الرمز (اختياري)"
                  value={tCode}
                  onChange={(e) => setTCode(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
                />
                <input
                  type="text"
                  required
                  placeholder="عنوان الحزمة / الأعمال"
                  value={tTitle}
                  onChange={(e) => setTTitle(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="التخصص المطلوب"
                  value={tSpecialty}
                  onChange={(e) => setTSpecialty(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="المشروع"
                  value={tProj}
                  onChange={(e) => setTProj(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <input
                  type="date"
                  required
                  value={tDeadline}
                  onChange={(e) => setTDeadline(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  type="number"
                  min={0}
                  placeholder={`الموازنة التقديرية (${country.currencySymbol})`}
                  value={tBudget}
                  onChange={(e) => setTBudget(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs tabular-nums"
                />
                <select
                  value={tVisibility}
                  onChange={(e) => setTVisibility(e.target.value as SubcontractorTenderVisibility)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                >
                  <option value="public">نشر عام لكل المقاولين المعتمدين</option>
                  <option value="limited">محدودة لمقاولين محددين</option>
                  <option value="direct">دعوة مباشرة لمقاول واحد</option>
                </select>
                <input
                  type="text"
                  placeholder="ملخص نطاق الأعمال والمواصفات"
                  value={tScope}
                  onChange={(e) => setTScope(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
              </div>
              {tVisibility !== 'public' && approvedSubs.length > 0 && (
                <div className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-ink-dark">حدد المقاولين المدعوين:</span>
                  <div className="flex flex-wrap gap-2">
                    {approvedSubs.map((s) => (
                      <label
                        key={s.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={tInvitedIds.includes(s.id)}
                          onChange={() =>
                            setTInvitedIds((prev) =>
                              tVisibility === 'direct'
                                ? [s.id]
                                : prev.includes(s.id)
                                  ? prev.filter((x) => x !== s.id)
                                  : [...prev, s.id]
                            )
                          }
                          className="accent-pine"
                        />
                        <span>{s.companyName}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddTender(false)}
                  className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                >
                  نشر المناقصة للمقاولين
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {openTenders.map((t) => (
              <div key={t.id} className="rounded-2xl bg-travertine border border-sand-border p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-pine font-semibold">
                    {t.code} ·{' '}
                    {t.visibility === 'direct'
                      ? 'دعوة مباشرة'
                      : t.visibility === 'limited'
                        ? 'محدودة'
                        : 'عامة'}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      t.status === 'open' ? 'bg-pine-tint text-pine' : 'bg-sand-soft text-ink-mid'
                    }`}
                  >
                    {t.status === 'open' ? 'مفتوحة للتقديم' : 'مُرساة'}
                  </span>
                </div>
                <h5 className="font-title text-sm font-bold text-ink-dark">{t.title}</h5>
                <p className="text-xs text-ink-mid">
                  {t.projectName} · {t.specialty} · الإغلاق {t.deadline}
                </p>
                <p className="text-xs text-ink-soft">{t.scopeSummary}</p>
              </div>
            ))}
          </div>

          {inquiries.length > 0 && (
            <div className="rounded-xl bg-travertine border border-sand-border p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2 text-xs font-bold text-ink-dark">
                <MessageSquare className="w-4 h-4 text-pine" />
                <span>استفسارات مقاولي الباطن على المناقصات ({inquiries.length})</span>
              </div>
              {inquiries.map((inq) => (
                <div key={inq.id} className="p-3 rounded-lg bg-ivory-card border border-sand-soft text-xs flex flex-col gap-1.5">
                  <div className="font-semibold text-ink-dark">
                    {inq.tenderTitle} — <span className="text-pine">{inq.authorName}:</span> {inq.question}
                  </div>
                  {inq.answer ? (
                    <div className="text-pine bg-pine-tint rounded p-2">
                      <strong>الرد الرسمي ({inq.answeredBy}):</strong> {inq.answer}
                    </div>
                  ) : (
                    onAnswerInquiry && (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={inquiryReplies[inq.id] ?? ''}
                          onChange={(e) => setInquiryReplies((p) => ({ ...p, [inq.id]: e.target.value }))}
                          placeholder="اكتب الإجابة الرسمية ليراها المقاولون..."
                          className="flex-1 px-2.5 py-1.5 rounded bg-travertine border border-sand-border"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            const ans = (inquiryReplies[inq.id] ?? '').trim();
                            if (!ans) return;
                            setBusy(true);
                            try {
                              await onAnswerInquiry(inq.id, ans);
                              setInquiryReplies((p) => ({ ...p, [inq.id]: '' }));
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className="px-3 py-1.5 rounded bg-pine text-ivory-card font-semibold"
                        >
                          نشر الرد
                        </button>
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-sand-soft text-xs text-ink-soft">
                  <th className="py-3 px-4 font-semibold">المناقصة</th>
                  <th className="py-3 px-4 font-semibold">مقاول الباطن</th>
                  <th className="py-3 px-4 font-semibold">قيمة العرض</th>
                  <th className="py-3 px-4 font-semibold">المدة</th>
                  <th className="py-3 px-4 font-semibold">الحالة</th>
                  <th className="py-3 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {bids.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark">{b.tenderTitle}</div>
                      <div className="font-mono text-xs text-ink-soft">{b.tenderCode}</div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-ink-dark">{b.subcontractorName}</td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                      {formatFullCurrency(b.amount, country)}
                    </td>
                    <td className="py-3 px-4 text-xs tabular-nums">{b.durationDays} يوم</td>
                    <td className="py-3 px-4 text-xs font-semibold text-pine">
                      {BID_STATUS_LABELS[b.status]}
                    </td>
                    <td className="py-3 px-4">
                      {canTenderControl && b.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => void onRecommendBid(b.id)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>توصية بالترسية للقيادة</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {bids.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-sm text-ink-mid">
                      لم تُقدم عروض أسعار من مقاولي الباطن بعد.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Subcontractor Claims */}
      {view === 'claims' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">المقاول والمستخلص</th>
                <th className="py-3 px-4 font-semibold">المشروع والعقد</th>
                <th className="py-3 px-4 font-semibold">المبلغ</th>
                <th className="py-3 px-4 font-semibold">الحالة</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {claims.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink-dark">
                      {c.subcontractorName} · {c.claimNumber}
                    </div>
                    <div className="text-xs text-ink-soft">{c.notes}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-ink-mid">
                    {c.projectName} · {c.contractTitle}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums">
                    {formatFullCurrency(c.amount, country)}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold text-pine">
                    {CLAIM_STATUS_LABELS[c.status]}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      {canReviewClaim && c.status === 'submitted' && (
                        <button
                          type="button"
                          onClick={() => void onReviewOrPayClaim(c.id, 'review')}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" />
                          <span>مراجعة ورفع للقيادة</span>
                        </button>
                      )}
                      {canPayClaim && c.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => void onReviewOrPayClaim(c.id, 'paid')}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تسجيل الصرف</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {claims.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد مستخلصات مرفوعة من مقاولي الباطن حالياً.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Notices & Warnings */}
      {view === 'notices' && (
        <div className="flex flex-col gap-4">
          {showAddNotice && (
            <form
              onSubmit={(e) => void handleIssueNotice(e)}
              className="rounded-2xl bg-travertine border border-terracotta p-5 flex flex-col gap-3"
            >
              <h5 className="font-title text-sm font-bold text-ink-dark">
                إصدار إنذار / ملاحظة رسمية لمقاول باطن
              </h5>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  required
                  value={nSubId || approvedSubs[0]?.id || subcontractors[0]?.id || ''}
                  onChange={(e) => setNSubId(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                >
                  {subcontractors.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.companyName} ({s.specialty})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="المشروع"
                  value={nProj}
                  onChange={(e) => setNProj(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                />
                <select
                  value={nSeverity}
                  onChange={(e) => setNSeverity(e.target.value as NoticeSeverity)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                >
                  <option value="warning">{SEVERITY_LABELS.warning}</option>
                  <option value="delay">{SEVERITY_LABELS.delay}</option>
                  <option value="hse">{SEVERITY_LABELS.hse}</option>
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="عنوان الإنذار / الملاحظة"
                value={nTitle}
                onChange={(e) => setNTitle(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <textarea
                rows={2}
                required
                placeholder="التفاصيل والإجراء التصحيحي المطلوب..."
                value={nDetails}
                onChange={(e) => setNDetails(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddNotice(false)}
                  className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={busy || subcontractors.length === 0}
                  className="px-5 py-2 rounded-lg bg-terracotta text-ivory-card text-xs font-semibold disabled:opacity-50"
                >
                  إرسال الإنذار للمقاول
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-sand-soft border border-sand-border rounded-xl bg-travertine">
            {notices.map((n) => (
              <div key={n.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2 py-0.5 rounded-full bg-terracotta-tint text-terracotta text-[11px] font-semibold">
                      {SEVERITY_LABELS[n.severity]}
                    </span>
                    <span className="font-semibold text-sm text-ink-dark">{n.title}</span>
                    <span className="text-xs text-ink-mid">— {n.subcontractorName}</span>
                  </div>
                  <p className="text-xs text-ink-mid">
                    {n.projectName} · صدر بواسطة {n.issuedBy} · {n.details}
                  </p>
                  {n.responseNote && (
                    <p className="text-xs font-semibold text-pine bg-pine-tint px-3 py-1.5 rounded-lg mt-1">
                      رد المقاول: {n.responseNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs font-semibold text-ink-mid">
                    {n.status === 'open' ? 'مفتوح' : n.status === 'responded' ? 'تم الرد' : 'مغلق'}
                  </span>
                  {n.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => void onResolveNotice(n.id)}
                      className="px-3 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                    >
                      إغلاق الإنذار
                    </button>
                  )}
                </div>
              </div>
            ))}
            {notices.length === 0 && (
              <div className="p-6 text-center text-sm text-ink-mid">
                لا توجد إنذارات أو ملاحظات مسجلة على مقاولي الباطن.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
