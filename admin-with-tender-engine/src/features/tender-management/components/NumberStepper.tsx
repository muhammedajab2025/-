import { Minus, Plus } from 'lucide-react';

interface NumberStepperProps {
  value: number;
  min?: number;
  max?: number;
  onChange: (nextValue: number) => void;
  ariaLabel?: string;
  id?: string;
}

export function NumberStepper({
  value,
  min = 0,
  max = 999,
  onChange,
  ariaLabel,
  id,
}: NumberStepperProps) {
  const clamp = (n: number) => {
    if (!Number.isFinite(n)) return min;
    return Math.min(max, Math.max(min, Math.floor(n)));
  };

  return (
    <div className="inline-flex items-center rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] overflow-hidden">
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={value <= min}
        aria-label={ariaLabel ? `إنقاص ${ariaLabel}` : 'إنقاص'}
        className="flex h-10 w-10 items-center justify-center text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        id={id}
        type="number"
        dir="ltr"
        min={min}
        max={max}
        value={value}
        aria-label={ariaLabel}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === '') return;
          const num = parseInt(raw, 10);
          if (Number.isFinite(num)) onChange(clamp(num));
        }}
        className="h-10 w-14 border-x border-[#EBEBE8] bg-[#FEFEFC] text-center text-sm font-semibold tabular-nums text-[#1F2328] focus:outline-none focus:bg-[#EAF2F2]/30"
      />
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={value >= max}
        aria-label={ariaLabel ? `زيادة ${ariaLabel}` : 'زيادة'}
        className="flex h-10 w-10 items-center justify-center text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-35 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
