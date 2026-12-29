import type { TenderProject } from '../../types/domain';
import { isSeparateUnitsEligible } from '../buildings';
import { getEffectiveDecisionAnswer } from '../visibilityRules';
import type {
  TreeItemDefinition,
  TreeSectionDefinition,
  TreeSubsectionDefinition,
} from './types';

export type TreeVisibilityProjectSlice = Pick<
  TenderProject,
  'buildings' | 'questionAnswers' | 'scopeDescriptions' | 'separateUnits' | 'unitDecisions'
>;

/**
 * مشروع «مجمع»: أكثر من مبنى واحد، أو وجود مبنى بنسخ متماثلة (identicalCount > 1).
 */
export function isProjectCompound(
  project: Pick<TenderProject, 'buildings'>
): boolean {
  return isSeparateUnitsEligible(project.buildings ?? []);
}

/**
 * قاعدة عامة للإخفاء:
 * - يختفي القسم الفرعي فقط عند compoundOnly ومشروع مفرد، أو عند إجابة القرار = 'no'.
 * - القيم 'unknown' و'unanswered' تبقى ظاهرة دائماً.
 */
export function isSubsectionVisible(
  subsection: TreeSubsectionDefinition,
  project: TreeVisibilityProjectSlice
): boolean {
  if (subsection.compoundOnly && !isProjectCompound(project)) {
    return false;
  }
  if (subsection.visibilityDecisionId) {
    const answer = getEffectiveDecisionAnswer(project, subsection.visibilityDecisionId);
    if (answer === 'no') {
      return false;
    }
  }
  return true;
}

/**
 * قاعدة عامة للإخفاء على مستوى البند:
 * - يختفي البند فقط عند compoundOnly ومشروع مفرد، أو عند إجابة القرار = 'no'.
 * - القيم 'unknown' و'unanswered' تبقى ظاهرة دائماً.
 */
export function isTreeItemVisible(
  item: TreeItemDefinition,
  project: TreeVisibilityProjectSlice
): boolean {
  if (item.compoundOnly && !isProjectCompound(project)) {
    return false;
  }
  if (item.visibilityDecisionId) {
    const answer = getEffectiveDecisionAnswer(project, item.visibilityDecisionId);
    if (answer === 'no') {
      return false;
    }
  }
  return true;
}

export function getVisibleSubsectionsForSection(
  section: TreeSectionDefinition,
  project: TreeVisibilityProjectSlice
): TreeSubsectionDefinition[] {
  return section.subsections.filter((sub) => isSubsectionVisible(sub, project));
}

export function getVisibleTreeItemsForSubsection(
  allItems: ReadonlyArray<TreeItemDefinition>,
  sectionId: string,
  subsectionId: string,
  project: TreeVisibilityProjectSlice
): TreeItemDefinition[] {
  return allItems.filter(
    (item) =>
      item.sectionId === sectionId &&
      item.subsectionId === subsectionId &&
      isTreeItemVisible(item, project)
  );
}

export function getVisibleTreeItemsForSection(
  section: TreeSectionDefinition,
  allItems: ReadonlyArray<TreeItemDefinition>,
  project: TreeVisibilityProjectSlice
): TreeItemDefinition[] {
  const visibleSubIds = new Set(
    getVisibleSubsectionsForSection(section, project).map((s) => s.id)
  );
  return allItems.filter(
    (item) =>
      item.sectionId === section.id &&
      visibleSubIds.has(item.subsectionId) &&
      isTreeItemVisible(item, project)
  );
}
