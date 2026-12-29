import {
  MISSING_DATA_REASON_OPTIONS,
  MissingDataReason,
} from '../../types/domain';

const REASON_LABELS = new Map<MissingDataReason, string>(
  MISSING_DATA_REASON_OPTIONS.map((o) => [o.value, o.label])
);

/**
 * Formats the approved automatic note for «ينقصه معطيات»:
 * «غير مشمول بالسعر – يلزم: [الأسباب].»
 */
export function formatMissingDataNote(
  reasons: ReadonlyArray<MissingDataReason>,
  otherText = ''
): string {
  const cleanOther = otherText.trim();
  const labels = reasons
    .map((r) => {
      if (r === 'other') {
        return cleanOther || 'أخرى';
      }
      return REASON_LABELS.get(r) ?? r;
    })
    .filter(Boolean);

  if (labels.length === 0) {
    return 'غير مشمول بالسعر – يلزم: استكمال المعطيات.';
  }
  return `غير مشمول بالسعر – يلزم: ${labels.join('، ')}.`;
}

/**
 * Removes a previously auto-generated note when an item becomes calculated
 * while preserving any additional note text written by the user.
 */
export function stripAutoNote(notes: string, autoNoteText?: string): string {
  const trimmed = (notes ?? '').trim();
  if (!trimmed) return '';
  if (!autoNoteText) return trimmed;
  const target = autoNoteText.trim();
  if (!target) return trimmed;
  if (trimmed === target) return '';
  return trimmed
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== target)
    .join('\n')
    .trim();
}
