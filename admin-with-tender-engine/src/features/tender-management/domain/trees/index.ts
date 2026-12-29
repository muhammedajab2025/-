import type { ProjectType, ScopeId } from '../../types/domain';
import type {
  ProjectTreeDefinition,
  TreeSectionDefinition,
  TreeSubsectionDefinition,
} from './types';

import { NEW_BUILD_VILLAS_TREE } from './new_build__villas';
import { NEW_BUILD_RESIDENTIAL_TREE } from './new_build__residential';
import { NEW_BUILD_COMMERCIAL_TREE } from './new_build__commercial';
import { NEW_BUILD_INDUSTRIAL_TREE } from './new_build__industrial';

import { EXTENSION_VILLAS_TREE } from './extension__villas';
import { EXTENSION_RESIDENTIAL_TREE } from './extension__residential';
import { EXTENSION_COMMERCIAL_TREE } from './extension__commercial';
import { EXTENSION_INDUSTRIAL_TREE } from './extension__industrial';

import { COMPLETION_VILLAS_TREE } from './completion__villas';
import { COMPLETION_RESIDENTIAL_TREE } from './completion__residential';
import { COMPLETION_COMMERCIAL_TREE } from './completion__commercial';
import { COMPLETION_INDUSTRIAL_TREE } from './completion__industrial';

import { MAINTENANCE_VILLAS_TREE } from './maintenance__villas';
import { MAINTENANCE_RESIDENTIAL_TREE } from './maintenance__residential';
import { MAINTENANCE_COMMERCIAL_TREE } from './maintenance__commercial';
import { MAINTENANCE_INDUSTRIAL_TREE } from './maintenance__industrial';

import { FITOUT_VILLAS_TREE } from './fitout__villas';
import { FITOUT_RESIDENTIAL_TREE } from './fitout__residential';
import { FITOUT_COMMERCIAL_TREE } from './fitout__commercial';
import { FITOUT_INDUSTRIAL_TREE } from './fitout__industrial';

export type {
  ProjectTreeDefinition,
  SubsectionGroup,
  TreeItemDefinition,
  TreeSectionDefinition,
  TreeSubsectionDefinition,
} from './types';
export {
  getVisibleSubsectionsForSection,
  getVisibleTreeItemsForSection,
  getVisibleTreeItemsForSubsection,
  isProjectCompound,
  isSubsectionVisible,
  isTreeItemVisible,
} from './visibility';

/**
 * خريطة اختيار الملف المستقل لكل «نطاق + نوع مشروع».
 * لا يوجد توريث أو ترشيح أو مكتبة مشتركة بين الملفات.
 */
export const PROJECT_TREE_REGISTRY: Record<
  ScopeId,
  Record<ProjectType, ProjectTreeDefinition>
> = {
  new_build: {
    villas: NEW_BUILD_VILLAS_TREE,
    residential: NEW_BUILD_RESIDENTIAL_TREE,
    commercial: NEW_BUILD_COMMERCIAL_TREE,
    industrial: NEW_BUILD_INDUSTRIAL_TREE,
  },
  extension: {
    villas: EXTENSION_VILLAS_TREE,
    residential: EXTENSION_RESIDENTIAL_TREE,
    commercial: EXTENSION_COMMERCIAL_TREE,
    industrial: EXTENSION_INDUSTRIAL_TREE,
  },
  completion: {
    villas: COMPLETION_VILLAS_TREE,
    residential: COMPLETION_RESIDENTIAL_TREE,
    commercial: COMPLETION_COMMERCIAL_TREE,
    industrial: COMPLETION_INDUSTRIAL_TREE,
  },
  maintenance: {
    villas: MAINTENANCE_VILLAS_TREE,
    residential: MAINTENANCE_RESIDENTIAL_TREE,
    commercial: MAINTENANCE_COMMERCIAL_TREE,
    industrial: MAINTENANCE_INDUSTRIAL_TREE,
  },
  fitout: {
    villas: FITOUT_VILLAS_TREE,
    residential: FITOUT_RESIDENTIAL_TREE,
    commercial: FITOUT_COMMERCIAL_TREE,
    industrial: FITOUT_INDUSTRIAL_TREE,
  },
};

export const ALL_PROJECT_TREES: ReadonlyArray<ProjectTreeDefinition> = [
  NEW_BUILD_VILLAS_TREE,
  NEW_BUILD_RESIDENTIAL_TREE,
  NEW_BUILD_COMMERCIAL_TREE,
  NEW_BUILD_INDUSTRIAL_TREE,
  EXTENSION_VILLAS_TREE,
  EXTENSION_RESIDENTIAL_TREE,
  EXTENSION_COMMERCIAL_TREE,
  EXTENSION_INDUSTRIAL_TREE,
  COMPLETION_VILLAS_TREE,
  COMPLETION_RESIDENTIAL_TREE,
  COMPLETION_COMMERCIAL_TREE,
  COMPLETION_INDUSTRIAL_TREE,
  MAINTENANCE_VILLAS_TREE,
  MAINTENANCE_RESIDENTIAL_TREE,
  MAINTENANCE_COMMERCIAL_TREE,
  MAINTENANCE_INDUSTRIAL_TREE,
  FITOUT_VILLAS_TREE,
  FITOUT_RESIDENTIAL_TREE,
  FITOUT_COMMERCIAL_TREE,
  FITOUT_INDUSTRIAL_TREE,
];

/**
 * أسماء الأقسام السابقة للعرض فقط عند قراءة بنود محفوظة قديمة
 * (مثل بند محفوظ سابقاً تحت masonry_insulation قبل فصله إلى «العزل» و«المباني» في فلل ومجمعات).
 */
const LEGACY_SECTION_TITLE_FALLBACK: Readonly<Record<string, string>> = {
  masonry_insulation: 'المباني والعزل',
};

export function getProjectTree(
  scopeId: ScopeId,
  projectType: ProjectType
): ProjectTreeDefinition {
  return PROJECT_TREE_REGISTRY[scopeId][projectType];
}

export function getSectionsForProject(
  scopeId: ScopeId,
  projectType: ProjectType
): ReadonlyArray<TreeSectionDefinition> {
  return getProjectTree(scopeId, projectType).sections;
}

export function getSectionDefinitionForProject(
  scopeId: ScopeId,
  projectType: ProjectType,
  sectionId: string
): TreeSectionDefinition | undefined {
  return getSectionsForProject(scopeId, projectType).find((s) => s.id === sectionId);
}

export function getSectionDisplayTitle(
  scopeId: ScopeId,
  projectType: ProjectType,
  sectionId: string
): string {
  const found = getSectionDefinitionForProject(scopeId, projectType, sectionId);
  if (found) return found.title;
  return LEGACY_SECTION_TITLE_FALLBACK[sectionId] ?? sectionId;
}

export function getSubsectionDefinitionForProject(
  scopeId: ScopeId,
  projectType: ProjectType,
  sectionId: string,
  subsectionId: string
): TreeSubsectionDefinition | undefined {
  const section = getSectionDefinitionForProject(scopeId, projectType, sectionId);
  return section?.subsections.find((sub) => sub.id === subsectionId);
}

export function isKnownSectionIdForScope(scopeId: ScopeId, sectionId: string): boolean {
  if (sectionId in LEGACY_SECTION_TITLE_FALLBACK && scopeId === 'new_build') {
    return true;
  }
  const byType = PROJECT_TREE_REGISTRY[scopeId];
  return (Object.values(byType) as ProjectTreeDefinition[]).some((tree) =>
    tree.sections.some((sec) => sec.id === sectionId)
  );
}

export function getAllDistinctSectionIdsForScope(scopeId: ScopeId): string[] {
  const ids = new Set<string>();
  const byType = PROJECT_TREE_REGISTRY[scopeId];
  for (const tree of Object.values(byType) as ProjectTreeDefinition[]) {
    for (const sec of tree.sections) {
      ids.add(sec.id);
    }
  }
  return Array.from(ids);
}

export function getAllItemsForProjectTree(
  scopeId: ScopeId,
  projectType: ProjectType
) {
  return getProjectTree(scopeId, projectType).items ?? [];
}

export function getTreeItemsForSection(
  scopeId: ScopeId,
  projectType: ProjectType,
  sectionId: string
) {
  return getAllItemsForProjectTree(scopeId, projectType).filter(
    (item) => item.sectionId === sectionId
  );
}

export function getTreeItemsForSubsection(
  scopeId: ScopeId,
  projectType: ProjectType,
  sectionId: string,
  subsectionId: string
) {
  return getAllItemsForProjectTree(scopeId, projectType).filter(
    (item) => item.sectionId === sectionId && item.subsectionId === subsectionId
  );
}

