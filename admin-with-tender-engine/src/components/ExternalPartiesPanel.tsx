import { useState, type FormEvent } from 'react';
import { Building2, KeyRound, Plus, ShieldCheck, UserPlus } from 'lucide-react';
import type { ExternalParty, ExternalPartyKind, Project } from '../types/erp';

interface ExternalPartiesPanelProps {
  parties: ExternalParty[];
  projects: Project[];
  canManageParties: boolean;
  canCreateAccounts: boolean;
  onCreateParty: (input: {
    kind: ExternalPartyKind;
    name: string;
    organization: string;
    phone: string;
    email: string;
    commercialReg?: string;
    specialty?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }) => Promise<void>;
  onCreatePortalAccount: (input: {
    partyId?: string;
    role: 'client' | 'consultant' | 'supplier';
    username: string;
    passcode: string;
    name: string;
    organization?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }) => Promise<void>;
}

const KIND_LABELS: Record<ExternalPartyKind, string> = {
  client: 'عميل / مالك مشروع',
  consultant: 'مكتب استشاري مشرف',
  supplier: 'مورّد مواد ومعدات',
};

export function ExternalPartiesPanel({
  parties,
  projects,
  canManageParties,
  canCreateAccounts,
  onCreateParty,
  onCreatePortalAccount,
}: ExternalPartiesPanelProps) {
  const [filterKind, setFilterKind] = useState<'all' | ExternalPartyKind>('all');
  const [showAddParty, setShowAddParty] = useState(false);
  const [accountTarget, setAccountTarget] = useState<ExternalParty | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  // Add party state
  const [kind, setKind] = useState<ExternalPartyKind>('client');
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [commercialReg, setCommercialReg] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [selectedProjIds, setSelectedProjIds] = useState<string[]>([]);

  // Account creation state
  const [accUsername, setAccUsername] = useState('');
  const [accPasscode, setAccPasscode] = useState('');

  const filtered = parties.filter((p) => filterKind === 'all' || p.kind === filterKind);

  const toggleProj = (id: string) => {
    setSelectedProjIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handlePartySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      const projNames = projects
        .filter((p) => selectedProjIds.includes(p.id))
        .map((p) => p.name);
      await onCreateParty({
        kind,
        name: name.trim(),
        organization: organization.trim(),
        phone: phone.trim(),
        email: email.trim(),
        commercialReg: commercialReg.trim() || undefined,
        specialty: specialty.trim() || undefined,
        assignedProjectIds: selectedProjIds,
        assignedProjectNames: projNames,
      });
      setName('');
      setOrganization('');
      setPhone('');
      setEmail('');
      setCommercialReg('');
      setSpecialty('');
      setSelectedProjIds([]);
      setShowAddParty(false);
      setStatusMsg('تم تسجيل الجهة الخارجية في السجل بنجاح.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر تسجيل الجهة.');
    } finally {
      setBusy(false);
    }
  };

  const handleAccountSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!accountTarget) return;
    setErrMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      await onCreatePortalAccount({
        partyId: accountTarget.id,
        role: accountTarget.kind,
        username: accUsername.trim(),
        passcode: accPasscode,
        name: accountTarget.name,
        organization: accountTarget.organization,
        assignedProjectIds: accountTarget.assignedProjectIds,
        assignedProjectNames: accountTarget.assignedProjectNames,
      });
      setAccountTarget(null);
      setAccUsername('');
      setAccPasscode('');
      setStatusMsg('تم إنشاء وتفعيل حساب البوابة المعزولة بنجاح.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'تعذر تفعيل حساب البوابة.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border text-xs">
          {(
            [
              ['all', `الكل (${parties.length})`],
              ['client', 'العملاء'],
              ['consultant', 'الاستشاريون'],
              ['supplier', 'المورّدون'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3.5 py-2 rounded-xl font-semibold ${
                filterKind === k ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {canManageParties && (
          <button
            type="button"
            onClick={() => setShowAddParty((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة عميل / استشاري / مورّد</span>
          </button>
        )}
      </div>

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

      {showAddParty && (
        <form
          onSubmit={(e) => void handlePartySubmit(e)}
          className="rounded-2xl bg-travertine border border-pine p-5 flex flex-col gap-3 text-xs"
        >
          <h5 className="font-title text-sm font-bold text-ink-dark">تسجيل جهة خارجية جديدة</h5>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ExternalPartyKind)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
            >
              <option value="client">عميل / مالك مشروع</option>
              <option value="consultant">استشاري هندسي مشرف</option>
              <option value="supplier">مورّد مواد ومعدات</option>
            </select>
            <input
              type="text"
              required
              placeholder="اسم الجهة / المؤسسة"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
            />
            <input
              type="text"
              required
              placeholder="المسؤول المفوض"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
            />
            <input
              type="text"
              required
              dir="ltr"
              placeholder="رقم الجوال"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border font-mono text-left"
            />
            <input
              type="email"
              required
              dir="ltr"
              placeholder="البريد الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border font-mono text-left"
            />
            <input
              type="text"
              placeholder="التخصص / رقم السجل"
              value={specialty || commercialReg}
              onChange={(e) => {
                setSpecialty(e.target.value);
                setCommercialReg(e.target.value);
              }}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border"
            />
          </div>

          {kind !== 'supplier' && projects.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-1">
              <span className="font-semibold text-ink-dark">المشاريع المسندة للعرض في البوابة:</span>
              <div className="flex flex-wrap gap-2">
                {projects.map((p) => (
                  <label
                    key={p.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedProjIds.includes(p.id)}
                      onChange={() => toggleProj(p.id)}
                      className="accent-pine"
                    />
                    <span>{p.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddParty(false)}
              className="px-4 py-2 rounded-lg border border-sand-border text-ink-mid font-semibold"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-pine text-ivory-card font-semibold"
            >
              حفظ الجهة
            </button>
          </div>
        </form>
      )}

      {accountTarget && (
        <form
          onSubmit={(e) => void handleAccountSubmit(e)}
          className="rounded-2xl bg-pine-tint border border-pine p-4 flex flex-wrap items-end gap-3 text-xs"
        >
          <div className="w-full flex items-center justify-between">
            <span className="font-bold text-pine inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              إنشاء حساب دخول معزول لـ {accountTarget.organization} ({KIND_LABELS[accountTarget.kind]})
            </span>
          </div>
          <label className="flex flex-col gap-1 font-semibold text-ink-dark">
            <span>اسم المستخدم (إنجليزي)</span>
            <input
              type="text"
              required
              dir="ltr"
              value={accUsername}
              onChange={(e) => setAccUsername(e.target.value)}
              placeholder="client.alpha"
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border font-mono text-left"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink-dark">
            <span>رمز المرور (6+ خانات)</span>
            <input
              type="password"
              required
              minLength={6}
              dir="ltr"
              value={accPasscode}
              onChange={(e) => setAccPasscode(e.target.value)}
              className="px-3 py-2 rounded-lg bg-ivory-card border border-sand-border font-mono text-left"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-pine text-ivory-card font-semibold"
          >
            تفعيل الحساب
          </button>
          <button
            type="button"
            onClick={() => setAccountTarget(null)}
            className="px-3 py-2 rounded-lg border border-sand-border text-ink-mid font-semibold"
          >
            إلغاء
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((p) => (
          <article
            key={p.id}
            className="rounded-2xl bg-travertine border border-sand-border p-4 flex flex-col justify-between gap-3 text-xs"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-pine">{KIND_LABELS[p.kind]}</span>
                {p.portalUsername && (
                  <span dir="ltr" className="font-mono text-[11px] bg-pine-tint text-pine px-2 py-0.5 rounded">
                    @{p.portalUsername}
                  </span>
                )}
              </div>
              <h6 className="font-headline text-base font-bold text-ink-dark flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-pine shrink-0" />
                <span>{p.organization}</span>
              </h6>
              <p className="text-ink-mid">المسؤول: {p.name}</p>
              <p className="text-ink-soft font-mono" dir="ltr">
                {p.phone} · {p.email}
              </p>
              {p.assignedProjectNames && p.assignedProjectNames.length > 0 && (
                <p className="text-[11px] text-ink-dark bg-ivory-card rounded-lg p-2 mt-1">
                  <strong>المشاريع المرتبطة:</strong> {p.assignedProjectNames.join('، ')}
                </p>
              )}
            </div>

            {canCreateAccounts && !p.portalUsername && (
              <button
                type="button"
                onClick={() => {
                  setAccountTarget(p);
                  setAccUsername('');
                  setAccPasscode('');
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-pine text-pine font-semibold hover:bg-pine-tint"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>تفعيل بوابة دخول معزولة</span>
              </button>
            )}
            {p.portalUsername && (
              <div className="text-[11px] text-pine font-semibold inline-flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5" />
                <span>حساب البوابة المعزولة مفعل</span>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
