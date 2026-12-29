import { Printer, QrCode, X } from 'lucide-react';

interface QrTagModalProps {
  isOpen: boolean;
  code: string;
  title: string;
  subtitle: string;
  location: string;
  onClose: () => void;
}

function buildDeterministicMatrix(seedText: string, size = 15): boolean[][] {
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = [];
  for (let r = 0; r < size; r += 1) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c += 1) {
      const inTopLeftFinder = r < 5 && c < 5;
      const inTopRightFinder = r < 5 && c >= size - 5;
      const inBottomLeftFinder = r >= size - 5 && c < 5;
      if (inTopLeftFinder || inTopRightFinder || inBottomLeftFinder) {
        const lr = r >= size - 5 ? r - (size - 5) : r;
        const lc = c >= size - 5 ? c - (size - 5) : c;
        const onOuter = lr === 0 || lr === 4 || lc === 0 || lc === 4;
        const onCore = lr === 2 && lc === 2;
        row.push(onOuter || onCore);
      } else {
        hash ^= (r * 31 + c * 17 + 7) & 0xff;
        hash = Math.imul(hash, 16777619);
        row.push(((hash >>> (r % 8)) & 1) === 1);
      }
    }
    grid.push(row);
  }
  return grid;
}

export function QrTagModal({
  isOpen,
  code,
  title,
  subtitle,
  location,
  onClose,
}: QrTagModalProps) {
  if (!isOpen) return null;

  const matrix = buildDeterministicMatrix(`${code}|${title}`);
  const gridCount = matrix.length;
  const cell = 10;
  const svgSize = gridCount * cell;

  return (
    <div
      className="fixed inset-0 z-50 bg-ink-dark/55 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="بطاقة QR تتبع الأصل"
    >
      <div className="bg-ivory-card border border-sand-border rounded-2xl max-w-md w-full p-6 flex flex-col gap-4">
        <div className="print:hidden flex items-center justify-between border-b border-sand-soft pb-3">
          <div className="flex items-center gap-2 text-pine">
            <QrCode className="w-5 h-5" />
            <h4 className="font-headline text-base font-bold text-ink-dark">بطاقة وتتبع الأصل (QR Tag)</h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-lg bg-travertine border border-sand-border flex items-center justify-center text-ink-dark"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl bg-white border-2 border-pine p-5 flex flex-col items-center gap-3 text-center">
          <div className="text-[11px] font-mono text-pine font-bold tracking-wider uppercase">
            CORVEX ASSET TRACKING TAG
          </div>

          <svg
            width={168}
            height={168}
            viewBox={`0 0 ${svgSize} ${svgSize}`}
            role="img"
            aria-label={`QR code for ${code}`}
            className="border border-sand-soft p-2 bg-white rounded-xl"
          >
            {matrix.map((row, r) =>
              row.map((filled, c) =>
                filled ? (
                  <rect
                    key={`${r}-${c}`}
                    x={c * cell}
                    y={r * cell}
                    width={cell}
                    height={cell}
                    fill="#1D2320"
                  />
                ) : null
              )
            )}
          </svg>

          <div className="font-mono text-sm font-extrabold text-pine bg-pine-tint px-3 py-1 rounded-lg">
            {code}
          </div>
          <div className="font-headline text-base font-bold text-ink-dark">{title}</div>
          <p className="text-xs text-ink-mid">{subtitle}</p>
          <p className="text-[11px] text-ink-soft border-t border-sand-soft pt-2 w-full">
            الموقع / المخزن: {location}
          </p>
        </div>

        <div className="print:hidden flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
          >
            إغلاق
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>طباعة ملصق QR</span>
          </button>
        </div>
      </div>
    </div>
  );
}
