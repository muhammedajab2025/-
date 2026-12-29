import { useEffect, useState, type FormEvent } from 'react';
import {
  BadgeCheck,
  Building2,
  Check,
  Edit3,
  FileSignature,
  KeyRound,
  Lock,
  Plus,
  Printer,
  Shield,
  Stamp,
  Trash2,
} from 'lucide-react';
import { formatFullCurrency, type CountryProfile } from '../data/countries';
import {
  COMPANY_TAB_LABELS,
  EMPLOYEE_ROLE_OPTIONS,
  FIELD_LIMITS,
  LETTER_TYPE_LABELS,
  PILLAR_LABELS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  resolveUserPermissions,
  type AuthorizedUser,
  type Claim,
  type CompanyIdentity,
  type CompanySubTab,
  type HseLog,
  type LetterheadAccent,
  type LetterType,
  type PillarKey,
  type Project,
  type SignatureStyle,
  type StampShape,
  type Tender,
  type UserRole,
} from '../types/erp';
import { OfficialStamp } from './OfficialStamp';
import { SignaturePad, SignaturePreview } from './SignaturePad';

export interface LetterPreset {
  type: LetterType;
  recipient: string;
  subject: string;
  body: string;
  refNumber: string;
}

export type UserCredentialPayload = Omit<
  AuthorizedUser,
  'id' | 'ownerId' | 'createdAt' | 'updatedAt'
> & {
  passcode?: string;
};

interface IdentityAndUsersPanelProps {
  country: CountryProfile;
  identity: CompanyIdentity;
  authorizedUsers: AuthorizedUser[];
  activeUser: AuthorizedUser;
  projects: Project[];
  claims: Claim[];
  tenders: Tender[];
  hseLogs: HseLog[];
  initialPreset?: LetterPreset | null;
  onSaveIdentity: (
    next: Omit<CompanyIdentity, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onCreateUser: (next: UserCredentialPayload) => Promise<void>;
  onUpdateUser: (id: string, next: UserCredentialPayload) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onChangeOwnPasscode?: (currentPasscode: string, newPasscode: string) => Promise<void>;
}

type IdentitySectionTab = 'letters' | 'identity' | 'users';

const ACCENT_BORDER_CLASS: Record<LetterheadAccent, string> = {
  pine: 'border-pine',
  terracotta: 'border-terracotta',
  ink: 'border-ink-dark',
};

const ACCENT_BG_CLASS: Record<LetterheadAccent, string> = {
  pine: 'bg-pine text-ivory-card',
  terracotta: 'bg-terracotta text-ivory-card',
  ink: 'bg-ink-dark text-ivory-card',
};

const ACCENT_TEXT_CLASS: Record<LetterheadAccent, string> = {
  pine: 'text-pine',
  terracotta: 'text-terracotta',
  ink: 'text-ink-dark',
};

export function IdentityAndUsersPanel({
  country,
  identity,
  authorizedUsers,
  activeUser,
  projects,
  claims,
  tenders,
  hseLogs,
  initialPreset,
  onSaveIdentity,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onChangeOwnPasscode,
}: IdentityAndUsersPanelProps) {
  const permissions = resolveUserPermissions(activeUser);
  const [sectionTab, setSectionTab] = useState<IdentitySectionTab>('letters');
  const [saving, setSaving] = useState(false);

  // Company Identity Draft State
  const [companyName, setCompanyName] = useState(identity.companyName);
  const [companyNameEn, setCompanyNameEn] = useState(identity.companyNameEn);
  const [commercialReg, setCommercialReg] = useState(identity.commercialReg);
  const [taxNumber, setTaxNumber] = useState(identity.taxNumber);
  const [phone, setPhone] = useState(identity.phone);
  const [email, setEmail] = useState(identity.email);
  const [website, setWebsite] = useState(identity.website ?? '');
  const [address, setAddress] = useState(identity.address);
  const [watermarkText, setWatermarkText] = useState(identity.watermarkText);
  const [watermarkEnabled, setWatermarkEnabled] = useState(identity.watermarkEnabled);
  const [stampShape, setStampShape] = useState<StampShape>(identity.stampShape);
  const [letterheadAccent, setLetterheadAccent] = useState<LetterheadAccent>(identity.letterheadAccent);

  useEffect(() => {
    setCompanyName(identity.companyName);
    setCompanyNameEn(identity.companyNameEn);
    setCommercialReg(identity.commercialReg);
    setTaxNumber(identity.taxNumber);
    setPhone(identity.phone);
    setEmail(identity.email);
    setWebsite(identity.website ?? '');
    setAddress(identity.address);
    setWatermarkText(identity.watermarkText);
    setWatermarkEnabled(identity.watermarkEnabled);
    setStampShape(identity.stampShape);
    setLetterheadAccent(identity.letterheadAccent);
  }, [identity]);

  // Official Letterhead Composer State
  const defaultAllowedLetter = permissions.allowedLetterTypes[0] ?? 'general';
  const [letterType, setLetterType] = useState<LetterType>(defaultAllowedLetter);
  const [refNumber, setRefNumber] = useState(`CRX-${country.code}-2026-104`);
  const [letterDate, setLetterDate] = useState(new Date().toISOString().slice(0, 10));
  const [recipient, setRecipient] = useState(country.sampleClients[0]);
  const [subject, setSubject] = useState('خطاب اعتماد وتوثيق رسمي');
  const [body, setBody] = useState(
    `تهديكم ${identity.companyName} أطيب التحيات، ونفيدكم بالتزامنا الكامل بكافة المعايير الفنية والنظامية المعتمدة في ${country.name} وفق ${country.buildingCode}.`
  );
  const [includeStamp, setIncludeStamp] = useState(activeUser.canStampOfficial);

  // Update letter composer if activeUser permissions or preset change
  useEffect(() => {
    if (!permissions.allowedLetterTypes.includes(letterType)) {
      setLetterType(permissions.allowedLetterTypes[0] ?? 'general');
    }
    setIncludeStamp(activeUser.canStampOfficial);
  }, [activeUser.id, activeUser.canStampOfficial, permissions.allowedLetterTypes]);

  useEffect(() => {
    if (initialPreset && permissions.allowedLetterTypes.includes(initialPreset.type)) {
      setSectionTab('letters');
      setLetterType(initialPreset.type);
      setRecipient(initialPreset.recipient);
      setSubject(initialPreset.subject);
      setBody(initialPreset.body);
      setRefNumber(initialPreset.refNumber);
    }
  }, [initialPreset]);

  const applyRecordTemplate = (type: LetterType, recordId?: string) => {
    setLetterType(type);
    if (type === 'claim_certificate') {
      const target = claims.find((c) => c.id === recordId) ?? claims[0];
      if (target) {
        const gross = target.amount * (1 + country.vatRate / 100);
        setRecipient(`السادة / إدارة المشاريع والشؤون المالية — ${target.projectName}`);
        setSubject(`شهادة اعتماد وصرف مستخلص رقم ${target.claimNumber} — ${target.projectName}`);
        setRefNumber(`CLM-${country.code}-${target.claimNumber.replace('#', '')}`);
        setBody(
          `نرفع لسعادتكم مستخلص الأعمال رقم (${target.claimNumber}) الخاص بمشروع "${target.projectName}" بمبلغ صافي قدره (${formatFullCurrency(target.amount, country)})، وبإجمالي شامل ضريبة القيمة المضافة (${country.vatRate}%) قدره (${formatFullCurrency(gross, country)}).\n\nتاريخ الاستحقاق المجدول: ${target.dueDate}.\nتمت مراجعة الكميات والمطابقة الهندسية وفق ${country.buildingCode}.`
        );
      }
    } else if (type === 'tender_submission') {
      const target = tenders.find((t) => t.id === recordId) ?? tenders[0];
      if (target) {
        setRecipient(`السادة / لجنة فحص العروض — ${target.client}`);
        setSubject(`تقديم العرض الفني والمالي للمناقصة رقم (${target.code}): ${target.title}`);
        setRefNumber(`TND-${country.code}-${target.code}`);
        setBody(
          `بالإشارة إلى منافسة "${target.title}" المطروحة عبر ${country.tenderPlatform} وفق ${country.tenderAuthority}، يسرنا تقديم عرضنا الفني والمالي بقيمة إجمالية (${formatFullCurrency(target.value, country)}) مرفقاً بالضمان البنكي الابتدائي (${country.defaultBidBondPct}%) البالغ (${formatFullCurrency(target.bidBond, country)}).\n\nموعد الإغلاق المحدد: ${target.deadline} — تصنيف المنشأة: ${country.contractorGrade}.`
        );
      }
    } else if (type === 'hse_compliance') {
      const targetProj = projects[0];
      const targetLog = hseLogs[0];
      setRecipient(`السادة / إدارة الجودة والسلامة المهنية — ${targetProj?.client ?? country.sampleClients[0]}`);
      setSubject(`شهادة مطابقة واشتراطات السلامة الميدانية (HSE) — ${targetLog?.projectName ?? targetProj?.name ?? country.sampleProjects[0]}`);
      setRefNumber(`HSE-${country.code}-2026-09`);
      setBody(
        `نشهد بأن الموقع التابع لمشروع "${targetLog?.projectName ?? targetProj?.name ?? country.sampleProjects[0]}" خضع للفحص الميداني الدوري بتاريخ ${targetLog?.date ?? letterDate} بإشراف (${targetLog?.inspector ?? activeUser.name})، وقد ثبت استيفاؤه لاشتراطات ${country.buildingCode}.\n\nملخص الفحص: ${targetLog?.summary ?? 'مطابقة كاملة دون أي حوادث أو إصابات عمل.'}`
      );
    } else {
      setRecipient(`السادة / ${country.sampleClients[0]}`);
      setSubject('خطاب رسمي صادر عن الإدارة التنفيذية');
      setRefNumber(`CRX-${country.code}-2026-104`);
      setBody(
        `تهديكم ${identity.companyName} أطيب التحيات، ونؤكد التزامنا الكامل بتنفيذ كافة الأعمال التعاقدية وفق الأنظمة المعمول بها في ${country.name} ومعايير ${country.buildingCode}.`
      );
    }
  };

  // User Form Editor State
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editingHadLogin, setEditingHadLogin] = useState(false);
  const [uUsername, setUUsername] = useState('');
  const [uPasscode, setUPasscode] = useState('');
  const [uName, setUName] = useState('');
  const [uJob, setUJob] = useState('');
  const [uRole, setURole] = useState<UserRole>('project_manager');
  const [uLimit, setULimit] = useState(String(Math.round(2000000 * country.rateFromSar)));
  const [uStamp, setUStamp] = useState(false);
  const [uSigStyle, setUSigStyle] = useState<SignatureStyle>('drawn');
  const [uSigData, setUSigData] = useState('');
  const [uActive, setUActive] = useState(true);
  const [uExpiresAt, setUExpiresAt] = useState('');
  const [uCustomPillars, setUCustomPillars] = useState<PillarKey[]>([]);
  const [uCustomCompanyTabs, setUCustomCompanyTabs] = useState<CompanySubTab[]>([]);
  const [showUserForm, setShowUserForm] = useState(false);
  const [userFormError, setUserFormError] = useState('');

  // Self Passcode Change State
  const [showPasscodeBox, setShowPasscodeBox] = useState(false);
  const [curPasscode, setCurPasscode] = useState('');
  const [nextPasscode, setNextPasscode] = useState('');
  const [passcodeError, setPasscodeError] = useState('');

  const openEditUser = (member: AuthorizedUser) => {
    setUserFormError('');
    setEditingUserId(member.id);
    setEditingHadLogin(Boolean(member.username));
    setUUsername(member.username ?? '');
    setUPasscode('');
    setUName(member.name);
    setUJob(member.jobTitle);
    setURole(member.role);
    setULimit(String(member.approvalLimit));
    setUStamp(member.canStampOfficial);
    setUSigStyle(member.signatureStyle);
    setUSigData(member.signatureData);
    setUActive(member.active);
    setUExpiresAt(member.expiresAt ?? '');
    const resolved = resolveUserPermissions(member);
    setUCustomPillars(member.customAllowedPillars ?? resolved.allowedPillars);
    setUCustomCompanyTabs(member.customAllowedCompanyTabs ?? resolved.allowedCompanyTabs);
    setShowUserForm(true);
  };

  const openNewUser = () => {
    setUserFormError('');
    setEditingUserId(null);
    setEditingHadLogin(false);
    setUUsername('');
    setUPasscode('');
    setUName('');
    setUJob('');
    setURole('project_manager');
    setULimit(String(Math.round(1500000 * country.rateFromSar)));
    setUStamp(false);
    setUSigStyle('drawn');
    setUSigData('M28,54 C52,26 84,66 118,38 C148,26 176,56 218,40');
    setUActive(true);
    setUExpiresAt('');
    setUCustomPillars(ROLE_PERMISSIONS.project_manager.allowedPillars);
    setUCustomCompanyTabs(ROLE_PERMISSIONS.project_manager.allowedCompanyTabs);
    setShowUserForm(true);
  };

  const handleIdentitySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!permissions.canManageCompanyIdentity) return;
    setSaving(true);
    try {
      await onSaveIdentity({
        companyName,
        companyNameEn,
        commercialReg,
        taxNumber,
        phone,
        email,
        website,
        address,
        watermarkText,
        watermarkEnabled,
        stampShape,
        letterheadAccent,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUserSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const editingSelf = editingUserId === activeUser.id;
    if (!permissions.canManageUsers && !editingSelf) return;
    setUserFormError('');

    const cleanUsername = uUsername.trim().toLowerCase();
    const cleanPass = uPasscode.trim();

    if (permissions.canManageUsers) {
      if (!/^[a-z0-9_.\-]{3,40}$/.test(cleanUsername)) {
        setUserFormError('يرجى إدخال اسم مستخدم إنجليزي صالح للدخول (3 أحرف على الأقل: حروف أو أرقام أو . _ -).');
        return;
      }
      if ((!editingUserId || !editingHadLogin) && cleanPass.length < 6) {
        setUserFormError('يجب تعيين رمز مرور لا يقل عن 6 خانات لتفعيل دخول هذا المستخدم.');
        return;
      }
      if (cleanPass.length > 0 && cleanPass.length < 6) {
        setUserFormError('يجب أن يكون رمز المرور الجديد 6 خانات على الأقل.');
        return;
      }
    }

    setSaving(true);
    try {
      const targetRole = permissions.canManageUsers ? uRole : activeUser.role;
      const isNonGm = targetRole !== 'general_manager';
      const payload: UserCredentialPayload = {
        username: permissions.canManageUsers ? cleanUsername : activeUser.username,
        name: uName.trim() || activeUser.name,
        jobTitle: uJob.trim() || activeUser.jobTitle,
        role: targetRole,
        approvalLimit: permissions.canManageUsers ? Number(uLimit) || 0 : activeUser.approvalLimit,
        canStampOfficial: permissions.canManageUsers ? uStamp : activeUser.canStampOfficial,
        signatureStyle: uSigStyle,
        signatureData: uSigStyle === 'typed' ? uSigData || uName : uSigData,
        active: permissions.canManageUsers ? uActive : activeUser.active,
        ...(permissions.canManageUsers && uExpiresAt ? { expiresAt: uExpiresAt } : {}),
        ...(permissions.canManageUsers && isNonGm
          ? {
              customAllowedPillars: uCustomPillars.length > 0 ? uCustomPillars : ROLE_PERMISSIONS[targetRole].allowedPillars,
              customAllowedCompanyTabs: uCustomCompanyTabs,
            }
          : {}),
        ...(cleanPass.length >= 6 ? { passcode: cleanPass } : {}),
      };
      if (editingUserId) {
        await onUpdateUser(editingUserId, payload);
      } else {
        await onCreateUser(payload);
      }
      setShowUserForm(false);
      setEditingUserId(null);
      setUPasscode('');
    } catch (err) {
      setUserFormError(err instanceof Error ? err.message : 'تعذر حفظ بيانات المستخدم.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasscodeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onChangeOwnPasscode) return;
    setPasscodeError('');
    if (nextPasscode.trim().length < 6) {
      setPasscodeError('يجب أن يكون رمز المرور الجديد 6 خانات على الأقل.');
      return;
    }
    setSaving(true);
    try {
      await onChangeOwnPasscode(curPasscode, nextPasscode);
      setCurPasscode('');
      setNextPasscode('');
      setShowPasscodeBox(false);
    } catch (err) {
      setPasscodeError(err instanceof Error ? err.message : 'تعذر تحديث رمز المرور.');
    } finally {
      setSaving(false);
    }
  };

  const editingIsSelfOnly = !permissions.canManageUsers && editingUserId === activeUser.id;

  return (
    <div className="flex flex-col gap-6">
      {/* Sub-navigation within Company Identity & RBAC */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-travertine border border-sand-border">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSectionTab('letters')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              sectionTab === 'letters'
                ? 'bg-pine text-ivory-card'
                : 'text-ink-dark hover:bg-ivory-card'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>ترويسة الكتب الرسمية والطباعة</span>
          </button>

          <button
            type="button"
            onClick={() => setSectionTab('identity')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              sectionTab === 'identity'
                ? 'bg-pine text-ivory-card'
                : 'text-ink-dark hover:bg-ivory-card'
            }`}
          >
            <Stamp className="w-4 h-4" />
            <span>هوية الشركة والختم والعلامة المائية</span>
          </button>

          <button
            type="button"
            onClick={() => setSectionTab('users')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              sectionTab === 'users'
                ? 'bg-pine text-ivory-card'
                : 'text-ink-dark hover:bg-ivory-card'
            }`}
          >
            <FileSignature className="w-4 h-4" />
            <span>المستخدمون والصلاحيات والتوقيعات ({authorizedUsers.length})</span>
          </button>
        </div>

        <div className="px-3 py-1.5 rounded-xl bg-ivory-card border border-sand-soft text-xs text-ink-mid flex items-center gap-2">
          <Shield className="w-3.5 h-3.5 text-pine shrink-0" />
          <span className="font-semibold text-ink-dark">{activeUser.name}</span>
          <span>· {ROLE_LABELS[activeUser.role]}</span>
        </div>
      </div>

      {/* TAB 1: Official Letterhead Studio & Printable Document */}
      {sectionTab === 'letters' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Controls Panel (hidden during print) */}
          <div className="print:hidden xl:col-span-4 bg-travertine border border-sand-border rounded-2xl p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-sand-soft pb-3">
              <div>
                <h5 className="font-headline text-base font-bold text-ink-dark">إعداد الكتاب الرسمي</h5>
                <p className="text-xs text-ink-mid mt-0.5">
                  متاح حسب صلاحيات: {activeUser.jobTitle}
                </p>
              </div>
              <BadgeCheck className="w-5 h-5 text-pine shrink-0" />
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>نوع الوثيقة المخول بإصدارها</span>
              <select
                value={letterType}
                onChange={(e) => applyRecordTemplate(e.target.value as LetterType)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
              >
                {permissions.allowedLetterTypes.map((lt) => (
                  <option key={lt} value={lt}>
                    {LETTER_TYPE_LABELS[lt]}
                  </option>
                ))}
              </select>
            </label>

            {letterType === 'claim_certificate' && claims.length > 0 && (
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>ربط بمستخلص فعلي</span>
                <select
                  onChange={(e) => applyRecordTemplate('claim_certificate', e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                >
                  {claims.map((cl) => (
                    <option key={cl.id} value={cl.id}>
                      مستخلص {cl.claimNumber} — {cl.projectName}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {letterType === 'tender_submission' && tenders.length > 0 && (
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>ربط بمناقصة فعلية</span>
                <select
                  onChange={(e) => applyRecordTemplate('tender_submission', e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs"
                >
                  {tenders.map((td) => (
                    <option key={td.id} value={td.id}>
                      {td.code} — {td.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الرقم المرجعي</span>
                <input
                  type="text"
                  value={refNumber}
                  onChange={(e) => setRefNumber(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>التاريخ</span>
                <input
                  type="date"
                  value={letterDate}
                  onChange={(e) => setLetterDate(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-xs font-mono"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>الجهة المرسل إليها</span>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>الموضوع</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
              />
            </label>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>نص الخطاب / الشهادة</span>
              <textarea
                rows={5}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm leading-6"
              />
            </label>

            <div className="p-3 rounded-xl bg-ivory-card border border-sand-border flex flex-col gap-2">
              <label className="flex items-center justify-between gap-2 text-xs font-semibold text-ink-dark">
                <span className="flex items-center gap-1.5">
                  <Stamp className="w-4 h-4 text-pine" />
                  <span>إدراج الختم الرسمي للشركة</span>
                </span>
                <input
                  type="checkbox"
                  checked={includeStamp && activeUser.canStampOfficial}
                  disabled={!activeUser.canStampOfficial}
                  onChange={(e) => setIncludeStamp(e.target.checked)}
                  className="accent-pine w-4 h-4"
                />
              </label>
              {!activeUser.canStampOfficial && (
                <p className="text-[11px] text-terracotta flex items-center gap-1">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>صلاحية الختم الرسمي غير مفعّلة لهذا الدور؛ سيصدر بالتوقيع المعتمد فقط.</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="w-full py-2.5 px-4 rounded-xl bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover transition-colors flex items-center justify-center gap-2"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الكتاب / حفظ PDF رسمي</span>
            </button>
          </div>

          {/* Live A4 Letterhead Preview */}
          <div className="xl:col-span-8">
            <article
              aria-label="معاينة الترويسة الرسمية"
              className={`relative overflow-hidden bg-white text-ink-dark border-2 ${ACCENT_BORDER_CLASS[identity.letterheadAccent]} rounded-2xl print:rounded-none print:border-0 p-7 md:p-10 min-h-[780px] flex flex-col justify-between gap-8`}
            >
              {/* Repeating Diagonal Watermark */}
              {identity.watermarkEnabled && identity.watermarkText && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 flex flex-col items-center justify-center gap-24 overflow-hidden opacity-[0.065]"
                >
                  {[0, 1, 2].map((row) => (
                    <div
                      key={row}
                      className="whitespace-nowrap font-headline text-2xl md:text-3xl font-extrabold tracking-wide text-pine"
                      style={{ transform: 'rotate(-24deg)' }}
                    >
                      {identity.watermarkText} &nbsp;&nbsp;·&nbsp;&nbsp; {identity.watermarkText}
                    </div>
                  ))}
                </div>
              )}

              {/* Official Letterhead Top Header */}
              <div className="relative z-10 flex flex-col gap-4">
                <div className={`h-2 w-full rounded-full ${ACCENT_BG_CLASS[identity.letterheadAccent]}`} />

                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b-2 border-sand-border">
                  <div className="flex items-start gap-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${ACCENT_BG_CLASS[identity.letterheadAccent]}`}>
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <h3 className={`font-headline text-xl md:text-2xl font-extrabold ${ACCENT_TEXT_CLASS[identity.letterheadAccent]}`}>
                        {identity.companyName}
                      </h3>
                      <span className="font-mono text-xs font-semibold tracking-wider text-ink-mid uppercase">
                        {identity.companyNameEn}
                      </span>
                      <span className="text-xs text-ink-mid mt-0.5">{country.contractorGrade}</span>
                    </div>
                  </div>

                  <div className="text-left font-mono text-[11px] text-ink-mid flex flex-col gap-0.5 tabular-nums">
                    <span>CR / السجل التجاري: {identity.commercialReg}</span>
                    <span>VAT / الرقم الضريبي: {identity.taxNumber}</span>
                    <span>المرجعية: {country.name}</span>
                  </div>
                </div>

                {/* Ref & Date Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 px-4 py-2.5 rounded-xl bg-travertine/70 border border-sand-soft text-xs">
                  <div>
                    <span className="text-ink-soft">الرقم المرجعي: </span>
                    <span className="font-mono font-bold text-ink-dark">{refNumber}</span>
                  </div>
                  <div>
                    <span className="text-ink-soft">التاريخ: </span>
                    <span className="font-mono font-semibold text-ink-dark">{letterDate}</span>
                  </div>
                  <div>
                    <span className="text-ink-soft">التصنيف: </span>
                    <span className="font-semibold text-pine">{LETTER_TYPE_LABELS[letterType]}</span>
                  </div>
                </div>

                {/* Recipient & Subject */}
                <div className="flex flex-col gap-3 pt-2">
                  <div className="text-sm font-bold text-ink-dark">{recipient}</div>
                  <div className={`px-4 py-2.5 rounded-xl bg-pine-tint/60 border-r-4 ${ACCENT_BORDER_CLASS[identity.letterheadAccent]} text-sm font-bold text-ink-dark`}>
                    الموضوع: {subject}
                  </div>
                </div>

                {/* Body Content */}
                <div className="text-[15px] leading-8 text-ink-dark whitespace-pre-line pt-2">
                  {body}
                </div>
              </div>

              {/* Signatures, Approval Scope & Official Stamp Block */}
              <div className="relative z-10 flex flex-col gap-6 pt-6 border-t border-sand-border">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 items-end">
                  {/* Authorized User Signature */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-semibold text-ink-soft">المصادقة والتوقيع المعتمد:</span>
                    <div className="border-b border-sand-border pb-1">
                      <SignaturePreview
                        style={activeUser.signatureStyle}
                        data={activeUser.signatureData}
                        signerName={activeUser.name}
                        colorClass={ACCENT_TEXT_CLASS[identity.letterheadAccent]}
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="font-headline text-sm font-bold text-ink-dark">
                        {activeUser.name}
                      </span>
                      <span className="text-xs text-ink-mid">{activeUser.jobTitle}</span>
                      <span className="text-[11px] font-mono text-pine tabular-nums">
                        سقف الصلاحية المعتمد: {formatFullCurrency(activeUser.approvalLimit, country)}
                      </span>
                    </div>
                  </div>

                  {/* Official Company Stamp */}
                  <div className="flex flex-col items-center sm:items-end justify-center min-h-[120px]">
                    {includeStamp && activeUser.canStampOfficial ? (
                      <OfficialStamp identity={identity} country={country} size={126} />
                    ) : (
                      <div className="px-4 py-3 rounded-xl border border-dashed border-sand-border text-xs text-ink-soft text-center">
                        الوثيقة موقّعة إلكترونياً بدون ختم الشركة الرسمي
                      </div>
                    )}
                  </div>
                </div>

                {/* Letterhead Contact Footer */}
                <div className="pt-3 border-t border-sand-soft flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-mid">
                  <span>{identity.address}</span>
                  <span className="font-mono" dir="ltr">
                    {identity.phone} · {identity.email}
                    {identity.website ? ` · ${identity.website}` : ''}
                  </span>
                </div>
              </div>
            </article>
          </div>
        </div>
      )}

      {/* TAB 2: Company Identity, Stamp & Watermark Settings */}
      {sectionTab === 'identity' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={(e) => void handleIdentitySubmit(e)}
            className="lg:col-span-7 bg-travertine border border-sand-border rounded-2xl p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between border-b border-sand-soft pb-3">
              <div>
                <h5 className="font-headline text-lg font-bold text-ink-dark">
                  بيانات الهوية المؤسسية وترويسة الكتب
                </h5>
                <p className="text-xs text-ink-mid mt-0.5">
                  تظهر تلقائياً على الكتب الرسمية والختم والمستخلصات وفق معايير {country.name}
                </p>
              </div>
              {!permissions.canManageCompanyIdentity && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-terracotta-tint text-terracotta text-xs font-semibold">
                  <Lock className="w-3.5 h-3.5" />
                  <span>للعرض فقط</span>
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الاسم التجاري للشركة (بالعربية)</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.NAME_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-70"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الاسم التجاري (بالإنجليزية)</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.COMPANY_EN_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={companyNameEn}
                  onChange={(e) => setCompanyNameEn(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>رقم السجل التجاري / الرخصة</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.REG_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={commercialReg}
                  onChange={(e) => setCommercialReg(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الرقم الضريبي (ضريبة {country.vatRate}%)</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.REG_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={taxNumber}
                  onChange={(e) => setTaxNumber(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الهاتف الرسمي</span>
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.PHONE_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>البريد الرسمي</span>
                <input
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.NAME_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>الموقع الإلكتروني</span>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.NAME_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono disabled:opacity-70"
                />
              </label>
            </div>

            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
              <span>العنوان الوطني والاعتماد النظامي</span>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.ADDRESS_MAX}
                disabled={!permissions.canManageCompanyIdentity}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-70"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-sand-soft">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>نص العلامة المائية</span>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.WATERMARK_MAX}
                  disabled={!permissions.canManageCompanyIdentity}
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-70"
                />
              </label>

              <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-ink-dark">
                <input
                  type="checkbox"
                  disabled={!permissions.canManageCompanyIdentity}
                  checked={watermarkEnabled}
                  onChange={(e) => setWatermarkEnabled(e.target.checked)}
                  className="accent-pine w-4 h-4"
                />
                <span>تفعيل العلامة المائية في الكتب المطبوعة</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>شكل الختم الرسمي</span>
                <select
                  disabled={!permissions.canManageCompanyIdentity}
                  value={stampShape}
                  onChange={(e) => setStampShape(e.target.value as StampShape)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-70"
                >
                  <option value="circle">ختم دائري مؤسسي</option>
                  <option value="rectangle">ختم مستطيل إداري</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                <span>لون الترويسة والختم</span>
                <select
                  disabled={!permissions.canManageCompanyIdentity}
                  value={letterheadAccent}
                  onChange={(e) => setLetterheadAccent(e.target.value as LetterheadAccent)}
                  className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-70"
                >
                  <option value="pine">أخضر صنوبري معتمد</option>
                  <option value="terracotta">طيني معماري</option>
                  <option value="ink">أسود رسمي كلاسيكي</option>
                </select>
              </label>
            </div>

            {permissions.canManageCompanyIdentity && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? 'جاري الحفظ...' : 'حفظ هوية الشركة والختم'}</span>
                </button>
              </div>
            )}
          </form>

          {/* Live Stamp & Watermark Preview Card */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="bg-ivory-card border border-sand-border rounded-2xl p-6 flex flex-col items-center gap-4 text-center">
              <div className="w-full flex items-center justify-between border-b border-sand-soft pb-3">
                <h6 className="font-title text-sm font-bold text-ink-dark">معاينة الختم الرسمي الحي</h6>
                <span className="font-mono text-xs text-pine">{country.code}</span>
              </div>

              <div className="py-4">
                <OfficialStamp
                  identity={{
                    ...identity,
                    companyName,
                    companyNameEn,
                    commercialReg,
                    taxNumber,
                    stampShape,
                    letterheadAccent,
                  }}
                  country={country}
                  size={152}
                />
              </div>

              <div className="w-full p-4 rounded-xl bg-travertine border border-sand-soft text-xs text-ink-mid flex flex-col gap-1">
                <span className="font-semibold text-ink-dark">العلامة المائية الحالية:</span>
                <span>{watermarkEnabled ? watermarkText || 'مفعّلة' : 'معطلة حالياً'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: Authorized Users, RBAC Visibility Scope & Signatures */}
      {sectionTab === 'users' && (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h5 className="font-headline text-lg font-bold text-ink-dark">
                مصفوفة الصلاحيات والتوقيعات المعتمدة للمستخدمين
              </h5>
              <p className="text-xs text-ink-mid">
                كل مستخدم يرى المحاور والتقارير والكتب الرسمية المخوّل بها فقط ويوقّع بتوقيعه المعتمد.
              </p>
            </div>
            {permissions.canManageUsers && (
              <button
                type="button"
                onClick={openNewUser}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
              >
                <Plus className="w-4 h-4" />
                <span>إضافة مستخدم مخوّل</span>
              </button>
            )}
          </div>

          {showUserForm && (
            <form
              onSubmit={(e) => void handleUserSubmit(e)}
              className="bg-travertine border-2 border-pine rounded-2xl p-6 flex flex-col gap-4"
            >
              <div className="flex items-center justify-between border-b border-sand-soft pb-3">
                <h6 className="font-headline text-base font-bold text-ink-dark">
                  {editingIsSelfOnly
                    ? 'تحديث توقيعي المعتمد'
                    : editingUserId
                      ? 'تعديل بيانات وصلاحيات المستخدم'
                      : 'إضافة مستخدم مخوّل جديد'}
                </h6>
                <button
                  type="button"
                  onClick={() => setShowUserForm(false)}
                  className="text-xs font-semibold text-ink-mid hover:text-ink-dark"
                >
                  إغلاق
                </button>
              </div>

              {userFormError && (
                <div role="alert" className="p-3 rounded-xl bg-terracotta-tint border border-terracotta/30 text-xs font-semibold text-terracotta">
                  {userFormError}
                </div>
              )}

              {permissions.canManageUsers && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-ivory-card border border-sand-border">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>اسم المستخدم للدخول (بالإنجليزية)</span>
                    <input
                      type="text"
                      required
                      dir="ltr"
                      maxLength={FIELD_LIMITS.USERNAME_MAX}
                      value={uUsername}
                      onChange={(e) => setUUsername(e.target.value)}
                      placeholder="eng_tariq"
                      className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm font-mono text-left"
                    />
                  </label>

                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                    <span>
                      {editingUserId && editingHadLogin
                        ? 'تعيين رمز مرور جديد (اختياري)'
                        : 'رمز المرور للدخول (6 خانات فأكثر)'}
                    </span>
                    <input
                      type="password"
                      dir="ltr"
                      required={!editingUserId || !editingHadLogin}
                      minLength={6}
                      maxLength={64}
                      value={uPasscode}
                      onChange={(e) => setUPasscode(e.target.value)}
                      placeholder={editingUserId && editingHadLogin ? 'اتركه فارغاً للإبقاء على الحالي' : '••••••'}
                      className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm font-mono text-left"
                    />
                  </label>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الاسم الكامل</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={uName}
                    onChange={(e) => setUName(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>المسمى الوظيفي</span>
                  <input
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.JOB_TITLE_MAX}
                    value={uJob}
                    onChange={(e) => setUJob(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>الدور ونطاق الرؤية</span>
                  <select
                    disabled={!permissions.canManageUsers}
                    value={uRole}
                    onChange={(e) => {
                      const nextRole = e.target.value as UserRole;
                      setURole(nextRole);
                      setUCustomPillars(ROLE_PERMISSIONS[nextRole].allowedPillars);
                      setUCustomCompanyTabs(ROLE_PERMISSIONS[nextRole].allowedCompanyTabs);
                    }}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm disabled:opacity-60"
                  >
                    {EMPLOYEE_ROLE_OPTIONS.map((rk) => (
                      <option key={rk} value={rk}>
                        {ROLE_LABELS[rk]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="p-3 rounded-xl bg-pine-tint text-xs text-pine font-semibold">
                نطاق الرؤية الافتراضي للدور: {ROLE_PERMISSIONS[uRole].scopeSummary}
              </div>

              {permissions.canManageUsers && uRole !== 'general_manager' && (
                <div className="rounded-xl bg-ivory-card border border-sand-border p-4 flex flex-col gap-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-ink-dark">
                      فصل وتخصيص صلاحيات رؤية الشاشات والصفحات لهذا الموظف:
                    </strong>
                    <label className="inline-flex items-center gap-2 font-semibold text-ink-dark">
                      <span>انتهاء الصلاحية (للمؤقت):</span>
                      <input
                        type="date"
                        value={uExpiresAt}
                        onChange={(e) => setUExpiresAt(e.target.value)}
                        className="px-2.5 py-1 rounded-lg bg-travertine border border-sand-border text-xs"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <span className="font-semibold text-ink-mid">المحاور الرئيسية المسموح برؤيتها:</span>
                    <div className="flex flex-wrap gap-2">
                      {(Object.keys(PILLAR_LABELS) as PillarKey[]).map((pk) => {
                        const checked = uCustomPillars.includes(pk);
                        return (
                          <label
                            key={pk}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border cursor-pointer font-semibold ${
                              checked
                                ? 'bg-pine-tint border-pine text-pine'
                                : 'bg-travertine border-sand-border text-ink-mid'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setUCustomPillars((prev) =>
                                  prev.includes(pk) ? prev.filter((x) => x !== pk) : [...prev, pk]
                                )
                              }
                              className="accent-pine"
                            />
                            <span>{PILLAR_LABELS[pk]}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {uCustomPillars.includes('company') && (
                    <div className="flex flex-col gap-1.5 pt-2 border-t border-sand-soft">
                      <span className="font-semibold text-ink-mid">صفحات إدارة الشركة المسموح بها:</span>
                      <div className="flex flex-wrap gap-2">
                        {(Object.keys(COMPANY_TAB_LABELS) as CompanySubTab[]).map((ct) => {
                          const checked = uCustomCompanyTabs.includes(ct);
                          return (
                            <label
                              key={ct}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer text-[11px] font-semibold ${
                                checked
                                  ? 'bg-pine-tint border-pine text-pine'
                                  : 'bg-travertine border-sand-border text-ink-mid'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setUCustomCompanyTabs((prev) =>
                                    prev.includes(ct) ? prev.filter((x) => x !== ct) : [...prev, ct]
                                  )
                                }
                                className="accent-pine"
                              />
                              <span>{COMPANY_TAB_LABELS[ct]}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink-dark">
                  <span>سقف الاعتماد المالي ({country.currencySymbol})</span>
                  <input
                    type="number"
                    min={0}
                    disabled={!permissions.canManageUsers}
                    value={uLimit}
                    onChange={(e) => setULimit(e.target.value)}
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm font-mono tabular-nums disabled:opacity-60"
                  />
                </label>

                <label className="flex items-center gap-2 pt-4 text-xs font-semibold text-ink-dark">
                  <input
                    type="checkbox"
                    disabled={!permissions.canManageUsers}
                    checked={uStamp}
                    onChange={(e) => setUStamp(e.target.checked)}
                    className="accent-pine w-4 h-4"
                  />
                  <span>مخوّل باستخدام الختم الرسمي</span>
                </label>

                <label className="flex items-center gap-2 pt-4 text-xs font-semibold text-ink-dark">
                  <input
                    type="checkbox"
                    disabled={!permissions.canManageUsers}
                    checked={uActive}
                    onChange={(e) => setUActive(e.target.checked)}
                    className="accent-pine w-4 h-4"
                  />
                  <span>حساب نشط ومفعل</span>
                </label>
              </div>

              <div className="flex flex-col gap-3 pt-2 border-t border-sand-soft">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-semibold text-ink-dark">نمط التوقيع المعتمد:</span>
                  <button
                    type="button"
                    onClick={() => setUSigStyle('drawn')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      uSigStyle === 'drawn' ? 'bg-pine text-ivory-card' : 'bg-ivory-card border border-sand-border'
                    }`}
                  >
                    رسم توقيع يدوي
                  </button>
                  <button
                    type="button"
                    onClick={() => setUSigStyle('typed')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      uSigStyle === 'typed' ? 'bg-pine text-ivory-card' : 'bg-ivory-card border border-sand-border'
                    }`}
                  >
                    توقيع خطي بالاسم
                  </button>
                </div>

                {uSigStyle === 'drawn' ? (
                  <SignaturePad value={uSigData} onChange={setUSigData} />
                ) : (
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.NAME_MAX}
                    value={uSigData}
                    onChange={(e) => setUSigData(e.target.value)}
                    placeholder="اكتب نص التوقيع الخطي المعتمد..."
                    className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border text-sm"
                  />
                )}
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowUserForm(false)}
                  className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                >
                  {saving ? 'جاري الحفظ...' : 'اعتماد وحفظ التوقيع'}
                </button>
              </div>
            </form>
          )}

          {/* Team Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {authorizedUsers.map((member) => {
              const isCurrent = member.id === activeUser.id;
              const rolePerm = ROLE_PERMISSIONS[member.role];
              const canEditThis = permissions.canManageUsers || isCurrent;
              return (
                <article
                  key={member.id}
                  className={`rounded-2xl p-5 border flex flex-col justify-between gap-4 ${
                    isCurrent
                      ? 'bg-pine-tint border-pine'
                      : 'bg-travertine border-sand-border'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2">
                        <h6 className="font-headline text-base font-bold text-ink-dark">{member.name}</h6>
                        {isCurrent && (
                          <span className="text-[11px] font-semibold bg-pine text-ivory-card px-2 py-0.5 rounded-full">
                            نشط الآن
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-ink-mid">{member.jobTitle}</span>
                      <span className="text-xs font-semibold text-pine mt-0.5">
                        {ROLE_LABELS[member.role]}
                      </span>
                      <span
                        dir="ltr"
                        className={`text-[11px] font-mono mt-1 self-start px-2 py-0.5 rounded-md border ${
                          member.username
                            ? 'bg-ivory-card border-pine/30 text-pine'
                            : 'bg-ivory-card border-sand-border text-ink-soft'
                        }`}
                      >
                        {member.username ? `@${member.username}` : 'بانتظار تعيين حساب دخول'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {canEditThis && (
                        <button
                          type="button"
                          onClick={() => openEditUser(member)}
                          aria-label={`تعديل ${member.name}`}
                          className="p-1.5 rounded-lg bg-ivory-card border border-sand-border text-ink-mid hover:text-pine hover:border-pine"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {permissions.canManageUsers && authorizedUsers.length > 1 && !isCurrent && (
                        <button
                          type="button"
                          onClick={() => void onDeleteUser(member.id)}
                          aria-label={`حذف ${member.name}`}
                          className="p-1.5 rounded-lg bg-ivory-card border border-sand-border text-ink-mid hover:text-terracotta hover:border-terracotta"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-ink-mid leading-5 bg-ivory-card/70 border border-sand-soft rounded-xl p-3">
                    {rolePerm.scopeSummary}
                  </p>

                  <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                    <div>
                      <span className="text-ink-soft">سقف الاعتماد المالي</span>
                      <div className="font-semibold text-ink-dark mt-0.5">
                        {formatFullCurrency(member.approvalLimit, country)}
                      </div>
                    </div>
                    <div>
                      <span className="text-ink-soft">صلاحية الختم الرسمي</span>
                      <div className={`font-semibold mt-0.5 ${member.canStampOfficial ? 'text-pine' : 'text-ink-mid'}`}>
                        {member.canStampOfficial ? 'مخوّل بالختم الرسمي' : 'توقيع شخصي فقط'}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-sand-soft flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="bg-white rounded-xl border border-sand-soft px-3 py-1.5 flex-1 flex items-center justify-center">
                        <SignaturePreview
                          style={member.signatureStyle}
                          data={member.signatureData}
                          signerName={member.name}
                        />
                      </div>
                      {isCurrent && onChangeOwnPasscode && activeUser.id !== 'usr_env_gm' && (
                        <button
                          type="button"
                          onClick={() => {
                            setPasscodeError('');
                            setShowPasscodeBox((v) => !v);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark hover:border-pine whitespace-nowrap"
                        >
                          <KeyRound className="w-3.5 h-3.5 text-pine" />
                          <span>تغيير رمز المرور</span>
                        </button>
                      )}
                    </div>

                    {isCurrent && showPasscodeBox && onChangeOwnPasscode && (
                      <form
                        onSubmit={(e) => void handlePasscodeSubmit(e)}
                        className="p-3 rounded-xl bg-ivory-card border border-sand-border flex flex-col gap-2.5"
                      >
                        {passcodeError && (
                          <p className="text-xs font-semibold text-terracotta">{passcodeError}</p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="password"
                            required
                            dir="ltr"
                            value={curPasscode}
                            onChange={(e) => setCurPasscode(e.target.value)}
                            placeholder="الرمز الحالي"
                            className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border text-xs font-mono text-left"
                          />
                          <input
                            type="password"
                            required
                            minLength={6}
                            dir="ltr"
                            value={nextPasscode}
                            onChange={(e) => setNextPasscode(e.target.value)}
                            placeholder="الرمز الجديد (6+ خانات)"
                            className="px-3 py-1.5 rounded-lg bg-travertine border border-sand-border text-xs font-mono text-left"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowPasscodeBox(false)}
                            className="px-3 py-1 rounded-lg text-xs font-semibold text-ink-mid"
                          >
                            إلغاء
                          </button>
                          <button
                            type="submit"
                            disabled={saving}
                            className="px-3.5 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
                          >
                            حفظ الرمز
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
