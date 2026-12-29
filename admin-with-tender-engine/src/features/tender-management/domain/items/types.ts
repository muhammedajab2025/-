import {
  AnswerState,
  BoqItem,
  ItemStatus,
  MeasurementType,
  ProjectType,
  ScopeId,
  TenderProject,
  UnitCode,
} from '../../types/domain';

export type SharedInputKey = 'landAreaSqm';

export interface CalculatorSharedInputDef {
  key: SharedInputKey;
  label: string;
  unitLabel: string;
}

export interface CalculatorItemInputDef {
  key: string;
  label: string;
  unitLabel: string;
}

export interface CalculatorComputeResult {
  valid: boolean;
  quantity: number | null;
  formulaText: string;
  explanation: string;
}

export interface ItemAutoNotesContext {
  status: ItemStatus;
  assumptionNote?: string;
  missingDataNote?: string;
  computeResult?: CalculatorComputeResult;
}

/**
 * Standard self-contained contract for every BOQ item definition.
 * Each item lives in its own file under src/domain/items/ and registers
 * itself in src/domain/items/registry.ts without modifying screens or other items.
 */
export interface ItemDefinition {
  id: string;
  code: string;
  title: string;
  measurementType: MeasurementType;
  unit: UnitCode;
  sectionIds: ReadonlyArray<string>;
  subsectionId: string;
  /** Scopes where this item applies */
  scopes: ReadonlyArray<ScopeId>;
  /** Building types where this item applies */
  projectTypes: ReadonlyArray<ProjectType>;
  /** Optional decision ID that controls visibility (hidden ONLY on 'no') */
  visibilityDecisionId?: string;
  /** Optional custom predicate for visibility beyond a single decision */
  isVisible?: (project: TenderProject, decisionAnswer: (id: string) => AnswerState) => boolean;
  /** Document IDs whose 'unavailable' state prompts the user before calculating */
  dependsOnDocumentIds: ReadonlyArray<string>;
  /** Decision IDs whose 'unknown' state prompts the user before calculating */
  dependsOnDecisionIds: ReadonlyArray<string>;
  /** Shared inputs read once from project & highlighted distinctly */
  sharedInputs: ReadonlyArray<CalculatorSharedInputDef>;
  /** Item-specific inputs entered in the calculator modal */
  itemInputs: ReadonlyArray<CalculatorItemInputDef>;
  /** Pure calculation function */
  compute: (
    sharedValues: Record<string, string>,
    itemValues: Record<string, string>
  ) => CalculatorComputeResult;
  /** Automatic note builder for unpriced / assumed statuses */
  autoNotes?: (ctx: ItemAutoNotesContext) => string;
}

/** Backward-compatible alias for existing imports */
export type ItemCalculatorDefinition = ItemDefinition;

export function readSharedInputFromProject(
  project: TenderProject,
  key: SharedInputKey
): string {
  switch (key) {
    case 'landAreaSqm':
      return project.scopeDescriptions?.new_build?.landAreaSqm ?? '';
  }
}

export function applySharedInputToProject(
  project: TenderProject,
  key: SharedInputKey,
  value: string
): TenderProject {
  switch (key) {
    case 'landAreaSqm':
      return {
        ...project,
        scopeDescriptions: {
          ...project.scopeDescriptions,
          new_build: {
            ...project.scopeDescriptions.new_build,
            landAreaSqm: value,
          },
        },
        updatedAt: new Date().toISOString(),
      };
  }
}

export function findItemsAffectedBySharedInput(
  items: ReadonlyArray<BoqItem>,
  key: SharedInputKey,
  registry: ReadonlyArray<ItemDefinition>
): BoqItem[] {
  const calcIds = new Set(
    registry
      .filter((c) => c.sharedInputs.some((si) => si.key === key))
      .map((c) => c.id)
  );
  return items.filter(
    (item) => Boolean(item.calculatorId && calcIds.has(item.calculatorId))
  );
}
