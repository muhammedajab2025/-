import { AlertTriangle, CheckCircle2, RotateCcw, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface ToastBarProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function ToastBar({ toast, onDismiss }: ToastBarProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';
  const isSuccess = toast.tone === 'success';

  return (
    <div
      className="fixed bottom-6 inset-x-4 sm:inset-x-auto sm:left-6 z-50 sm:max-w-md"
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
    >
      <div
        className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-modal text-sm ${
          isError
            ? 'border-[#E6C7C7] bg-[#FDF5F5] text-[#7A2424]'
            : isSuccess
            ? 'border-[#CFE0D8] bg-[#F4F9F6] text-[#1E4F3A]'
            : 'border-[#EBEBE8] bg-[#FEFEFC] text-[#1F2328]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {isError ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#B43E3E]" />
          ) : isSuccess ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2B6E52]" />
          ) : null}
          <span className="leading-snug">{toast.text}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 py-1 text-xs font-semibold text-[#1F2328] hover:bg-[#F3F3F1] transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {toast.undoLabel ?? 'تراجع'}
            </button>
          )}
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-current/70 hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="إغلاق التنبيه"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
