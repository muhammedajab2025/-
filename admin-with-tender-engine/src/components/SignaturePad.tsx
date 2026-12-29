import { useRef, useState, type PointerEvent } from 'react';
import { Eraser, PenTool } from 'lucide-react';
import { FIELD_LIMITS, type SignatureStyle } from '../types/erp';

interface SignaturePreviewProps {
  style: SignatureStyle;
  data: string;
  signerName: string;
  colorClass?: string;
  className?: string;
}

export function SignaturePreview({
  style,
  data,
  signerName,
  colorClass = 'text-pine',
  className = '',
}: SignaturePreviewProps) {
  if (style === 'typed') {
    return (
      <div className={`flex items-center justify-center min-h-[56px] px-2 ${className}`}>
        <span
          className={`font-display text-xl italic font-bold tracking-wide select-none ${colorClass}`}
          style={{ transform: 'rotate(-2deg)' }}
        >
          {data || signerName}
        </span>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 260 88"
      fill="none"
      aria-label={`توقيع ${signerName}`}
      className={`w-full max-w-[210px] h-14 ${colorClass} ${className}`}
    >
      <path
        d={data || 'M24,62 C44,24 62,74 88,36 C106,18 118,58 148,44 C172,34 196,52 224,40'}
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface SignaturePadProps {
  value: string;
  onChange: (svgPath: string) => void;
  disabled?: boolean;
}

export function SignaturePad({ value, onChange, disabled = false }: SignaturePadProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [draftPath, setDraftPath] = useState<string>(value);

  const getPoint = (e: PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / Math.max(rect.width, 1)) * 260);
    const y = Math.round(((e.clientY - rect.top) / Math.max(rect.height, 1)) * 88);
    return {
      x: Math.min(256, Math.max(4, x)),
      y: Math.min(84, Math.max(4, y)),
    };
  };

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    const next = draftPath ? `${draftPath} M${pt.x},${pt.y}` : `M${pt.x},${pt.y}`;
    if (next.length < FIELD_LIMITS.SIGNATURE_MAX - 24) {
      setDrawing(true);
      setDraftPath(next);
    }
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!drawing || disabled) return;
    const pt = getPoint(e);
    setDraftPath((prev) => {
      const next = `${prev} L${pt.x},${pt.y}`;
      if (next.length >= FIELD_LIMITS.SIGNATURE_MAX - 16) {
        return prev;
      }
      return next;
    });
  };

  const handlePointerUp = () => {
    if (!drawing) return;
    setDrawing(false);
    onChange(draftPath);
  };

  const handleClear = () => {
    if (disabled) return;
    setDraftPath('');
    onChange('');
  };

  const currentDisplay = drawing ? draftPath : value || draftPath;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs text-ink-mid">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink-dark">
          <PenTool className="w-3.5 h-3.5 text-pine" />
          <span>ارسم التوقيع المعتمد داخل الإطار</span>
        </span>
        <button
          type="button"
          onClick={handleClear}
          disabled={disabled}
          className="inline-flex items-center gap-1 text-xs font-semibold text-terracotta hover:underline disabled:opacity-40"
        >
          <Eraser className="w-3.5 h-3.5" />
          <span>مسح التوقيع</span>
        </button>
      </div>

      <div className="rounded-xl border border-dashed border-sand-border bg-ivory-card overflow-hidden touch-none">
        <svg
          ref={svgRef}
          viewBox="0 0 260 88"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className={`w-full h-24 select-none text-pine ${disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-crosshair'}`}
        >
          <line x1="16" y1="68" x2="244" y2="68" stroke="#EAE3D5" strokeWidth="1" strokeDasharray="4 4" />
          {currentDisplay && (
            <path
              d={currentDisplay}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
        </svg>
      </div>
    </div>
  );
}
