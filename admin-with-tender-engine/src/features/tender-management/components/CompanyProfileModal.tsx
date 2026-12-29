import { useState, useRef, useEffect, ChangeEvent, FormEvent } from 'react';
import { Building2, Upload, Trash2, X } from 'lucide-react';
import { CompanyProfile } from '../types/domain';
import { sanitizeCompanyCode, formatReferenceNumber } from '../domain/reference';
import { validateCompanyProfileInput } from '../domain/validation';

interface CompanyProfileModalProps {
  open: boolean;
  initialProfile: CompanyProfile | null;
  isFirstRun?: boolean;
  nextYearSeqPreview: number;
  onClose: () => void;
  onSave: (profile: CompanyProfile) => Promise<void>;
}

const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export function CompanyProfileModal({
  open,
  initialProfile,
  isFirstRun = false,
  nextYearSeqPreview,
  onClose,
  onSave,
}: CompanyProfileModalProps) {
  const [companyName, setCompanyName] = useState('');
  const [companyCode, setCompanyCode] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [trn, setTrn] = useState('');
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setCompanyName(initialProfile?.companyName ?? '');
    setCompanyCode(initialProfile?.companyCode ?? '');
    setLogoDataUrl(initialProfile?.logoDataUrl ?? null);
    setPhone(initialProfile?.phone ?? '');
    setEmail(initialProfile?.email ?? '');
    setAddress(initialProfile?.address ?? '');
    setTrn(initialProfile?.trn ?? '');
    setErrors([]);
    setSaving(false);
  }, [open, initialProfile]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const currentYear = new Date().getFullYear();
  const sanitizedPreview = sanitizeCompanyCode(companyCode) || 'PRJ';
  const refPreview = formatReferenceNumber(sanitizedPreview, currentYear, nextYearSeqPreview);

  const handleLogoChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      setErrors(['يرجى اختيار ملف صورة صالح (PNG أو JPG أو WebP).']);
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      setErrors(['حجم الشعار كبير جداً (الحد الأقصى 2 ميجابايت).']);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogoDataUrl(reader.result);
        setErrors([]);
      }
    };
    reader.onerror = () => {
      setErrors(['تعذّرت قراءة ملف الشعار.']);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedCode = sanitizeCompanyCode(companyCode);
    const check = validateCompanyProfileInput({
      companyName,
      companyCode: cleanedCode,
      email,
    });
    if (!check.valid) {
      setErrors(check.errors);
      return;
    }

    setSaving(true);
    setErrors([]);
    try {
      await onSave({
        companyName: companyName.trim(),
        companyCode: cleanedCode,
        logoDataUrl,
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        trn: trn.trim(),
        updatedAt: new Date().toISOString(),
      });
      onClose();
    } catch (err) {
      setErrors([err instanceof Error ? err.message : 'تعذّر حفظ ملف الشركة.']);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/35 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="company-profile-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EBEBE8] px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF2F2] text-[#2F5D62]">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h2 id="company-profile-title" className="text-base font-semibold text-[#1F2328]">
                {isFirstRun ? 'إعداد ملف الشركة' : 'ملف الشركة وبيانات التواصل'}
              </h2>
              <p className="text-xs text-[#5C636B]">
                يُستخدم الاختصار في الأرقام المرجعية التلقائية، وتظهر بيانات الشركة في المطبوعات.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C636B] transition hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5">
          {errors.length > 0 && (
            <div className="mb-4 rounded-xl border border-[#E6C7C7] bg-[#FDF5F5] px-4 py-3 text-sm text-[#7A2424]">
              <ul className="list-inside list-disc space-y-1">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                اسم الشركة <span className="text-[#B43E3E]">*</span>
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="مثال: شركة المدار الهندسية للمقاولات"
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
                autoFocus
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                اختصار الشركة للرقم المرجعي <span className="text-[#B43E3E]">*</span>
              </label>
              <input
                type="text"
                dir="ltr"
                value={companyCode}
                onChange={(e) => setCompanyCode(sanitizeCompanyCode(e.target.value))}
                placeholder="KRV"
                maxLength={8}
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 font-mono text-sm uppercase tracking-wider text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-[#5C636B]">
                الرقم المرجعي القادم:{' '}
                <span dir="ltr" className="inline-block font-mono font-semibold text-[#2F5D62]">
                  {refPreview}
                </span>
              </p>
              <p className="mt-0.5 text-[11px] text-[#788088]">
                تغيير الاختصار لاحقاً لا يغيّر أرقام المناقصات السابقة.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                شعار الشركة
              </label>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#EBEBE8] bg-[#F3F3F1]">
                  {logoDataUrl ? (
                    <img
                      src={logoDataUrl}
                      alt="شعار الشركة"
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <Building2 className="h-6 w-6 text-[#788088]" />
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 text-xs font-medium text-[#1F2328] transition hover:bg-[#F3F3F1] cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {logoDataUrl ? 'تغيير الشعار' : 'رفع شعار'}
                  </button>
                  {logoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setLogoDataUrl(null)}
                      className="inline-flex items-center gap-1 text-xs text-[#B43E3E] hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      إزالة الشعار
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">رقم الهاتف</label>
              <input
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+971 50 000 0000"
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">البريد الإلكتروني</label>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tenders@company.ae"
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">العنوان</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الإمارة، المنطقة، المبنى"
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 text-sm text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-medium text-[#1F2328]">
                الرقم الضريبي (TRN) اختياري
              </label>
              <input
                type="text"
                dir="ltr"
                value={trn}
                onChange={(e) => setTrn(e.target.value)}
                placeholder="100XXXXXXXXXXXX"
                className="w-full min-h-[44px] rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3.5 py-2.5 font-mono text-sm text-[#1F2328] placeholder:text-[#788088] focus:border-[#2F5D62] focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBE8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 text-sm font-medium text-[#5C636B] transition hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            >
              {isFirstRun ? 'تخطي الآن' : 'إلغاء'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-xl bg-[#2F5D62] px-5 text-sm font-medium text-[#FEFEFC] transition hover:bg-[#24494D] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'جارٍ الحفظ...' : 'حفظ ملف الشركة'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
