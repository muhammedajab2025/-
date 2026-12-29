import { useRef, useState, ChangeEvent, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  BackupMeta,
  CompanyProfile,
  ConditionPhoto,
  ImportValidationResult,
  MarketPriceResource,
  SequenceCounters,
  TenderProject,
} from '../types/domain';
import { buildExportEnvelopeV2, validateImportPayload } from '../domain/validation';

interface ImportExportModalProps {
  open: boolean;
  projects: TenderProject[];
  photos: ConditionPhoto[];
  companyProfile: CompanyProfile | null;
  sequenceCounters: SequenceCounters;
  marketPriceCatalog: MarketPriceResource[];
  backupMeta: BackupMeta;
  onClose: () => void;
  onExportComplete: (exportedAt: string) => Promise<void>;
  onImportConfirm: (result: ImportValidationResult, mode: 'merge' | 'replace') => Promise<void>;
  onRequestClearAll: () => void;
}

function formatDateTimeAr(iso: string | null): string {
  if (!iso) return 'لم يتم بعد';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('ar-AE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function ImportExportModal({
  open,
  projects,
  photos,
  companyProfile,
  sequenceCounters,
  marketPriceCatalog,
  backupMeta,
  onClose,
  onExportComplete,
  onImportConfirm,
  onRequestClearAll,
}: ImportExportModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [mode, setMode] = useState<'merge' | 'replace'>('replace');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setValidation(null);
    setFileName('');
    setMode('replace');
    setBusy(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const totalItems = projects.reduce((sum, p) => sum + p.items.length, 0);

  const handleExport = async () => {
    setBusy(true);
    try {
      const envelope = buildExportEnvelopeV2({
        companyProfile,
        sequenceCounters,
        projects,
        photos,
        marketPriceCatalog,
      });
      const blob = new Blob([JSON.stringify(envelope, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `boq-backup-${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      await onExportComplete(envelope.exportedAt);
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const res = validateImportPayload(reader.result);
        setValidation(res);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyImport = async () => {
    if (!validation || !validation.valid) return;
    setBusy(true);
    try {
      await onImportConfirm(validation, mode);
      setValidation(null);
      setFileName('');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F2328]/40 p-3 sm:p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] shadow-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#EBEBE8] px-5 py-4">
          <div>
            <h2 id="backup-modal-title" className="text-base font-semibold text-[#1F2328]">
              النسخ الاحتياطي والاستعادة
            </h2>
            <p className="mt-0.5 text-xs text-[#5C636B]">
              آخر نسخة احتياطية: <strong className="text-[#1F2328]">{formatDateTimeAr(backupMeta.lastBackupAt)}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Export section */}
          <div className="rounded-xl border border-[#EBEBE8] bg-[#F7F7F4] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2328]">تصدير نسخة احتياطية كاملة</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#5C636B]">
                  تشمل ملف الشركة والشعار، جميع المناقصات والبنود، صور حالة الاستكمال، وعدّاد التسلسل المرجعي.
                </p>
              </div>
              <button
                type="button"
                onClick={handleExport}
                disabled={busy}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#2F5D62] px-4 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] disabled:opacity-60 cursor-pointer shrink-0"
              >
                <Download className="h-4 w-4" />
                تصدير JSON
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-[#EBEBE8] text-xs">
              <div>
                <span className="text-[#788088] block">المناقصات</span>
                <strong className="tabular-nums text-[#1F2328]">{projects.length}</strong>
              </div>
              <div>
                <span className="text-[#788088] block">البنود</span>
                <strong className="tabular-nums text-[#1F2328]">{totalItems}</strong>
              </div>
              <div>
                <span className="text-[#788088] block">الصور</span>
                <strong className="tabular-nums text-[#1F2328]">{photos.length}</strong>
              </div>
              <div>
                <span className="text-[#788088] block">دليل الأسعار</span>
                <strong className="tabular-nums text-[#1F2328]">{marketPriceCatalog.length}</strong>
              </div>
              <div>
                <span className="text-[#788088] block">ملف الشركة</span>
                <strong className="text-[#1F2328]">
                  {companyProfile ? (companyProfile.logoDataUrl ? 'مع شعار' : 'بدون شعار') : 'غير معدّ'}
                </strong>
              </div>
            </div>
          </div>

          {typeof window !== 'undefined' && window.location.protocol !== 'file:' && (
            <div className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2328]">نسخة HTML</h3>
              </div>
              <a
                href="./boq-app.html"
                download="boq-tender-app.html"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#2F5D62] bg-[#EAF2F2] px-4 text-sm font-medium text-[#2F5D62] hover:bg-[#DCE9E9] shrink-0"
              >
                <Download className="h-4 w-4" />
                تحميل نسخة HTML
              </a>
            </div>
          )}

          {/* Import section */}
          <div className="rounded-xl border border-[#EBEBE8] bg-[#FEFEFC] p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#1F2328]">استيراد / استعادة نسخة احتياطية</h3>
                <p className="mt-1 text-xs text-[#5C636B]">
                  يتم فحص الملف والتحقق منه قبل أي تعديل. لن تتغير بياناتك عند فشل التحقق.
                </p>
              </div>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-4 text-sm font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer shrink-0"
              >
                <Upload className="h-4 w-4" />
                اختيار ملف JSON
              </button>
            </div>

            {validation && (
              <div
                className={`rounded-xl border p-4 space-y-3 text-xs ${
                  validation.valid
                    ? 'border-[#CFE0D8] bg-[#F4F9F6] text-[#1E4F3A]'
                    : 'border-[#E6C7C7] bg-[#FDF5F5] text-[#7A2424]'
                }`}
              >
                <div className="flex items-start gap-2">
                  {validation.valid ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#2B6E52]" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#B43E3E]" />
                  )}
                  <div className="min-w-0">
                    <p className="font-semibold">
                      {validation.valid
                        ? `تم التحقق من الملف بنجاح (${fileName})`
                        : `تعذّر استيراد الملف (${fileName})`}
                    </p>
                    {validation.valid && (
                      <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2 text-[#1F2328]">
                        <span>المناقصات: <strong className="tabular-nums">{validation.projectCount}</strong></span>
                        <span>البنود: <strong className="tabular-nums">{validation.itemCount}</strong></span>
                        <span>الصور: <strong className="tabular-nums">{validation.photoCount}</strong></span>
                        <span>دليل الأسعار: <strong className="tabular-nums">{validation.priceResourceCount}</strong></span>
                        <span>ملف الشركة: <strong>{validation.hasCompanyProfile ? 'موجود' : 'غير موجود'}</strong></span>
                        <span>الشعار: <strong>{validation.hasLogo ? 'موجود' : 'غير موجود'}</strong></span>
                        <span>الإصدار: <strong dir="ltr" className="inline-block font-mono">v{validation.schemaVersion}</strong></span>
                      </div>
                    )}
                  </div>
                </div>

                {validation.errors.length > 0 && (
                  <ul className="list-inside list-disc space-y-1">
                    {validation.errors.map((err, i) => (
                      <li key={i}>{err}</li>
                    ))}
                  </ul>
                )}

                {validation.warnings.length > 0 && (
                  <ul className="list-inside list-disc space-y-1 text-[#7D4A0A]">
                    {validation.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}

                {validation.valid && (
                  <div className="space-y-3 border-t border-[#CFE0D8] pt-3">
                    <div className="flex flex-wrap gap-3 text-[#1F2328]">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="import-mode"
                          checked={mode === 'replace'}
                          onChange={() => setMode('replace')}
                          className="accent-[#2F5D62]"
                        />
                        <span>استبدال كامل البيانات الحالية</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="import-mode"
                          checked={mode === 'merge'}
                          onChange={() => setMode('merge')}
                          className="accent-[#2F5D62]"
                        />
                        <span>دمج مع البيانات الحالية</span>
                      </label>
                    </div>
                    <p className="text-[11px] text-[#5C636B]">
                      ملاحظة: عدّاد التسلسل المرجعي يحتفظ دائماً بأعلى رقم لمنع تكرار الأرقام المرجعية.
                    </p>
                    <button
                      type="button"
                      onClick={handleApplyImport}
                      disabled={busy}
                      className="min-h-[42px] rounded-xl bg-[#2B6E52] px-5 text-sm font-medium text-[#FEFEFC] hover:bg-[#235A43] disabled:opacity-60 cursor-pointer"
                    >
                      {busy ? 'جارٍ الاستعادة...' : 'تأكيد الاستعادة الآن'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Safe wipe option for reset / export-wipe-import verification */}
          <div className="rounded-xl border border-[#E6C7C7] bg-[#FDF5F5]/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[#7A2424]">مسح جميع البيانات المحلية</h3>
              <p className="mt-0.5 text-xs text-[#7A2424]/85">
                يحذف كل المناقصات والصور وملف الشركة وعدّاد التسلسل من هذا المتصفح. صدّر نسخة احتياطية أولاً.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestClearAll}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#B43E3E]/40 bg-[#FEFEFC] px-3.5 text-xs font-medium text-[#B43E3E] hover:bg-[#F8EAEA] cursor-pointer shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" />
              مسح البيانات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
