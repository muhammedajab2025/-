import { BoqItem, ScopeId, TenderProject } from '../../types/domain';
import { getEffectiveDecisionAnswer } from '../visibilityRules';
import { ItemDefinition, SharedInputKey } from './types';
import { CALC_NBV_01_01_01 } from './calculators/nbv_01_01_01';

/**
 * Central item registry.
 * Registers ONLY the approved reference calculator (01.01.01).
 */
export const ITEM_REGISTRY: ReadonlyArray<ItemDefinition> = [
  CALC_NBV_01_01_01,
];

export function isItemVisibleForProject(
  def: ItemDefinition,
  project: TenderProject,
  scopeId?: ScopeId
): boolean {
  if (scopeId && !def.scopes.includes(scopeId)) {
    return false;
  }
  if (!def.projectTypes.includes(project.projectType)) {
    return false;
  }
  if (def.visibilityDecisionId) {
    const ans = getEffectiveDecisionAnswer(project, def.visibilityDecisionId);
    // General rule: hidden ONLY on 'no'; 'unknown' and 'unanswered' remain visible
    if (ans === 'no') return false;
  }
  if (def.isVisible) {
    return def.isVisible(project, (id) => getEffectiveDecisionAnswer(project, id));
  }
  return true;
}

export function getItemById(
  id?: string,
  registry: ReadonlyArray<ItemDefinition> = ITEM_REGISTRY
): ItemDefinition | undefined {
  if (!id) return undefined;
  return registry.find((c) => c.id === id);
}

export function getItemsForSubsection(
  sectionId: string,
  subsectionId: string,
  project?: TenderProject,
  scopeId?: ScopeId,
  registry: ReadonlyArray<ItemDefinition> = ITEM_REGISTRY
): ItemDefinition[] {
  return registry.filter((c) => {
    if (!c.sectionIds.includes(sectionId) || c.subsectionId !== subsectionId) {
      return false;
    }
    if (project) {
      return isItemVisibleForProject(c, project, scopeId);
    }
    return true;
  });
}

export function getNextItemInSubsection(
  currentItemId: string,
  sectionId: string,
  subsectionId: string,
  project: TenderProject,
  scopeId: ScopeId,
  registry: ReadonlyArray<ItemDefinition> = ITEM_REGISTRY
): ItemDefinition | null {
  const list = getItemsForSubsection(sectionId, subsectionId, project, scopeId, registry);
  const idx = list.findIndex((i) => i.id === currentItemId);
  if (idx === -1 || idx + 1 >= list.length) return null;
  return list[idx + 1];
}

/**
 * Recalculates items affected by an updated shared project input, skipping
 * manual overrides and items currently marked unpriced/not_applicable.
 */
export function recalculateAffectedItems(
  items: ReadonlyArray<BoqItem>,
  sharedKey: SharedInputKey,
  newValue: string,
  registry: ReadonlyArray<ItemDefinition> = ITEM_REGISTRY
): BoqItem[] {
  const now = new Date().toISOString();
  return items.map((item) => {
    const calc = getItemById(item.calculatorId, registry);
    if (!calc) return item;
    if (!calc.sharedInputs.some((s) => s.key === sharedKey)) return item;
    if (item.manualOverride || item.status === 'unpriced' || item.status === 'not_applicable') {
      return item;
    }
    const res = calc.compute(
      { [sharedKey]: newValue },
      item.calculatorInputs ?? {}
    );
    if (!res.valid || res.quantity === null) {
      return item;
    }
    return {
      ...item,
      quantity: res.quantity,
      formulaText: res.formulaText,
      updatedAt: now,
    };
  });
}
