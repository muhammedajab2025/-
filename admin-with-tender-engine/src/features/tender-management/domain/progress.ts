import {
  BoqItem,
  CURRENCY_LABEL,
  ProgressBreakdown,
  ProjectTotals,
  ScopeConfig,
  ScopeId,
  ScopeTotals,
  TenderProject,
  UNPRICED_NOTE,
} from '../types/domain';
import { SCOPE_LIST, getUnitLabel } from './catalog';
import { getSectionsForProject } from './trees';
import { formatMissingDataNote } from './items/missingDataNotes';
import type { ProjectType } from '../types/domain';

export function computeSectionProgress(
  items: ReadonlyArray<BoqItem>,
  sectionApplicable = true
): ProgressBreakdown {
  if (!sectionApplicable) {
    return {
      measured: 0,
      assumed: 0,
      unpriced: 0,
      notStarted: 0,
      notApplicable: items.length,
      activeTotal: 0,
      completedCount: 0,
      percentComplete: 0,
    };
  }

  let measured = 0;
  let assumed = 0;
  let unpriced = 0;
  let notStarted = 0;
  let notApplicable = 0;

  for (const item of items) {
    switch (item.status) {
      case 'measured':
        measured += 1;
        break;
      case 'assumed':
        assumed += 1;
        break;
      case 'unpriced':
        unpriced += 1;
        break;
      case 'not_applicable':
        notApplicable += 1;
        break;
      case 'not_started':
      default:
        notStarted += 1;
        break;
    }
  }

  const activeTotal = measured + assumed + unpriced + notStarted;
  // Rule: "غير مسعّر" is NOT counted as completed progress; "لا ينطبق" is outside the denominator.
  const completedCount = measured + assumed;
  const percentComplete =
    activeTotal > 0 ? Math.round((completedCount / activeTotal) * 100) : 0;

  return {
    measured,
    assumed,
    unpriced,
    notStarted,
    notApplicable,
    activeTotal,
    completedCount,
    percentComplete,
  };
}

export function computeScopeProgress(
  scopeConfig: ScopeConfig,
  items: ReadonlyArray<BoqItem>,
  projectType: ProjectType = 'villas'
): ProgressBreakdown {
  if (!scopeConfig.active) {
    return {
      measured: 0,
      assumed: 0,
      unpriced: 0,
      notStarted: 0,
      notApplicable: 0,
      activeTotal: 0,
      completedCount: 0,
      percentComplete: 0,
    };
  }

  const sections = getSectionsForProject(scopeConfig.scopeId, projectType);
  const bySection = new Map<string, BoqItem[]>();
  for (const section of sections) {
    bySection.set(section.id, []);
  }
  for (const item of items) {
    if (item.scopeId !== scopeConfig.scopeId) continue;
    const list = bySection.get(item.sectionId);
    if (list) {
      list.push(item);
    } else {
      bySection.set(item.sectionId, [item]);
    }
  }

  let measured = 0;
  let assumed = 0;
  let unpriced = 0;
  let notStarted = 0;
  let notApplicable = 0;

  for (const [secId, secItems] of bySection.entries()) {
    const secCfg = scopeConfig.sectionConfigs[secId];
    const applicable = secCfg ? secCfg.applicable : true;
    const subMap = secCfg?.subsectionApplicable;
    const effectiveItems =
      applicable && subMap
        ? secItems.map((it) =>
            it.subsectionId && subMap[it.subsectionId] === false
              ? { ...it, status: 'not_applicable' as const }
              : it
          )
        : secItems;
    const part = computeSectionProgress(effectiveItems, applicable);
    measured += part.measured;
    assumed += part.assumed;
    unpriced += part.unpriced;
    notStarted += part.notStarted;
    notApplicable += part.notApplicable;
  }

  const activeTotal = measured + assumed + unpriced + notStarted;
  const completedCount = measured + assumed;
  const percentComplete =
    activeTotal > 0 ? Math.round((completedCount / activeTotal) * 100) : 0;

  return {
    measured,
    assumed,
    unpriced,
    notStarted,
    notApplicable,
    activeTotal,
    completedCount,
    percentComplete,
  };
}

export function computeProjectProgress(
  scopes: Record<ScopeId, ScopeConfig>,
  items: ReadonlyArray<BoqItem>,
  projectType: ProjectType = 'villas'
): ProgressBreakdown {
  let measured = 0;
  let assumed = 0;
  let unpriced = 0;
  let notStarted = 0;
  let notApplicable = 0;

  for (const scopeMeta of SCOPE_LIST) {
    const cfg = scopes[scopeMeta.id];
    if (!cfg || !cfg.active) continue;
    const part = computeScopeProgress(cfg, items, projectType);
    measured += part.measured;
    assumed += part.assumed;
    unpriced += part.unpriced;
    notStarted += part.notStarted;
    notApplicable += part.notApplicable;
  }

  const activeTotal = measured + assumed + unpriced + notStarted;
  const completedCount = measured + assumed;
  const percentComplete =
    activeTotal > 0 ? Math.round((completedCount / activeTotal) * 100) : 0;

  return {
    measured,
    assumed,
    unpriced,
    notStarted,
    notApplicable,
    activeTotal,
    completedCount,
    percentComplete,
  };
}

export function computeItemLineTotal(item: BoqItem): number | null {
  if (item.status === 'unpriced' || item.status === 'not_applicable') {
    return null;
  }
  if (item.quantity === null || item.unitRate === null) {
    return null;
  }
  if (!Number.isFinite(item.quantity) || !Number.isFinite(item.unitRate)) {
    return null;
  }
  return roundMoney(item.quantity * item.unitRate);
}

export function computeScopeTotals(
  scopeConfig: ScopeConfig,
  items: ReadonlyArray<BoqItem>
): ScopeTotals {
  let subtotal = 0;
  let pricedItemsCount = 0;
  let unpricedItemsCount = 0;
  let notApplicableCount = 0;

  if (!scopeConfig.active) {
    return {
      scopeId: scopeConfig.scopeId,
      subtotal: 0,
      pricedItemsCount: 0,
      unpricedItemsCount: 0,
      notApplicableCount: 0,
    };
  }

  for (const item of items) {
    if (item.scopeId !== scopeConfig.scopeId) continue;

    const secCfg = scopeConfig.sectionConfigs[item.sectionId];
    const sectionApplicable = secCfg?.applicable ?? true;
    const subApplicable =
      item.subsectionId && secCfg?.subsectionApplicable
        ? secCfg.subsectionApplicable[item.subsectionId] !== false
        : true;
    if (!sectionApplicable || !subApplicable || item.status === 'not_applicable') {
      notApplicableCount += 1;
      continue;
    }

    if (item.status === 'unpriced') {
      unpricedItemsCount += 1;
      continue;
    }

    const lineTotal = computeItemLineTotal(item);
    if (lineTotal !== null) {
      subtotal += lineTotal;
      pricedItemsCount += 1;
    }
  }

  return {
    scopeId: scopeConfig.scopeId,
    subtotal: roundMoney(subtotal),
    pricedItemsCount,
    unpricedItemsCount,
    notApplicableCount,
  };
}

export function computeProjectTotals(
  project: Pick<TenderProject, 'items' | 'scopes' | 'vatEnabled' | 'vatRate'>
): ProjectTotals {
  const byScope: ScopeTotals[] = [];
  let subtotal = 0;
  let pricedItemsCount = 0;
  let unpricedItemsCount = 0;
  let notApplicableCount = 0;

  for (const scopeMeta of SCOPE_LIST) {
    const scopeCfg = project.scopes[scopeMeta.id];
    if (!scopeCfg || !scopeCfg.active) continue;
    const st = computeScopeTotals(scopeCfg, project.items);
    byScope.push(st);
    subtotal += st.subtotal;
    pricedItemsCount += st.pricedItemsCount;
    unpricedItemsCount += st.unpricedItemsCount;
    notApplicableCount += st.notApplicableCount;
  }

  subtotal = roundMoney(subtotal);
  const effectiveVatRate = project.vatEnabled ? clampPercent(project.vatRate) : 0;
  const vatAmount = project.vatEnabled
    ? roundMoney(subtotal * (effectiveVatRate / 100))
    : 0;
  const grandTotal = roundMoney(subtotal + vatAmount);

  return {
    byScope,
    subtotal,
    vatAmount,
    grandTotal,
    pricedItemsCount,
    unpricedItemsCount,
    notApplicableCount,
  };
}

export function resolveItemNotes(
  item: Pick<
    BoqItem,
    | 'status'
    | 'notes'
    | 'assumptionNote'
    | 'missingDataReasons'
    | 'missingDataOtherText'
    | 'autoNoteText'
    | 'noteEditedByUser'
  >
): string {
  const trimmed = (item.notes ?? '').trim();
  // Never overwrite a note that the user explicitly edited
  if (item.noteEditedByUser) {
    return trimmed;
  }
  if (item.status === 'assumed') {
    const cleanAssumption = (item.assumptionNote ?? '').trim();
    const autoNote =
      item.autoNoteText && item.autoNoteText.trim()
        ? item.autoNoteText.trim()
        : cleanAssumption
        ? `محصور بافتراض: ${cleanAssumption}`
        : '';
    if (!autoNote) return trimmed;
    if (trimmed.includes(autoNote)) return trimmed;
    return trimmed ? `${autoNote}\n${trimmed}` : autoNote;
  }
  if (item.status !== 'unpriced') {
    return trimmed;
  }
  const autoNote =
    item.autoNoteText && item.autoNoteText.trim()
      ? item.autoNoteText.trim()
      : item.missingDataReasons && item.missingDataReasons.length > 0
      ? formatMissingDataNote(item.missingDataReasons, item.missingDataOtherText ?? '')
      : UNPRICED_NOTE;
  if (trimmed.includes(autoNote)) {
    return trimmed;
  }
  return trimmed ? `${autoNote}\n${trimmed}` : autoNote;
}

/**
 * Splits a formula string like "7200 × 0.3 = 2160 م³" into its LTR math
 * expression and trailing Arabic unit so RTL layout never flips the unit.
 */
export function splitFormulaParts(formulaText: string): { expr: string; unit: string } {
  const trimmed = (formulaText ?? '').trim();
  if (!trimmed) return { expr: '', unit: '' };
  const match = trimmed.match(/^(.*?)\s+(م³|م²|م\.ط|م|كجم|طن|عدد|نقطة|مجموعة|مقطوعية|يوم|شهر)$/);
  if (match) {
    return { expr: match[1].trim(), unit: match[2] };
  }
  return { expr: trimmed, unit: '' };
}

export function computeBuildingProgress(
  items: ReadonlyArray<BoqItem>,
  buildingId: string
): ProgressBreakdown {
  const scoped = items.filter((i) => (i.buildingId || 'general_site') === buildingId);
  return computeSectionProgress(scoped, true);
}

export function formatNumber(value: number, fractionDigits = 2): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
}

export function formatCurrency(value: number): string {
  return `${formatNumber(value, 2)} ${CURRENCY_LABEL}`;
}

export function formatItemQuantityDisplay(
  item: Pick<BoqItem, 'status' | 'quantity' | 'unit'>
): string {
  if (item.status === 'unpriced') {
    return 'غير مسعّر';
  }
  if (item.status === 'not_applicable') {
    return 'لا ينطبق';
  }
  if (item.quantity === null || !Number.isFinite(item.quantity)) {
    return '—';
  }
  return `${formatNumber(item.quantity, 2)} ${getUnitLabel(item.unit)}`;
}

export function formatItemTotalDisplay(item: BoqItem): string {
  if (item.status === 'unpriced') {
    return 'غير مسعّر';
  }
  if (item.status === 'not_applicable') {
    return 'لا ينطبق';
  }
  const lineTotal = computeItemLineTotal(item);
  if (lineTotal === null) {
    return '—';
  }
  return formatCurrency(lineTotal);
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, value));
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
