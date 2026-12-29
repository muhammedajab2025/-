import { useEffect, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, Eye, EyeOff, Globe, Handshake, Lock, ShieldCheck } from 'lucide-react';
import { COUNTRY_LIST, type CountryCode } from '../data/countries';
import {
  applySubcontractorQualification,
  bootstrapGeneralManager,
  fetchAuthStatus,
  loginEmployee,
  type AuthSessionResponse,
} from '../services/authService';

interface AuthScreenProps {
  countryCode: CountryCode;
  onSelectCountry: (code: CountryCode) => void;
  onAuthenticated: (session: AuthSessionResponse) => void;
}

type AuthMode = 'login' | 'bootstrap_gm' | 'subcontractor_apply';

export function AuthScreen({
  countryCode,
  onSelectCountry,
  onAuthenticated,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [gmConfigured, setGmConfigured] = useState(true);
  const [statusLoaded, setStatusLoaded] = useState(false);

  // Login & GM bootstrap fields
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);

  // Subcontractor qualification fields
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [commercialReg, setCommercialReg] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    void fetchAuthStatus()
      .then((res) => {
        setGmConfigured(res.gmConfigured);
        setStatusLoaded(true);
        if (!res.gmConfigured) {
          setMode('bootstrap_gm');
        }
      })
      .catch(() => {
        setStatusLoaded(true);
      });
  }, []);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setFormError('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSuccessMsg('');

    const cleanUsername = username.trim();

    if (mode === 'login') {
      if (!cleanUsername || !passcode) {
        setFormError('يرجى إدخال اسم المستخدم ورمز المرور.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await loginEmployee(cleanUsername, passcode);
        onAuthenticated(session);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'تعذر تسجيل الدخول.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!/^[a-zA-Z0-9_.\-]{3,40}$/.test(cleanUsername)) {
      setFormError('اسم المستخدم يجب أن يكون بالإنجليزية (3 أحرف على الأقل).');
      return;
    }
    if (passcode.length < 6) {
      setFormError('رمز المرور يجب أن لا يقل عن 6 خانات.');
      return;
    }
    if (passcode !== confirmPasscode) {
      setFormError('رمز المرور وتأكيده غير متطابقين.');
      return;
    }

    if (mode === 'bootstrap_gm') {
      const cleanName = name.trim();
      if (cleanName.length < 2) {
        setFormError('يرجى إدخال اسم صاحب العمل / المدير العام.');
        return;
      }
      setSubmitting(true);
      try {
        const session = await bootstrapGeneralManager({
          name: cleanName,
          username: cleanUsername,
          passcode,
          jobTitle: 'صاحب العمل / المدير العام',
        });
        onAuthenticated(session);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'تعذر تأسيس حساب المدير العام.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Subcontractor qualification application
    if (
      companyName.trim().length < 2 ||
      contactName.trim().length < 2 ||
      commercialReg.trim().length < 2 ||
      specialty.trim().length < 2 ||
      phone.trim().length < 5 ||
      email.trim().length < 4
    ) {
      setFormError('يرجى استكمال كافة بيانات المنشأة والتواصل والتخصص.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await applySubcontractorQualification({
        companyName: companyName.trim(),
        contactName: contactName.trim(),
        commercialReg: commercialReg.trim(),
        specialty: specialty.trim(),
        phone: phone.trim(),
        email: email.trim(),
        username: cleanUsername,
        passcode,
      });
      setSuccessMsg(res.message);
      setCompanyName('');
      setContactName('');
      setCommercialReg('');
      setSpecialty('');
      setPhone('');
      setEmail('');
      setUsername('');
      setPasscode('');
      setConfirmPasscode('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'تعذر إرسال طلب التأهيل.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-travertine text-ink-dark flex flex-col p-4 md:p-8">
      <div className="w-full max-w-lg mx-auto flex justify-end">
        <label className="inline-flex items-center gap-2 bg-ivory-card border border-sand-border hover:border-pine rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-dark">
          <Globe className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
          <span className="sr-only">اختيار الدولة</span>
          <select
            aria-label="اختيار الدولة والمعايير"
            value={countryCode}
            onChange={(e) => onSelectCountry(e.target.value as CountryCode)}
            className="bg-transparent border-0 p-0 text-xs font-semibold text-ink-dark focus:ring-0 cursor-pointer"
          >
            {COUNTRY_LIST.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name} ({c.currencySymbol})
              </option>
            ))}
          </select>
        </label>
      </div>

      <main className="flex-1 flex flex-col items-center justify-center py-6">
        <div className="w-full max-w-lg flex flex-col items-center gap-6">
          <div className="flex flex-col items-center text-center gap-2.5">
            <div className="w-12 h-12 rounded-2xl bg-pine text-ivory-card flex items-center justify-center">
              <Building2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="font-headline text-2xl font-bold text-ink-dark">منصة كورفيكس</h1>
            <p className="text-[13px] text-ink-mid">
              نظام إدارة المقاولات — دخول الإدارة والموظفين والعملاء والاستشاريين والموردين ومقاولي الباطن
            </p>
          </div>

          <section className="w-full bg-ivory-card border border-sand-border rounded-3xl p-6 md:p-7 flex flex-col gap-5">
            {statusLoaded && !gmConfigured ? (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border">
                <button
                  type="button"
                  onClick={() => switchMode('bootstrap_gm')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
                    mode === 'bootstrap_gm'
                      ? 'bg-pine text-ivory-card'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  تأسيس صاحب العمل / المدير
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-pine text-ivory-card'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  تسجيل دخول
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-travertine border border-sand-border">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-pine text-ivory-card'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  تسجيل دخول
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('subcontractor_apply')}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors ${
                    mode === 'subcontractor_apply'
                      ? 'bg-pine text-ivory-card'
                      : 'text-ink-mid hover:text-ink-dark'
                  }`}
                >
                  طلب تأهيل مقاول باطن
                </button>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-terracotta-tint border border-terracotta/30 text-xs font-semibold text-terracotta"
              >
                {formError}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-pine-tint border border-pine/30 text-xs font-semibold text-pine flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
              {mode === 'bootstrap_gm' && (
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                  <span>اسم صاحب العمل / المدير العام</span>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm"
                  />
                </label>
              )}

              {mode === 'subcontractor_apply' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>اسم منشأة المقاول</span>
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>اسم المفوض / المسؤول</span>
                      <input
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>السجل التجاري / الترخيص</span>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={commercialReg}
                        onChange={(e) => setCommercialReg(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>التخصص الفني</span>
                      <input
                        type="text"
                        required
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        placeholder="كهرباء، تكييف، خرسانة، واجهات..."
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>رقم الجوال</span>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                      <span>البريد الإلكتروني</span>
                      <input
                        type="email"
                        required
                        dir="ltr"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                      />
                    </label>
                  </div>
                </>
              )}

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                <span>اسم المستخدم</span>
                <input
                  type="text"
                  required
                  dir="ltr"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                <span>رمز المرور</span>
                <div className="relative">
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    required
                    minLength={mode === 'login' ? 4 : 6}
                    dir="ltr"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full px-3.5 py-2.5 pl-10 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasscode((v) => !v)}
                    aria-label={showPasscode ? 'إخفاء رمز المرور' : 'إظهار رمز المرور'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft hover:text-ink-dark"
                  >
                    {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>

              {(mode === 'bootstrap_gm' || mode === 'subcontractor_apply') && (
                <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-dark">
                  <span>تأكيد رمز المرور</span>
                  <input
                    type={showPasscode ? 'text' : 'password'}
                    required
                    minLength={6}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl bg-travertine border border-sand-border text-sm font-mono text-left"
                  />
                </label>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-1 w-full py-3 px-5 rounded-xl bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover disabled:opacity-50 inline-flex items-center justify-center gap-2"
              >
                {mode === 'login' ? (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>{submitting ? 'جاري الدخول...' : 'تسجيل دخول'}</span>
                  </>
                ) : mode === 'bootstrap_gm' ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>{submitting ? 'جاري التأسيس...' : 'تأسيس حساب المدير العام'}</span>
                  </>
                ) : (
                  <>
                    <Handshake className="w-4 h-4" />
                    <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب التأهيل للاعتماد'}</span>
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
