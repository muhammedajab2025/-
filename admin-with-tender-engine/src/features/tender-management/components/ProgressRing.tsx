import { ProgressBreakdown } from '../types/domain';
import { ITEM_STATUS_META } from '../domain/catalog';

interface ProgressRingProps {
  progress: ProgressBreakdown;
  size?: number;
  strokeWidth?: number;
  showLegend?: boolean;
  label?: string;
}

export function ProgressRing({
  progress,
  size = 56,
  strokeWidth = 6,
  showLegend = false,
  label = 'نسبة الإنجاز',
}: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const total = progress.activeTotal;
  const segments =
    total > 0
      ? [
          { key: 'measured', count: progress.measured, color: ITEM_STATUS_META.measured.color },
          { key: 'assumed', count: progress.assumed, color: ITEM_STATUS_META.assumed.color },
          { key: 'unpriced', count: progress.unpriced, color: ITEM_STATUS_META.unpriced.color },
        ]
      : [];

  let cumulativeOffset = 0;

  return (
    <div className={showLegend ? 'flex flex-wrap items-center gap-5' : 'inline-flex items-center shrink-0'}>
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width: size, height: size }}
        role="img"
        aria-label={`${label}: ${progress.percentComplete}% — محصور ${progress.measured}، بافتراض ${progress.assumed}، غير مسعّر ${progress.unpriced}، لم يبدأ ${progress.notStarted}`}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="#EBEBE8"
            strokeWidth={strokeWidth}
          />
          {segments.map((seg) => {
            if (seg.count <= 0) return null;
            const dashLength = (seg.count / total) * circumference;
            const dashOffset = -cumulativeOffset;
            cumulativeOffset += dashLength;
            return (
              <circle
                key={seg.key}
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke={seg.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dashLength} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
              />
            );
          })}
        </svg>
        <span
          className={`absolute font-semibold tabular-nums text-[#1F2328] ${
            size >= 72 ? 'text-base' : size >= 44 ? 'text-xs' : 'text-[10px]'
          }`}
        >
          {progress.percentComplete}%
        </span>
      </div>

      {showLegend && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-[#5C636B]">
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: ITEM_STATUS_META.measured.color }}
              aria-hidden="true"
            />
            <span>محصور:</span>
            <strong className="text-[#1F2328] font-semibold tabular-nums">{progress.measured}</strong>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: ITEM_STATUS_META.assumed.color }}
              aria-hidden="true"
            />
            <span>بافتراض:</span>
            <strong className="text-[#1F2328] font-semibold tabular-nums">{progress.assumed}</strong>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: ITEM_STATUS_META.unpriced.color }}
              aria-hidden="true"
            />
            <span>غير مسعّر:</span>
            <strong className="text-[#1F2328] font-semibold tabular-nums">{progress.unpriced}</strong>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-sm shrink-0"
              style={{ backgroundColor: '#EBEBE8' }}
              aria-hidden="true"
            />
            <span>لم يبدأ:</span>
            <strong className="text-[#1F2328] font-semibold tabular-nums">{progress.notStarted}</strong>
          </div>
          {progress.notApplicable > 0 && (
            <div className="col-span-2 text-[11px] text-[#788088] pt-0.5">
              مستبعد من الحساب (لا ينطبق): <span className="tabular-nums">{progress.notApplicable}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
