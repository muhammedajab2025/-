import { ScopeId, TenderProject } from '../types/domain';
import type { TreeSectionDefinition } from './trees';
import {
  ResolvedSectionVisibility,
  getVisibleSectionsByRules,
} from './visibilityRules';

export interface ProjectRouteState {
  projectId: string | null;
  scopeId: ScopeId | null;
  sectionId: string | null;
  subsectionId: string | null;
}

const VALID_SCOPE_IDS = new Set<ScopeId>([
  'new_build',
  'extension',
  'completion',
  'maintenance',
  'fitout',
]);

/**
 * Determines which main sections appear inside the project cards overview.
 * Driven exclusively by the independent tree files and visibilityRules module.
 */
export function getVisibleSectionsForScope(
  project: TenderProject,
  scopeId: ScopeId
): {
  visible: TreeSectionDefinition[];
  hidden: TreeSectionDefinition[];
  metaById: Record<string, ResolvedSectionVisibility>;
} {
  return getVisibleSectionsByRules(project, scopeId);
}

export function getPrevNextSections(
  visibleSections: ReadonlyArray<TreeSectionDefinition>,
  currentSectionId: string
): {
  prev: TreeSectionDefinition | null;
  next: TreeSectionDefinition | null;
} {
  const idx = visibleSections.findIndex((s) => s.id === currentSectionId);
  if (idx === -1) return { prev: null, next: null };
  return {
    prev: idx > 0 ? visibleSections[idx - 1] : null,
    next: idx < visibleSections.length - 1 ? visibleSections[idx + 1] : null,
  };
}

export function parseRouteFromSearch(search: string): ProjectRouteState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const projectId = params.get('project')?.trim() || null;
  const rawScope = params.get('scope')?.trim() || '';
  const scopeId = VALID_SCOPE_IDS.has(rawScope as ScopeId) ? (rawScope as ScopeId) : null;
  const sectionId = params.get('section')?.trim() || null;
  const subsectionId = params.get('sub')?.trim() || null;
  return { projectId, scopeId, sectionId, subsectionId };
}

export function buildSearchFromRoute(route: ProjectRouteState): string {
  const params = new URLSearchParams();
  if (route.projectId) {
    params.set('project', route.projectId);
    if (route.scopeId) params.set('scope', route.scopeId);
    if (route.sectionId) {
      params.set('section', route.sectionId);
      if (route.subsectionId) params.set('sub', route.subsectionId);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function makeScrollKey(route: ProjectRouteState): string {
  return `boq_scroll:${route.projectId ?? 'hub'}:${route.scopeId ?? 'none'}:${route.sectionId ?? 'cards'}`;
}

export function saveScrollPosition(key: string, y: number): void {
  try {
    sessionStorage.setItem(key, String(Math.max(0, Math.round(y))));
  } catch {
    // Ignore storage quota or sandbox restrictions safely
  }
}

export function loadScrollPosition(key: string): number {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return 0;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function makeDraftNoteKey(
  projectId: string,
  scopeId: ScopeId,
  sectionId: string,
  subsectionId: string
): string {
  return `boq_ew_note:${projectId}:${scopeId}:${sectionId}:${subsectionId}`;
}

export function saveDraftText(key: string, value: string): void {
  try {
    if (!value) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage restrictions safely
  }
}

export function loadDraftText(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function saveDraftJson<T>(key: string, value: T | null): void {
  try {
    if (value === null) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage restrictions safely
  }
}

export function loadDraftJson<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
