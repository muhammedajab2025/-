import type {
  MeasurementType,
  ProjectType,
  ScopeId,
  UnitCode,
} from '../../types/domain';

export type SubsectionGroup = 'داخلية' | 'خارجية';

export interface TreeItemDefinition {
  /** Stable unique ID within its independent scope+projectType file (e.g. nbv_01_01_01). */
  id: string;
  /** Auto-structured display code: قسم.فرع.بند (e.g. 01.01.01). */
  code: string;
  /** Exact approved Arabic item title. */
  title: string;
  sectionId: string;
  subsectionId: string;
  measurementType: MeasurementType;
  unit: UnitCode;
  /** Optional decision key that hides this item ONLY when its effective answer is 'no'. */
  visibilityDecisionId?: string;
  /** When true, visible ONLY for compounds (>1 building or any building identicalCount > 1). */
  compoundOnly?: boolean;
  /** Optional grouping key for future consultant-BOQ merging/splitting without altering item details. */
  groupKey?: string;
  /** Indicates whether an independent calculator module has been implemented for this item. */
  hasCalculator: boolean;
}

export interface TreeSubsectionDefinition {
  id: string;
  order: number;
  title: string;
  /** Optional visual group (e.g., «داخلية» / «خارجية» inside «التشطيبات»). */
  group?: SubsectionGroup;
  /** Optional decision key that hides this entire subsection ONLY when its effective answer is 'no'. */
  visibilityDecisionId?: string;
  /** When true, visible ONLY for compounds (>1 building or any building identicalCount > 1). */
  compoundOnly?: boolean;
  /** Item IDs assigned to this subsection. */
  itemIds: ReadonlyArray<string>;
}

export interface TreeSectionDefinition {
  id: string;
  scopeId: ScopeId;
  order: number;
  title: string;
  description: string;
  plannedPhase: 'B' | 'C' | 'D';
  subsections: ReadonlyArray<TreeSubsectionDefinition>;
}

export interface ProjectTreeDefinition {
  scopeId: ScopeId;
  projectType: ProjectType;
  sections: ReadonlyArray<TreeSectionDefinition>;
  /** Independent item catalog belonging solely to this scope+projectType file. */
  items?: ReadonlyArray<TreeItemDefinition>;
}
