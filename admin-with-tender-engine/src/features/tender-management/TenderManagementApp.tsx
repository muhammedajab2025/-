import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Edit3,
  Lock,
  Plus,
  ShieldCheck,
  TableProperties,
  Tags,
  Unlock,
} from 'lucide-react';
import {
  BackupMeta,
  BoqItem,
  CURRENCY_CODE,
  CompanyProfile,
  ConditionPhoto,
  FacilityLogRow,
  ImportValidationResult,
  ItemStatus,
  MarketPriceResource,
  ProjectMarkups,
  SCHEMA_VERSION,
  ScopeId,
  SequenceCounters,
  TenderProject,
  UNPRICED_NOTE,
} from './types/domain';
import { SCOPE_LABELS, SCOPE_LIST, PROJECT_TYPE_LABELS } from './domain/catalog';
import {
  getSectionDefinitionForProject,
  getSectionsForProject,
} from './domain/trees';
import { computeProjectProgress, computeProjectTotals, formatCurrency } from './domain/progress';
import {
  computeProjectMissingItems,
  getNextSequenceForYear,
  getSubmissionAlert,
  shouldRemindBackup,
} from './domain/reference';
import {
  ItemDefinition,
  SharedInputKey,
  applySharedInputToProject,
} from './domain/items/types';
import {
  getNextItemInSubsection,
  recalculateAffectedItems,
} from './domain/items/registry';
import { stripAutoNote } from './domain/items/missingDataNotes';
import { GENERAL_SITE_BUILDING_ID } from './domain/buildings';
import { buildPreviewProjects } from './domain/previewProjects';
import {
  buildDefaultMarketPriceCatalog,
  cloneCatalogSnapshot,
  ensureDefaultResources,
  getEffectiveMarkups,
  getTotalMarkupPercent,
} from './domain/priceCatalog';
import {
  repriceProjectMobilization,
  repriceUnfrozenProjects,
} from './domain/items/calculators/nbv_01_01_01';
import {
  ProjectRouteState,
  buildSearchFromRoute,
  getPrevNextSections,
  getVisibleSectionsForScope,
  loadScrollPosition,
  makeScrollKey,
  parseRouteFromSearch,
  saveScrollPosition,
} from './domain/navigation';
import { defaultProjectRepository } from './domain/storage';
import { ProjectsHub } from './components/ProjectsHub';
import { CompanyProfileModal } from './components/CompanyProfileModal';
import {
  TenderWizardModal,
  TenderWizardSavePayload,
  WizardStepId,
  applyActiveScopesPreservingData,
} from './components/TenderWizardModal';
import { ProjectSectionsHub } from './components/ProjectSectionsHub';
import { SectionWorkspace } from './components/SectionWorkspace';
import { BoqItemDraftPrefill, BoqItemFormModal } from './components/BoqItemFormModal';
import type { TreeItemDefinition } from './domain/trees';
import { BoqModal } from './components/BoqModal';
import { ItemCalculatorModal } from './components/ItemCalculatorModal';
import { Mobilization010101Modal } from './components/calculators/Mobilization010101Modal';
import { MarketPriceCatalogModal } from './components/MarketPriceCatalogModal';
import { ImportExportModal } from './components/ImportExportModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ProgressRing } from './components/ProgressRing';
import { ToastBar, ToastMessage } from './components/ToastBar';

const EMPTY_BACKUP_META: BackupMeta = {
  lastBackupAt: null,
  lastDataChangeAt: null,
  snoozedUntil: null,
};

function makeProjectId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `prj-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `prj-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);
  const [sequenceCounters, setSequenceCounters] = useState<SequenceCounters>({});
  const [backupMeta, setBackupMeta] = useState<BackupMeta>(EMPTY_BACKUP_META);
  const [projects, setProjects] = useState<TenderProject[]>([]);
  const [photos, setPhotos] = useState<ConditionPhoto[]>([]);
  const [marketPriceCatalog, setMarketPriceCatalog] = useState<MarketPriceResource[]>(() =>
    buildDefaultMarketPriceCatalog()
  );

  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeScopeId, setActiveScopeId] = useState<ScopeId>('new_build');
  // null => cards overview page (صفحة الحصر الرئيسية); non-null => main section page
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [activeSubsectionId, setActiveSubsectionId] = useState<string | null>(null);

  // Modals
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileFirstRun, setProfileFirstRun] = useState(false);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardInitialProject, setWizardInitialProject] = useState<TenderProject | null>(null);
  const [wizardInitialStep, setWizardInitialStep] = useState<WizardStepId>('A');
  const [boqOpen, setBoqOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [priceCatalogOpen, setPriceCatalogOpen] = useState(false);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemModalAllowSectionChoice, setItemModalAllowSectionChoice] = useState(false);
  const [editingItem, setEditingItem] = useState<BoqItem | null>(null);
  const [itemDraftPrefill, setItemDraftPrefill] = useState<BoqItemDraftPrefill | null>(null);
  const [calcModalState, setCalcModalState] = useState<{
    calculator: ItemDefinition;
    existingItem: BoqItem | null;
    buildingId: string;
  } | null>(null);

  // Confirmations
  const [projectToDelete, setProjectToDelete] = useState<TenderProject | null>(null);
  const [itemToDelete, setItemToDelete] = useState<BoqItem | null>(null);
  const [clearAllConfirmOpen, setClearAllConfirmOpen] = useState(false);
  const [deletePreviewConfirmOpen, setDeletePreviewConfirmOpen] = useState(false);
  const [unfreezeConfirmOpen, setUnfreezeConfirmOpen] = useState(false);

  // Scroll restore when closing BOQ modal
  const savedScrollYRef = useRef<number>(0);

  // Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: Omit<ToastMessage, 'id'>, durationMs = 5000) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({ ...msg, id: String(Date.now()) });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, durationMs);
    },
    []
  );

  const currentRouteRef = useRef<ProjectRouteState>({
    projectId: null,
    scopeId: null,
    sectionId: null,
    subsectionId: null,
  });

  useEffect(() => {
    currentRouteRef.current = {
      projectId: activeProjectId,
      scopeId: activeProjectId ? activeScopeId : null,
      sectionId: activeProjectId ? activeSectionId : null,
      subsectionId:
        activeProjectId && activeSectionId ? activeSubsectionId : null,
    };
  }, [activeProjectId, activeScopeId, activeSectionId, activeSubsectionId]);

  const restoreScrollForRoute = useCallback((route: ProjectRouteState) => {
    const key = makeScrollKey(route);
    const savedY = loadScrollPosition(key);
    window.requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'auto' });
    });
  }, []);

  const applyRouteFromProjects = useCallback(
    (
      loadedProjects: TenderProject[],
      route: ProjectRouteState,
      options: { restoreScroll?: boolean } = {}
    ) => {
      if (!route.projectId) {
        setActiveProjectId(null);
        setActiveSectionId(null);
        if (options.restoreScroll) restoreScrollForRoute(route);
        return;
      }
      const target = loadedProjects.find((p) => p.id === route.projectId);
      if (!target) {
        setActiveProjectId(null);
        setActiveSectionId(null);
        return;
      }
      const resolvedScope: ScopeId =
        route.scopeId && target.scopes[route.scopeId]?.active
          ? route.scopeId
          : SCOPE_LIST.find((s) => target.scopes[s.id]?.active)?.id ?? 'new_build';

      const validSections = getSectionsForProject(resolvedScope, target.projectType);
      const matchedSection = route.sectionId
        ? validSections.find((s) => s.id === route.sectionId) ?? null
        : null;
      const resolvedSection = matchedSection?.id ?? null;

      const resolvedSub: string | null =
        matchedSection && matchedSection.subsections.length > 0
          ? route.subsectionId &&
            matchedSection.subsections.some((s) => s.id === route.subsectionId)
            ? route.subsectionId
            : matchedSection.subsections[0].id
          : null;

      setActiveProjectId(target.id);
      setActiveScopeId(resolvedScope);
      setActiveSectionId(resolvedSection);
      setActiveSubsectionId(resolvedSub);

      if (options.restoreScroll) {
        restoreScrollForRoute({
          projectId: target.id,
          scopeId: resolvedScope,
          sectionId: resolvedSection,
          subsectionId: resolvedSub,
        });
      }
    },
    [restoreScrollForRoute]
  );

  const navigateToRoute = useCallback(
    (next: ProjectRouteState, options: { replace?: boolean; resetScroll?: boolean } = {}) => {
      // Save current scroll position before navigating away
      saveScrollPosition(makeScrollKey(currentRouteRef.current), window.scrollY);

      const normalizedNext: ProjectRouteState = {
        projectId: next.projectId,
        scopeId: next.projectId ? next.scopeId : null,
        sectionId: next.projectId ? next.sectionId : null,
        subsectionId:
          next.projectId && next.sectionId ? next.subsectionId : null,
      };

      const nextSearch = buildSearchFromRoute(normalizedNext);
      const nextUrl = `${window.location.pathname}${nextSearch}`;
      const currentUrl = `${window.location.pathname}${window.location.search}`;

      if (window.location.protocol !== 'file:' && nextUrl !== currentUrl) {
        try {
          if (options.replace) {
            window.history.replaceState(normalizedNext, '', nextUrl);
          } else {
            window.history.pushState(normalizedNext, '', nextUrl);
          }
        } catch {
          // Ignore History API restrictions on sandboxed or local origins
        }
      }

      setActiveProjectId(normalizedNext.projectId);
      if (normalizedNext.scopeId) setActiveScopeId(normalizedNext.scopeId);
      setActiveSectionId(normalizedNext.sectionId);
      setActiveSubsectionId(normalizedNext.subsectionId);

      if (options.resetScroll) {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: 'auto' });
        });
      } else {
        restoreScrollForRoute(normalizedNext);
      }
    },
    [restoreScrollForRoute]
  );

  // Initial load from IndexedDB (never substitutes mock data on error)
  useEffect(() => {
    let active = true;
    Promise.all([
      defaultProjectRepository.loadAll(),
      defaultProjectRepository.hasPreviewSeedFlag(),
    ])
      .then(async ([snap, previewSeeded]) => {
        if (!active) return;

        let loadedProjects = snap.projects;
        const hasExistingPreview = loadedProjects.some((p) => p.isPreview);

        // Strip legacy visible preview suffix from stored preview records silently
        const cleanedProjects: TenderProject[] = [];
        for (const p of loadedProjects) {
          if (p.isPreview && /\s*—\s*معاينة\s*$/.test(p.name)) {
            const updatedPreview: TenderProject = {
              ...p,
              name: p.name.replace(/\s*—\s*معاينة\s*$/, ''),
            };
            await defaultProjectRepository.saveProject(updatedPreview);
            cleanedProjects.push(updatedPreview);
          } else {
            cleanedProjects.push(p);
          }
        }
        loadedProjects = cleanedProjects;

        // Seed the 8 clean preview projects once on first run without touching user projects or sequence counters
        if (!previewSeeded && !hasExistingPreview) {
          const previewList = buildPreviewProjects(new Date().getFullYear());
          for (const pv of previewList) {
            await defaultProjectRepository.saveProject(pv);
          }
          await defaultProjectRepository.setPreviewSeedFlag(true);
          loadedProjects = [...previewList, ...loadedProjects];
        }

        if (!active) return;
        setCompanyProfile(snap.companyProfile);
        setSequenceCounters(snap.sequenceCounters);
        setBackupMeta(snap.backupMeta);
        setMarketPriceCatalog(ensureDefaultResources(snap.marketPriceCatalog));
        setProjects(loadedProjects);
        setPhotos(snap.photos);
        setLoading(false);

        const initialRoute = parseRouteFromSearch(window.location.search);
        if (initialRoute.projectId) {
          applyRouteFromProjects(loadedProjects, initialRoute, { restoreScroll: true });
        } else if (!snap.companyProfile && loadedProjects.filter((p) => !p.isPreview).length === 0) {
          setProfileFirstRun(false);
        }
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'تعذّر تحميل البيانات المحلية. لم يتم استبدال أي بيانات.'
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [applyRouteFromProjects]);

  // Browser Back / Forward support
  useEffect(() => {
    const onPopState = () => {
      const route = parseRouteFromSearch(window.location.search);
      applyRouteFromProjects(projects, route, { restoreScroll: true });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [projects, applyRouteFromProjects]);

  // Continuous scroll position saving (throttled) so full refresh restores scroll
  useEffect(() => {
    let rafId: number | null = null;
    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        if (!boqOpen) {
          saveScrollPosition(makeScrollKey(currentRouteRef.current), window.scrollY);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [boqOpen]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const activeScopeIds = useMemo(() => {
    if (!activeProject) return new Set<ScopeId>();
    return new Set<ScopeId>(
      SCOPE_LIST.filter((s) => activeProject.scopes[s.id]?.active).map((s) => s.id)
    );
  }, [activeProject]);

  const currentYear = new Date().getFullYear();
  const nextYearSeqPreview = useMemo(
    () => getNextSequenceForYear(sequenceCounters, currentYear).seq,
    [sequenceCounters, currentYear]
  );

  const backupReminder = useMemo(
    () => shouldRemindBackup(backupMeta, projects.length > 0 || Boolean(companyProfile)),
    [backupMeta, projects.length, companyProfile]
  );

  const activeVisibleSections = useMemo(
    () =>
      activeProject
        ? getVisibleSectionsForScope(activeProject, activeScopeId).visible
        : [],
    [activeProject, activeScopeId]
  );

  const prevNextSections = useMemo(
    () =>
      activeSectionId
        ? getPrevNextSections(activeVisibleSections, activeSectionId)
        : { prev: null, next: null },
    [activeVisibleSections, activeSectionId]
  );

  const activeSectionMeta = useMemo(
    () =>
      activeProject && activeSectionId
        ? getSectionDefinitionForProject(
            activeScopeId,
            activeProject.projectType,
            activeSectionId
          ) ?? null
        : null,
    [activeProject, activeScopeId, activeSectionId]
  );

  const activeSubsectionMeta = useMemo(
    () =>
      activeSectionMeta && activeSectionMeta.subsections.length > 0
        ? activeSectionMeta.subsections.find((s) => s.id === activeSubsectionId) ??
          activeSectionMeta.subsections[0]
        : null,
    [activeSectionMeta, activeSubsectionId]
  );

  const openProject = (projectId: string) => {
    const target = projects.find((p) => p.id === projectId);
    if (!target) return;
    const firstActiveScope =
      SCOPE_LIST.find((s) => target.scopes[s.id]?.active)?.id ?? 'new_build';
    navigateToRoute(
      {
        projectId: target.id,
        scopeId: firstActiveScope,
        sectionId: null,
        subsectionId: null,
      },
      { resetScroll: true }
    );
  };

  const goToProjectsHub = () => {
    navigateToRoute(
      { projectId: null, scopeId: null, sectionId: null, subsectionId: null },
      { resetScroll: false }
    );
  };

  const goToProjectCards = (scopeOverride?: ScopeId) => {
    if (!activeProject) return;
    navigateToRoute(
      {
        projectId: activeProject.id,
        scopeId: scopeOverride ?? activeScopeId,
        sectionId: null,
        subsectionId: null,
      },
      { resetScroll: false }
    );
  };

  const openSectionPage = (scopeId: ScopeId, sectionId: string, subId?: string) => {
    if (!activeProject) return;
    const secDef = getSectionDefinitionForProject(
      scopeId,
      activeProject.projectType,
      sectionId
    );
    const defaultSub = secDef?.subsections[0]?.id ?? null;
    navigateToRoute(
      {
        projectId: activeProject.id,
        scopeId,
        sectionId,
        subsectionId: secDef && secDef.subsections.length > 0 ? subId ?? defaultSub : null,
      },
      { resetScroll: true }
    );
  };

  const selectSubsection = (subId: string) => {
    if (!activeProject || !activeSectionId) return;
    navigateToRoute(
      {
        projectId: activeProject.id,
        scopeId: activeScopeId,
        sectionId: activeSectionId,
        subsectionId: subId,
      },
      { replace: true, resetScroll: false }
    );
  };

  const handleSaveCompanyProfile = async (profile: CompanyProfile) => {
    await defaultProjectRepository.saveCompanyProfile(profile);
    const meta = await defaultProjectRepository.getBackupMeta();
    setCompanyProfile(profile);
    setBackupMeta(meta);
    setProfileFirstRun(false);
    showToast({ tone: 'success', text: 'تم حفظ ملف الشركة بنجاح.' });
  };

  const handleOpenNewTender = () => {
    setWizardInitialProject(null);
    setWizardInitialStep('A');
    setWizardOpen(true);
  };

  const handleOpenEditTender = (project: TenderProject, step: WizardStepId = 'A') => {
    setWizardInitialProject(project);
    setWizardInitialStep(step);
    setWizardOpen(true);
  };

  const handleSaveTender = async (payload: TenderWizardSavePayload) => {
    const now = new Date().toISOString();

    if (wizardInitialProject) {
      const updatedScopes = applyActiveScopesPreservingData(
        wizardInitialProject.scopes,
        payload.activeScopes,
        payload.projectType
      );
      const updated: TenderProject = {
        ...wizardInitialProject,
        schemaVersion: SCHEMA_VERSION,
        name: payload.name,
        client: payload.client,
        consultant: payload.consultant,
        submissionDate: payload.submissionDate,
        inquiryDeadline: payload.inquiryDeadline,
        siteVisitDate: payload.siteVisitDate,
        offerValidityDays: payload.offerValidityDays,
        duration: payload.duration,
        contractType: payload.contractType,
        measurementMethod: payload.measurementMethod,
        locationFields: payload.locationFields,
        scopes: updatedScopes,
        projectType: payload.projectType,
        generalAreaSqm: payload.generalAreaSqm,
        scopeDescriptions: payload.scopeDescriptions,
        buildings: payload.buildings,
        separateUnits: payload.separateUnits,
        unitDecisions: payload.unitDecisions,
        questionAnswers: payload.questionAnswers,
        questionDetails: payload.questionDetails,
        documents: payload.documents,
        vatEnabled: payload.vatEnabled,
        vatRate: payload.vatRate,
        updatedAt: now,
      };

      await defaultProjectRepository.saveProject(updated);

      for (const photoId of payload.photoIdsToDelete) {
        await defaultProjectRepository.deletePhoto(photoId);
      }
      for (const photo of payload.pendingPhotosToAdd) {
        await defaultProjectRepository.savePhoto({ ...photo, projectId: updated.id });
      }

      const [nextPhotos, meta] = await Promise.all([
        defaultProjectRepository.listAllPhotos(),
        defaultProjectRepository.getBackupMeta(),
      ]);

      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setPhotos(nextPhotos);
      setBackupMeta(meta);

      // Keep activeScopeId valid if current scope was deactivated
      if (activeProjectId === updated.id && !updated.scopes[activeScopeId]?.active) {
        const fallbackScope = payload.activeScopes[0] ?? 'new_build';
        navigateToRoute(
          {
            projectId: updated.id,
            scopeId: fallbackScope,
            sectionId: null,
            subsectionId: null,
          },
          { replace: true, resetScroll: true }
        );
      }

      showToast({ tone: 'success', text: 'تم تحديث بيانات المناقصة بنجاح.' });
    } else {
      // Reserve non-repeating monotonic reference number
      const refInfo = await defaultProjectRepository.reserveNextReference(
        companyProfile?.companyCode || 'PRJ',
        currentYear
      );

      const newId = makeProjectId();
      const newProject: TenderProject = {
        id: newId,
        schemaVersion: SCHEMA_VERSION,
        name: payload.name,
        reference: refInfo.reference,
        referenceYear: refInfo.year,
        referenceSeq: refInfo.seq,
        referenceCompanyCode: refInfo.companyCode,
        client: payload.client,
        consultant: payload.consultant,
        submissionDate: payload.submissionDate,
        inquiryDeadline: payload.inquiryDeadline,
        siteVisitDate: payload.siteVisitDate,
        offerValidityDays: payload.offerValidityDays,
        duration: payload.duration,
        contractType: payload.contractType,
        measurementMethod: payload.measurementMethod,
        locationFields: payload.locationFields,
        scopes: applyActiveScopesPreservingData(null, payload.activeScopes, payload.projectType),
        projectType: payload.projectType,
        generalAreaSqm: payload.generalAreaSqm,
        scopeDescriptions: payload.scopeDescriptions,
        buildings: payload.buildings,
        separateUnits: payload.separateUnits,
        unitDecisions: payload.unitDecisions,
        questionAnswers: payload.questionAnswers,
        questionDetails: payload.questionDetails,
        documents: payload.documents,
        currency: CURRENCY_CODE,
        vatEnabled: payload.vatEnabled,
        vatRate: payload.vatRate,
        items: [],
        createdAt: now,
        updatedAt: now,
      };

      await defaultProjectRepository.saveProject(newProject);

      for (const photo of payload.pendingPhotosToAdd) {
        await defaultProjectRepository.savePhoto({ ...photo, projectId: newId });
      }

      const [nextPhotos, meta] = await Promise.all([
        defaultProjectRepository.listAllPhotos(),
        defaultProjectRepository.getBackupMeta(),
      ]);

      setSequenceCounters(refInfo.counters);
      setProjects((prev) => [newProject, ...prev]);
      setPhotos(nextPhotos);
      setBackupMeta(meta);

      const firstScope = payload.activeScopes[0] ?? 'new_build';
      navigateToRoute(
        {
          projectId: newProject.id,
          scopeId: firstScope,
          sectionId: null,
          subsectionId: null,
        },
        { resetScroll: true }
      );

      showToast({
        tone: 'success',
        text: `تم إنشاء المناقصة برقم مرجعي ${newProject.reference}.`,
      });
    }
  };

  const handleConfirmDeleteProject = async () => {
    const target = projectToDelete;
    if (!target) return;
    setProjectToDelete(null);

    const savedPhotos = photos.filter((p) => p.projectId === target.id);
    try {
      await defaultProjectRepository.deleteProject(target.id);
      const meta = await defaultProjectRepository.getBackupMeta();
      setProjects((prev) => prev.filter((p) => p.id !== target.id));
      setPhotos((prev) => prev.filter((p) => p.projectId !== target.id));
      setBackupMeta(meta);
      if (activeProjectId === target.id) {
        navigateToRoute(
          { projectId: null, scopeId: null, sectionId: null, subsectionId: null },
          { replace: true, resetScroll: true }
        );
      }

      showToast(
        {
          tone: 'info',
          text: `تم حذف المناقصة «${target.name}» (يبقى عدّاد التسلسل محفوظاً لمنع التكرار).`,
          undoLabel: 'تراجع',
          onUndo: async () => {
            await defaultProjectRepository.saveProject(target);
            for (const ph of savedPhotos) {
              await defaultProjectRepository.savePhoto(ph);
            }
            setProjects((prev) => [target, ...prev]);
            setPhotos((prev) => [...prev, ...savedPhotos]);
            showToast({ tone: 'success', text: 'تم استرجاع المناقصة وصورها بنجاح.' });
          },
        },
        7000
      );
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حذف المناقصة.',
      });
    }
  };

  const handleToggleSectionApplicable = async (
    scopeId: ScopeId,
    sectionId: string,
    applicable: boolean
  ) => {
    if (!activeProject) return;
    const prevProject = activeProject;
    const updated: TenderProject = {
      ...activeProject,
      scopes: {
        ...activeProject.scopes,
        [scopeId]: {
          ...activeProject.scopes[scopeId],
          sectionConfigs: {
            ...activeProject.scopes[scopeId].sectionConfigs,
            [sectionId]: {
              ...activeProject.scopes[scopeId].sectionConfigs[sectionId],
              sectionId,
              applicable,
            },
          },
        },
      },
      updatedAt: new Date().toISOString(),
    };

    try {
      await defaultProjectRepository.saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (!applicable) {
        showToast({
          tone: 'info',
          text: 'تم استبعاد القسم مع الاحتفاظ ببياناته.',
          undoLabel: 'تراجع',
          onUndo: async () => {
            await defaultProjectRepository.saveProject(prevProject);
            setProjects((prev) => prev.map((p) => (p.id === prevProject.id ? prevProject : p)));
          },
        });
      }
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'فشل حفظ حالة القسم.',
      });
    }
  };

  const handleToggleSubsectionApplicable = async (
    scopeId: ScopeId,
    sectionId: string,
    subsectionId: string,
    applicable: boolean
  ) => {
    if (!activeProject) return;
    const prevProject = activeProject;
    const existingSecCfg = activeProject.scopes[scopeId].sectionConfigs[sectionId] ?? {
      sectionId,
      applicable: true,
    };
    const updated: TenderProject = {
      ...activeProject,
      scopes: {
        ...activeProject.scopes,
        [scopeId]: {
          ...activeProject.scopes[scopeId],
          sectionConfigs: {
            ...activeProject.scopes[scopeId].sectionConfigs,
            [sectionId]: {
              ...existingSecCfg,
              subsectionApplicable: {
                ...(existingSecCfg.subsectionApplicable ?? {}),
                [subsectionId]: applicable,
              },
            },
          },
        },
      },
      updatedAt: new Date().toISOString(),
    };

    try {
      await defaultProjectRepository.saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (!applicable) {
        showToast({
          tone: 'info',
          text: 'تم تحديد القسم الفرعي كـ «لا ينطبق».',
          undoLabel: 'تراجع',
          onUndo: async () => {
            await defaultProjectRepository.saveProject(prevProject);
            setProjects((prev) => prev.map((p) => (p.id === prevProject.id ? prevProject : p)));
          },
        });
      }
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'فشل حفظ حالة القسم الفرعي.',
      });
    }
  };

  const handleToggleItemApplicable = async (
    scopeId: ScopeId,
    sectionId: string,
    catalogItemId: string,
    applicable: boolean
  ) => {
    if (!activeProject) return;
    const prevProject = activeProject;
    const existingSecCfg = activeProject.scopes[scopeId].sectionConfigs[sectionId] ?? {
      sectionId,
      applicable: true,
    };
    const updated: TenderProject = {
      ...activeProject,
      scopes: {
        ...activeProject.scopes,
        [scopeId]: {
          ...activeProject.scopes[scopeId],
          sectionConfigs: {
            ...activeProject.scopes[scopeId].sectionConfigs,
            [sectionId]: {
              ...existingSecCfg,
              itemApplicable: {
                ...(existingSecCfg.itemApplicable ?? {}),
                [catalogItemId]: applicable,
              },
            },
          },
        },
      },
      updatedAt: new Date().toISOString(),
    };

    try {
      await defaultProjectRepository.saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (!applicable) {
        showToast({
          tone: 'info',
          text: 'تم تحديد البند كـ «لا ينطبق».',
          undoLabel: 'تراجع',
          onUndo: async () => {
            await defaultProjectRepository.saveProject(prevProject);
            setProjects((prev) => prev.map((p) => (p.id === prevProject.id ? prevProject : p)));
          },
        });
      }
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'فشل حفظ حالة البند.',
      });
    }
  };

  const handleSaveBoqItem = async (item: BoqItem) => {
    if (!activeProject) return;
    const exists = activeProject.items.some((i) => i.id === item.id);
    const updatedItems = exists
      ? activeProject.items.map((i) => (i.id === item.id ? item : i))
      : [...activeProject.items, item];

    const updated: TenderProject = {
      ...activeProject,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    };

    await defaultProjectRepository.saveProject(updated);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    setBackupMeta(meta);
    showToast({
      tone: 'success',
      text: exists ? 'تم تحديث البند.' : 'تمت إضافة البند وحفظه.',
    });
  };

  const handleSaveCalculatorItem = async (params: {
    item: BoqItem;
    sharedUpdates: Partial<Record<SharedInputKey, string>>;
    saveAndNext: boolean;
  }) => {
    if (!activeProject) return;
    let nextProject: TenderProject = activeProject;
    const sharedKeys = Object.keys(params.sharedUpdates) as SharedInputKey[];

    for (const key of sharedKeys) {
      const val = params.sharedUpdates[key] ?? '';
      nextProject = applySharedInputToProject(nextProject, key, val);
    }

    const exists = nextProject.items.some((i) => i.id === params.item.id);
    let updatedItems = exists
      ? nextProject.items.map((i) => (i.id === params.item.id ? params.item : i))
      : [...nextProject.items, params.item];

    let recalcCount = 0;
    for (const key of sharedKeys) {
      const val = params.sharedUpdates[key] ?? '';
      const before = updatedItems;
      updatedItems = recalculateAffectedItems(updatedItems, key, val);
      recalcCount += updatedItems.filter(
        (it, idx) => it.id !== params.item.id && it.quantity !== before[idx].quantity
      ).length;
    }

    nextProject = {
      ...nextProject,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    };

    await defaultProjectRepository.saveProject(nextProject);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === nextProject.id ? nextProject : p)));
    setBackupMeta(meta);
    showToast({
      tone: 'success',
      text:
        recalcCount > 0
          ? `تم حفظ البند وتحديث ${recalcCount} بند مرتبط.`
          : 'تم حفظ البند.',
    });

    if (params.saveAndNext && calcModalState) {
      const nextCalc = getNextItemInSubsection(
        calcModalState.calculator.id,
        activeSectionId ?? params.item.sectionId,
        calcModalState.calculator.subsectionId,
        nextProject,
        activeScopeId
      );
      if (nextCalc) {
        const nextExisting =
          nextProject.items.find(
            (i) =>
              (i.calculatorId === nextCalc.id || i.catalogItemId === nextCalc.id) &&
              i.scopeId === activeScopeId &&
              (i.buildingId || GENERAL_SITE_BUILDING_ID) === calcModalState.buildingId
          ) ?? null;
        setCalcModalState({
          calculator: nextCalc,
          existingItem: nextExisting,
          buildingId: calcModalState.buildingId,
        });
      } else {
        setCalcModalState(null);
      }
    }
  };

  const handleSaveMobilization010101 = async (params: {
    item: BoqItem;
    facilitiesLog: FacilityLogRow[];
    facilitiesLogApplicable: boolean;
    saveAndNext: boolean;
  }) => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const exists = activeProject.items.some((i) => i.id === params.item.id);
    const updatedItems = exists
      ? activeProject.items.map((i) => (i.id === params.item.id ? params.item : i))
      : [...activeProject.items, params.item];

    const nextProject: TenderProject = {
      ...activeProject,
      facilitiesLog: params.facilitiesLog,
      facilitiesLogApplicable: params.facilitiesLogApplicable,
      items: updatedItems,
      updatedAt: now,
    };

    await defaultProjectRepository.saveProject(nextProject);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === nextProject.id ? nextProject : p)));
    setBackupMeta(meta);
    showToast({ tone: 'success', text: 'تم حفظ البند.' });

    if (params.saveAndNext && calcModalState) {
      const nextCalc = getNextItemInSubsection(
        calcModalState.calculator.id,
        activeSectionId ?? params.item.sectionId,
        calcModalState.calculator.subsectionId,
        nextProject,
        activeScopeId
      );
      if (nextCalc) {
        const nextExisting =
          nextProject.items.find(
            (i) =>
              (i.calculatorId === nextCalc.id || i.catalogItemId === nextCalc.id) &&
              i.scopeId === activeScopeId &&
              (i.buildingId || GENERAL_SITE_BUILDING_ID) === calcModalState.buildingId
          ) ?? null;
        setCalcModalState({
          calculator: nextCalc,
          existingItem: nextExisting,
          buildingId: calcModalState.buildingId,
        });
      } else {
        setCalcModalState(null);
      }
    }
  };

  const handleSaveMarketPriceCatalog = async (nextCatalog: MarketPriceResource[]) => {
    const normalized = ensureDefaultResources(nextCatalog);
    await defaultProjectRepository.saveMarketPriceCatalog(normalized);
    const { projects: nextProjects, updatedProjects } = repriceUnfrozenProjects(
      projects,
      normalized
    );
    for (const up of updatedProjects) {
      await defaultProjectRepository.saveProject(up);
    }
    const meta = await defaultProjectRepository.getBackupMeta();
    setMarketPriceCatalog(normalized);
    setProjects(nextProjects);
    setBackupMeta(meta);
    showToast({
      tone: 'success',
      text:
        updatedProjects.length > 0
          ? `تم حفظ دليل أسعار السوق وتحديث ${updatedProjects.length} مشروع غير مجمّد.`
          : 'تم حفظ دليل أسعار السوق.',
    });
  };

  const handleAddTransportType = async (name: string): Promise<MarketPriceResource> => {
    const trimmed = name.trim();
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `res_${crypto.randomUUID().slice(0, 8)}`
        : `res_${Math.random().toString(36).slice(2, 10)}`;
    const newResource: MarketPriceResource = {
      id,
      name: trimmed,
      unit: 'نقلة',
      kind: 'transport',
      price: null,
      supplier: '',
      updatedAt: null,
      includesCrane: false,
      isDefault: false,
    };
    const nextCatalog = [...marketPriceCatalog, newResource];
    await defaultProjectRepository.saveMarketPriceCatalog(nextCatalog);
    const meta = await defaultProjectRepository.getBackupMeta();
    setMarketPriceCatalog(nextCatalog);
    setBackupMeta(meta);
    return newResource;
  };

  const handleUpdateProjectMarkups = async (patch: Partial<ProjectMarkups>) => {
    if (!activeProject) return;
    const current = getEffectiveMarkups(activeProject);
    const nextMarkups: ProjectMarkups = {
      indirectPercent:
        patch.indirectPercent !== undefined ? Math.max(0, patch.indirectPercent) : current.indirectPercent,
      riskPercent:
        patch.riskPercent !== undefined ? Math.max(0, patch.riskPercent) : current.riskPercent,
      profitPercent:
        patch.profitPercent !== undefined ? Math.max(0, patch.profitPercent) : current.profitPercent,
    };
    const draft: TenderProject = {
      ...activeProject,
      markups: nextMarkups,
      updatedAt: new Date().toISOString(),
    };
    const repriced = repriceProjectMobilization(draft, marketPriceCatalog);
    await defaultProjectRepository.saveProject(repriced);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === repriced.id ? repriced : p)));
    setBackupMeta(meta);
  };

  const handleFreezeProjectPrices = async () => {
    if (!activeProject) return;
    const now = new Date().toISOString();
    const frozenDraft: TenderProject = {
      ...activeProject,
      priceFreeze: {
        frozen: true,
        frozenAt: now,
        snapshotCatalog: cloneCatalogSnapshot(marketPriceCatalog),
      },
      updatedAt: now,
    };
    const repriced = repriceProjectMobilization(frozenDraft, marketPriceCatalog);
    await defaultProjectRepository.saveProject(repriced);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === repriced.id ? repriced : p)));
    setBackupMeta(meta);
    showToast({ tone: 'success', text: 'تم اعتماد العرض وتجميد الأسعار.' });
  };

  const handleConfirmUnfreezeProjectPrices = async () => {
    setUnfreezeConfirmOpen(false);
    if (!activeProject) return;
    const now = new Date().toISOString();
    const unfrozenDraft: TenderProject = {
      ...activeProject,
      priceFreeze: {
        frozen: false,
        frozenAt: null,
        snapshotCatalog: [],
      },
      updatedAt: now,
    };
    const repriced = repriceProjectMobilization(unfrozenDraft, marketPriceCatalog, {
      ignoreFreeze: true,
    });
    await defaultProjectRepository.saveProject(repriced);
    const meta = await defaultProjectRepository.getBackupMeta();
    setProjects((prev) => prev.map((p) => (p.id === repriced.id ? repriced : p)));
    setBackupMeta(meta);
    showToast({ tone: 'info', text: 'تم إلغاء التجميد وتحديث الأسعار من دليل السوق.' });
  };

  const handleUpdateItemNotes = async (itemId: string, rawNotes: string) => {
    if (!activeProject) return;
    const updatedItems = activeProject.items.map((i) => {
      if (i.id !== itemId) return i;
      const trimmed = rawNotes.trim();
      const notes =
        i.status === 'unpriced' && !i.autoNoteText && !trimmed.includes(UNPRICED_NOTE)
          ? trimmed
            ? `${UNPRICED_NOTE}\n${trimmed}`
            : UNPRICED_NOTE
          : trimmed;
      return {
        ...i,
        notes,
        noteEditedByUser: true,
        updatedAt: new Date().toISOString(),
      };
    });
    const updated: TenderProject = {
      ...activeProject,
      items: updatedItems,
      updatedAt: new Date().toISOString(),
    };
    await defaultProjectRepository.saveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showToast({ tone: 'success', text: 'تم حفظ الملاحظة.' });
  };

  const handleUpdateCatalogItemNotes = async (
    catalogItem: TreeItemDefinition,
    buildingId: string,
    rawNotes: string
  ) => {
    if (!activeProject || !activeSectionId) return;
    const trimmed = rawNotes.trim();
    const now = new Date().toISOString();
    const existing = activeProject.items.find(
      (i) =>
        i.scopeId === activeScopeId &&
        i.sectionId === activeSectionId &&
        (i.buildingId || GENERAL_SITE_BUILDING_ID) === buildingId &&
        i.catalogItemId === catalogItem.id
    );

    const updatedItems = existing
      ? activeProject.items.map((i) =>
          i.id === existing.id
            ? { ...i, notes: trimmed, noteEditedByUser: true, updatedAt: now }
            : i
        )
      : [
          ...activeProject.items,
          {
            id:
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? `item-${crypto.randomUUID().slice(0, 8)}`
                : `item-${Math.random().toString(36).slice(2, 10)}`,
            scopeId: activeScopeId,
            sectionId: activeSectionId,
            subsectionId: catalogItem.subsectionId,
            buildingId,
            code: catalogItem.code,
            location: '',
            description: catalogItem.title,
            measurementType: catalogItem.measurementType,
            unit: catalogItem.unit,
            status: 'not_started' as const,
            quantity: null,
            formulaText: '',
            unitRate: null,
            rateBreakdown: null,
            notes: trimmed,
            assumptionNote: '',
            manualOverride: false,
            isManual: false,
            catalogItemId: catalogItem.id,
            groupKey: catalogItem.groupKey,
            noteEditedByUser: true,
            updatedAt: now,
          },
        ];

    const updated: TenderProject = {
      ...activeProject,
      items: updatedItems,
      updatedAt: now,
    };
    await defaultProjectRepository.saveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    showToast({ tone: 'success', text: 'تم حفظ الملاحظة.' });
  };

  const handleBulkUpdateItemStatus = async (
    updates: Array<{ itemId: string; status: ItemStatus }>
  ) => {
    if (!activeProject || updates.length === 0) return;
    const map = new Map(updates.map((u) => [u.itemId, u.status]));
    const now = new Date().toISOString();
    const updatedItems = activeProject.items.map((item) => {
      const nextStatus = map.get(item.id);
      if (!nextStatus) return item;
      const notes =
        nextStatus === 'unpriced'
          ? item.notes
          : item.noteEditedByUser
          ? item.notes
          : stripAutoNote(item.notes, item.autoNoteText);
      return {
        ...item,
        status: nextStatus,
        notes,
        updatedAt: now,
      };
    });
    const updated: TenderProject = {
      ...activeProject,
      items: updatedItems,
      updatedAt: now,
    };
    await defaultProjectRepository.saveProject(updated);
    setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
  };

  const handleConfirmDeleteItem = async () => {
    const target = itemToDelete;
    if (!target || !activeProject) return;
    setItemToDelete(null);
    const prevProject = activeProject;
    const nextItems = activeProject.items.filter((i) => i.id !== target.id);
    const updated: TenderProject = {
      ...activeProject,
      items: nextItems,
      updatedAt: new Date().toISOString(),
    };
    try {
      await defaultProjectRepository.saveProject(updated);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      showToast(
        {
          tone: 'info',
          text: `تم حذف البند «${target.description}».`,
          undoLabel: 'تراجع',
          onUndo: async () => {
            await defaultProjectRepository.saveProject(prevProject);
            setProjects((prev) => prev.map((p) => (p.id === prevProject.id ? prevProject : p)));
          },
        },
        7000
      );
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حذف البند.',
      });
    }
  };

  const handleExportComplete = async (exportedAt: string) => {
    const meta = await defaultProjectRepository.recordBackupExport(exportedAt);
    setBackupMeta(meta);
    showToast({ tone: 'success', text: 'تم تصدير النسخة الاحتياطية الكاملة بنجاح.' });
  };

  const handleSnoozeBackup = async () => {
    const until = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const meta = await defaultProjectRepository.snoozeBackupReminder(until);
    setBackupMeta(meta);
  };

  const handleImportConfirm = async (
    result: ImportValidationResult,
    mode: 'merge' | 'replace'
  ) => {
    const snap = await defaultProjectRepository.restoreFullBackup({
      companyProfile: result.companyProfile,
      sequenceCounters: result.sequenceCounters,
      projects: result.projects,
      photos: result.photos,
      marketPriceCatalog: result.marketPriceCatalog ?? undefined,
      mode,
    });
    setCompanyProfile(snap.companyProfile);
    setSequenceCounters(snap.sequenceCounters);
    setBackupMeta(snap.backupMeta);
    setMarketPriceCatalog(ensureDefaultResources(snap.marketPriceCatalog));
    setProjects(snap.projects);
    setPhotos(snap.photos);
    navigateToRoute(
      { projectId: null, scopeId: null, sectionId: null, subsectionId: null },
      { replace: true, resetScroll: true }
    );
    showToast({
      tone: 'success',
      text: `تمت الاستعادة بنجاح: ${snap.projects.length} مناقصة، ${snap.photos.length} صورة.`,
    });
  };

  const handleConfirmClearAll = async () => {
    setClearAllConfirmOpen(false);
    try {
      await defaultProjectRepository.clearAllData();
      setCompanyProfile(null);
      setSequenceCounters({});
      setBackupMeta(EMPTY_BACKUP_META);
      setMarketPriceCatalog(buildDefaultMarketPriceCatalog());
      setProjects([]);
      setPhotos([]);
      navigateToRoute(
        { projectId: null, scopeId: null, sectionId: null, subsectionId: null },
        { replace: true, resetScroll: true }
      );
      setBackupOpen(false);
      showToast({ tone: 'info', text: 'تم مسح جميع البيانات المحلية من المتصفح.' });
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'تعذّر مسح البيانات المحلية.',
      });
    }
  };

  const handleConfirmDeleteAllPreview = async () => {
    setDeletePreviewConfirmOpen(false);
    const previewIds = projects.filter((p) => p.isPreview).map((p) => p.id);
    if (previewIds.length === 0) return;

    try {
      await defaultProjectRepository.deleteProjectsBatch(previewIds);
      await defaultProjectRepository.setPreviewSeedFlag(true);
      const previewSet = new Set(previewIds);
      setProjects((prev) => prev.filter((p) => !previewSet.has(p.id)));
      setPhotos((prev) => prev.filter((ph) => !previewSet.has(ph.projectId)));
      const meta = await defaultProjectRepository.getBackupMeta();
      setBackupMeta(meta);
      if (activeProjectId && previewSet.has(activeProjectId)) {
        navigateToRoute(
          { projectId: null, scopeId: null, sectionId: null, subsectionId: null },
          { replace: true, resetScroll: true }
        );
      }
      showToast({ tone: 'info', text: `تم حذف جميع مشاريع المعاينة (${previewIds.length}).` });
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حذف مشاريع المعاينة.',
      });
    }
  };

  const handleAddPreviewProjects = async () => {
    try {
      const previewList = buildPreviewProjects(new Date().getFullYear());
      const existingIds = new Set(projects.map((p) => p.id));
      const toAdd = previewList.filter((p) => !existingIds.has(p.id));
      if (toAdd.length === 0) return;
      for (const pv of toAdd) {
        await defaultProjectRepository.saveProject(pv);
      }
      await defaultProjectRepository.setPreviewSeedFlag(true);
      setProjects((prev) => [...toAdd, ...prev]);
      const meta = await defaultProjectRepository.getBackupMeta();
      setBackupMeta(meta);
      showToast({ tone: 'success', text: `تمت إضافة مشاريع المعاينة (${toAdd.length}).` });
    } catch (err) {
      showToast({
        tone: 'error',
        text: err instanceof Error ? err.message : 'تعذّرت إضافة مشاريع المعاينة.',
      });
    }
  };

  const openBoq = () => {
    savedScrollYRef.current = window.scrollY;
    setBoqOpen(true);
  };

  const closeBoq = () => {
    setBoqOpen(false);
    window.setTimeout(() => {
      window.scrollTo({ top: savedScrollYRef.current });
    }, 0);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F3F1] text-sm text-[#5C636B]">
        جارٍ تحميل بيانات المناقصات...
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F3F1] p-6">
        <div className="max-w-md rounded-2xl border border-[#E6C7C7] bg-[#FDF5F5] p-6 text-center text-[#7A2424]">
          <AlertTriangle className="mx-auto h-8 w-8 text-[#B43E3E]" />
          <h1 className="mt-3 text-base font-semibold">تعذّر فتح قاعدة البيانات المحلية</h1>
          <p className="mt-1.5 text-sm">{loadError}</p>
        </div>
      </div>
    );
  }

  const activeProgress = activeProject
    ? computeProjectProgress(
        activeProject.scopes,
        activeProject.items,
        activeProject.projectType
      )
    : null;
  const activeTotals = activeProject ? computeProjectTotals(activeProject) : null;
  const activeSubAlert = activeProject
    ? getSubmissionAlert(activeProject.submissionDate)
    : null;
  const activeMissing = activeProject ? computeProjectMissingItems(activeProject) : [];

  return (
    <div className="min-h-screen bg-[#F3F3F1] text-[#1F2328]">
      {/* Persistent Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#EBEBE8] bg-[#FEFEFC]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={goToProjectsHub}
              className="flex items-center gap-2.5 text-right cursor-pointer min-w-0"
            >
              {companyProfile?.logoDataUrl ? (
                <img
                  src={companyProfile.logoDataUrl}
                  alt="شعار الشركة"
                  className="h-8 w-8 shrink-0 rounded-lg border border-[#EBEBE8] object-contain bg-[#FEFEFC]"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF2F2] text-[#2F5D62]">
                  <ClipboardList className="h-4 w-4" />
                </div>
              )}
              <span className="truncate text-sm sm:text-base font-semibold text-[#1F2328]">
                حصر الكميات وتسعير المناقصات
              </span>
            </button>

            <nav className="hidden md:flex items-center gap-1 text-sm">
              <button
                type="button"
                onClick={goToProjectsHub}
                className={`rounded-lg px-3 py-1.5 font-medium transition-colors cursor-pointer ${
                  !activeProject
                    ? 'bg-[#F3F3F1] text-[#1F2328]'
                    : 'text-[#5C636B] hover:text-[#1F2328]'
                }`}
              >
                المشاريع
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileFirstRun(false);
                  setProfileModalOpen(true);
                }}
                className="rounded-lg px-3 py-1.5 font-medium text-[#5C636B] hover:text-[#1F2328] transition-colors cursor-pointer"
              >
                ملف الشركة
              </button>
              <button
                type="button"
                onClick={() => setPriceCatalogOpen(true)}
                className="rounded-lg px-3 py-1.5 font-medium text-[#5C636B] hover:text-[#1F2328] transition-colors cursor-pointer whitespace-nowrap"
              >
                دليل أسعار السوق
              </button>
              <button
                type="button"
                onClick={() => setBackupOpen(true)}
                className="relative rounded-lg px-3 py-1.5 font-medium text-[#5C636B] hover:text-[#1F2328] transition-colors cursor-pointer"
              >
                النسخ الاحتياطي
                {backupReminder.remind && (
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full bg-[#A86512]"
                    aria-label="تذكير بنسخة احتياطية"
                  />
                )}
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPriceCatalogOpen(true)}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#EBEBE8] text-[#5C636B] cursor-pointer"
              aria-label="دليل أسعار السوق"
            >
              <Tags className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileFirstRun(false);
                setProfileModalOpen(true);
              }}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#EBEBE8] text-[#5C636B] cursor-pointer"
              aria-label="ملف الشركة"
            >
              <Building2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setBackupOpen(true)}
              className="md:hidden relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#EBEBE8] text-[#5C636B] cursor-pointer"
              aria-label="النسخ الاحتياطي"
            >
              <ShieldCheck className="h-4 w-4" />
              {backupReminder.remind && (
                <span
                  className="absolute top-2 left-2 h-2 w-2 rounded-full bg-[#A86512]"
                  aria-label="تذكير بنسخة احتياطية"
                />
              )}
            </button>
            {activeProject ? (
              <button
                type="button"
                onClick={openBoq}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2F5D62] px-4 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] transition-colors cursor-pointer whitespace-nowrap"
              >
                <TableProperties className="h-4 w-4" />
                <span>جدول الكميات</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleOpenNewTender}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#2F5D62] px-4 text-sm font-medium text-[#FEFEFC] hover:bg-[#24494D] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>مناقصة جديدة</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main>
        {!activeProject ? (
          <ProjectsHub
            projects={projects}
            companyProfile={companyProfile}
            backupMeta={backupMeta}
            onOpenProject={openProject}
            onNewProject={handleOpenNewTender}
            onDeleteProject={(p) => setProjectToDelete(p)}
            onOpenCompanyProfile={() => {
              setProfileFirstRun(false);
              setProfileModalOpen(true);
            }}
            onOpenBackupModal={() => setBackupOpen(true)}
            onOpenPriceCatalog={() => setPriceCatalogOpen(true)}
            onSnoozeBackup={handleSnoozeBackup}
            onDeleteAllPreview={() => setDeletePreviewConfirmOpen(true)}
            onAddPreviewProjects={handleAddPreviewProjects}
          />
        ) : (
          <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-5 space-y-5">
            {!activeSectionId ? (
              <>
                {/* Main Surveying Overview (Cards Page — NO section sidebar) */}
                <div className="rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] p-5 shadow-soft">
                  <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C636B]">
                        <button
                          type="button"
                          onClick={goToProjectsHub}
                          className="inline-flex items-center gap-1 text-[#2F5D62] hover:underline cursor-pointer"
                        >
                          <ArrowRight className="h-3.5 w-3.5" />
                          المشاريع
                        </button>
                        <span>/</span>
                        <span
                          dir="ltr"
                          className="inline-block font-mono font-semibold text-[#2F5D62]"
                        >
                          {activeProject.reference}
                        </span>
                        <span>·</span>
                        <span>{PROJECT_TYPE_LABELS[activeProject.projectType]}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-xl font-semibold text-[#1F2328]">
                          {activeProject.name}
                        </h1>
                        <button
                          type="button"
                          onClick={() => handleOpenEditTender(activeProject, 'A')}
                          className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2.5 text-xs font-medium text-[#5C636B] hover:bg-[#F3F3F1] hover:text-[#1F2328] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          تعديل بيانات المناقصة
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#5C636B]">
                        <span>
                          النطاقات:{' '}
                          <strong className="text-[#1F2328]">
                            {Array.from(activeScopeIds)
                              .map((id) => SCOPE_LABELS[id])
                              .join(' · ')}
                          </strong>
                        </span>
                        {activeProject.inquiryDeadline && (
                          <span>
                            موعد الاستفسارات:{' '}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {activeProject.inquiryDeadline}
                            </span>
                          </span>
                        )}
                        {activeProject.siteVisitDate && (
                          <span>
                            زيارة الموقع:{' '}
                            <span dir="ltr" className="inline-block tabular-nums">
                              {activeProject.siteVisitDate}
                            </span>
                          </span>
                        )}
                        {activeTotals && (
                          <span>
                            الإجمالي:{' '}
                            <strong className="tabular-nums text-[#1F2328]">
                              {formatCurrency(activeTotals.grandTotal)}
                            </strong>
                          </span>
                        )}
                      </div>
                    </div>

                    {activeProgress && (
                      <ProgressRing progress={activeProgress} size={72} strokeWidth={6} showLegend />
                    )}
                  </div>

                  {/* Project markups & price freeze strip */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBE8] pt-3.5 text-xs">
                    {(() => {
                      const markups = getEffectiveMarkups(activeProject);
                      const sumPct = getTotalMarkupPercent(markups);
                      const isFrozen = Boolean(activeProject.priceFreeze?.frozen);
                      return (
                        <>
                          <div className="flex flex-wrap items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-[#5C636B]">
                              <span className="whitespace-nowrap">المصاريف غير المباشرة %</span>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                dir="ltr"
                                value={markups.indirectPercent}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  void handleUpdateProjectMarkups({
                                    indirectPercent: Number.isFinite(v) && v >= 0 ? v : 0,
                                  });
                                }}
                                className="w-16 min-h-[32px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-center font-mono text-xs text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[#5C636B]">
                              <span className="whitespace-nowrap">المخاطر %</span>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                dir="ltr"
                                value={markups.riskPercent}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  void handleUpdateProjectMarkups({
                                    riskPercent: Number.isFinite(v) && v >= 0 ? v : 0,
                                  });
                                }}
                                className="w-16 min-h-[32px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-center font-mono text-xs text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                              />
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-[#5C636B]">
                              <span className="whitespace-nowrap">الربح %</span>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                dir="ltr"
                                value={markups.profitPercent}
                                onChange={(e) => {
                                  const v = Number(e.target.value);
                                  void handleUpdateProjectMarkups({
                                    profitPercent: Number.isFinite(v) && v >= 0 ? v : 0,
                                  });
                                }}
                                className="w-16 min-h-[32px] rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-2 text-center font-mono text-xs text-[#1F2328] focus:border-[#2F5D62] focus:outline-none"
                              />
                            </label>
                            <span dir="ltr" className="font-mono text-[#788088] tabular-nums">
                              = {sumPct}%
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {isFrozen ? (
                              <>
                                <span className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#CFE0D8] bg-[#F4F9F6] px-2.5 font-medium text-[#1E4F3A]">
                                  <Lock className="h-3.5 w-3.5" />
                                  الأسعار مجمَّدة
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setUnfreezeConfirmOpen(true)}
                                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#D9D9D4] bg-[#FEFEFC] px-3 font-medium text-[#1F2328] hover:bg-[#F3F3F1] cursor-pointer"
                                >
                                  <Unlock className="h-3.5 w-3.5 text-[#5C636B]" />
                                  إلغاء التجميد
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void handleFreezeProjectPrices()}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#2F5D62] bg-[#EAF2F2] px-3 font-medium text-[#2F5D62] hover:bg-[#DCE9E9] cursor-pointer"
                              >
                                <Lock className="h-3.5 w-3.5" />
                                اعتماد العرض وتجميد الأسعار
                              </button>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* Alerts strip inside project */}
                  {((activeSubAlert && activeSubAlert.level !== 'none') ||
                    activeMissing.length > 0) && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBEBE8] pt-3.5 text-xs">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                        {activeSubAlert && activeSubAlert.level !== 'none' && (
                          <span
                            className={`inline-flex items-center gap-1.5 font-semibold ${
                              activeSubAlert.level === 'warning'
                                ? 'text-[#A86512]'
                                : 'text-[#B43E3E]'
                            }`}
                          >
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            {activeSubAlert.label}
                          </span>
                        )}
                        {activeMissing.length > 0 && (
                          <span className="text-[#5C636B]">
                            المعطيات الناقصة: {activeMissing.join('، ')}
                          </span>
                        )}
                      </div>
                      {activeMissing.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleOpenEditTender(activeProject, 'E')}
                          className="text-[#2F5D62] font-medium hover:underline cursor-pointer shrink-0"
                        >
                          استكمال البيانات
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <ProjectSectionsHub
                  project={activeProject}
                  activeScopeId={activeScopeId}
                  onSelectScope={(nextScope) => goToProjectCards(nextScope)}
                  onOpenSection={(scopeId, sectionId) => openSectionPage(scopeId, sectionId)}
                />
              </>
            ) : (
              <>
                {/* Main Section Page Navigation Bar: Back + Breadcrumb + Prev/Next */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EBEBE8] bg-[#FEFEFC] px-4 py-3 shadow-soft">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0 text-xs sm:text-sm">
                    <button
                      type="button"
                      onClick={() => goToProjectCards()}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs font-medium text-[#1F2328] hover:bg-[#F3F3F1] hover:border-[#2F5D62] transition-colors cursor-pointer shrink-0"
                    >
                      <ArrowRight className="h-3.5 w-3.5 text-[#2F5D62]" />
                      رجوع إلى الأقسام
                    </button>

                    <nav
                      aria-label="مسار التنقل"
                      className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C636B] min-w-0 pr-1"
                    >
                      <button
                        type="button"
                        onClick={() => goToProjectCards()}
                        className="hover:text-[#2F5D62] hover:underline transition-colors cursor-pointer truncate max-w-[200px]"
                      >
                        {activeProject.name}
                      </button>
                      <span aria-hidden="true">←</span>
                      <span className="font-medium text-[#1F2328]">
                        {activeSectionMeta?.title ?? activeSectionId}
                      </span>
                      {activeSubsectionMeta && (
                        <>
                          <span aria-hidden="true">←</span>
                          <span className="font-semibold text-[#2F5D62]">
                            {activeSubsectionMeta.title}
                          </span>
                        </>
                      )}
                    </nav>
                  </div>

                  {/* Previous / Next Main Section */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={!prevNextSections.prev}
                      onClick={() =>
                        prevNextSections.prev &&
                        openSectionPage(activeScopeId, prevNextSections.prev.id)
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs font-medium text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                      title={prevNextSections.prev?.title}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                      <span>القسم السابق</span>
                    </button>
                    <button
                      type="button"
                      disabled={!prevNextSections.next}
                      onClick={() =>
                        prevNextSections.next &&
                        openSectionPage(activeScopeId, prevNextSections.next.id)
                      }
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#D9D9D4] bg-[#FEFEFC] px-3 text-xs font-medium text-[#1F2328] hover:bg-[#F3F3F1] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                      title={prevNextSections.next?.title}
                    >
                      <span>القسم التالي</span>
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Unified Section Page: NO sidebar; fixed small subsection cards at top + items table below */}
                <SectionWorkspace
                  project={activeProject}
                  scopeId={activeScopeId}
                  sectionId={activeSectionId}
                  activeSubsectionId={activeSubsectionId}
                  onSelectSubsection={selectSubsection}
                  onToggleApplicable={handleToggleSectionApplicable}
                  onToggleSubsectionApplicable={handleToggleSubsectionApplicable}
                  onToggleItemApplicable={handleToggleItemApplicable}
                  onAddItem={(buildingId, subsectionId) => {
                    setItemDraftPrefill({
                      buildingId: buildingId ?? GENERAL_SITE_BUILDING_ID,
                      subsectionId,
                      isManual: true,
                    });
                    setItemModalAllowSectionChoice(false);
                    setEditingItem(null);
                    setItemModalOpen(true);
                  }}
                  onEditCatalogItem={(catalogItem, buildingId) => {
                    setItemDraftPrefill({
                      code: catalogItem.code,
                      description: catalogItem.title,
                      measurementType: catalogItem.measurementType,
                      unit: catalogItem.unit,
                      status: 'not_started',
                      subsectionId: catalogItem.subsectionId,
                      buildingId,
                      isManual: false,
                      catalogItemId: catalogItem.id,
                      groupKey: catalogItem.groupKey,
                    });
                    setItemModalAllowSectionChoice(false);
                    setEditingItem(null);
                    setItemModalOpen(true);
                  }}
                  onEditItem={(item) => {
                    setItemDraftPrefill(null);
                    setItemModalAllowSectionChoice(false);
                    setEditingItem(item);
                    setItemModalOpen(true);
                  }}
                  onDeleteItem={(item) => setItemToDelete(item)}
                  onUpdateItemNotes={handleUpdateItemNotes}
                  onUpdateCatalogItemNotes={handleUpdateCatalogItemNotes}
                  onOpenCalculator={(calculator, existingItem, buildingId) => {
                    setCalcModalState({ calculator, existingItem, buildingId });
                  }}
                />
              </>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <CompanyProfileModal
        open={profileModalOpen}
        initialProfile={companyProfile}
        isFirstRun={profileFirstRun}
        nextYearSeqPreview={nextYearSeqPreview}
        onClose={() => {
          setProfileModalOpen(false);
          setProfileFirstRun(false);
        }}
        onSave={handleSaveCompanyProfile}
      />

      <TenderWizardModal
        open={wizardOpen}
        initialProject={wizardInitialProject}
        initialPhotos={photos}
        initialStep={wizardInitialStep}
        companyProfile={companyProfile}
        nextYearSeqPreview={nextYearSeqPreview}
        onClose={() => setWizardOpen(false)}
        onSave={handleSaveTender}
      />

      <BoqItemFormModal
        open={itemModalOpen}
        projectId={activeProjectId ?? 'none'}
        projectType={activeProject?.projectType ?? 'villas'}
        scopeId={activeScopeId}
        sectionId={
          activeSectionId ??
          getSectionsForProject(activeScopeId, activeProject?.projectType ?? 'villas')[0]?.id ??
          'earthworks'
        }
        initialItem={editingItem}
        initialDraft={itemDraftPrefill}
        allProjectItems={activeProject?.items ?? []}
        activeScopeIds={activeScopeIds}
        buildings={activeProject?.buildings ?? []}
        allowSectionChoice={itemModalAllowSectionChoice}
        onClose={() => {
          setItemModalOpen(false);
          setItemDraftPrefill(null);
          setItemModalAllowSectionChoice(false);
        }}
        onSave={handleSaveBoqItem}
      />

      {activeProject && calcModalState && calcModalState.calculator.id === 'nbv_01_01_01' && (
        <Mobilization010101Modal
          open={Boolean(calcModalState)}
          project={activeProject}
          marketPriceCatalog={marketPriceCatalog}
          scopeId={activeScopeId}
          sectionId={
            activeSectionId ??
            getSectionsForProject(activeScopeId, activeProject.projectType)[0]?.id ??
            'site_prep_demolition'
          }
          buildingId={calcModalState.buildingId}
          existingItem={calcModalState.existingItem}
          hasNext={Boolean(
            getNextItemInSubsection(
              calcModalState.calculator.id,
              activeSectionId ??
                getSectionsForProject(activeScopeId, activeProject.projectType)[0]?.id ??
                'site_prep_demolition',
              calcModalState.calculator.subsectionId,
              activeProject,
              activeScopeId
            )
          )}
          onClose={() => setCalcModalState(null)}
          onAddTransportType={handleAddTransportType}
          onSave={handleSaveMobilization010101}
        />
      )}

      {activeProject && calcModalState && calcModalState.calculator.id !== 'nbv_01_01_01' && (
        <ItemCalculatorModal
          open={Boolean(calcModalState)}
          project={activeProject}
          scopeId={activeScopeId}
          sectionId={
            activeSectionId ??
            getSectionsForProject(activeScopeId, activeProject.projectType)[0]?.id ??
            'earthworks'
          }
          buildingId={calcModalState.buildingId}
          calculator={calcModalState.calculator}
          existingItem={calcModalState.existingItem}
          hasNext={Boolean(
            getNextItemInSubsection(
              calcModalState.calculator.id,
              activeSectionId ??
                getSectionsForProject(activeScopeId, activeProject.projectType)[0]?.id ??
                'earthworks',
              calcModalState.calculator.subsectionId,
              activeProject,
              activeScopeId
            )
          )}
          onClose={() => setCalcModalState(null)}
          onSave={handleSaveCalculatorItem}
        />
      )}

      <MarketPriceCatalogModal
        open={priceCatalogOpen}
        catalog={marketPriceCatalog}
        onClose={() => setPriceCatalogOpen(false)}
        onSave={handleSaveMarketPriceCatalog}
      />

      <BoqModal
        open={boqOpen}
        project={activeProject}
        companyProfile={companyProfile}
        onClose={closeBoq}
        onEditItem={(item) => {
          setItemDraftPrefill(null);
          setItemModalAllowSectionChoice(false);
          setEditingItem(item);
          setItemModalOpen(true);
        }}
        onAddManualItem={() => {
          setEditingItem(null);
          setItemDraftPrefill({ isManual: true });
          setItemModalAllowSectionChoice(true);
          setItemModalOpen(true);
        }}
        onUpdateItemNotes={handleUpdateItemNotes}
        onBulkUpdateItemStatus={handleBulkUpdateItemStatus}
      />

      <ImportExportModal
        open={backupOpen}
        projects={projects}
        photos={photos}
        companyProfile={companyProfile}
        sequenceCounters={sequenceCounters}
        marketPriceCatalog={marketPriceCatalog}
        backupMeta={backupMeta}
        onClose={() => setBackupOpen(false)}
        onExportComplete={handleExportComplete}
        onImportConfirm={handleImportConfirm}
        onRequestClearAll={() => setClearAllConfirmOpen(true)}
      />

      <ConfirmDialog
        open={Boolean(projectToDelete)}
        title="حذف المناقصة"
        message={`هل تريد حذف المناقصة «${projectToDelete?.name ?? ''}» وجميع بنودها وصورها؟ يمكنك التراجع مباشرة بعد الحذف.`}
        confirmLabel="حذف"
        destructive
        onConfirm={handleConfirmDeleteProject}
        onCancel={() => setProjectToDelete(null)}
      />

      <ConfirmDialog
        open={Boolean(itemToDelete)}
        title="حذف البند"
        message={`هل تريد حذف البند «${itemToDelete?.description ?? ''}»؟ يمكنك التراجع مباشرة بعد الحذف.`}
        confirmLabel="حذف"
        destructive
        onConfirm={handleConfirmDeleteItem}
        onCancel={() => setItemToDelete(null)}
      />

      <ConfirmDialog
        open={clearAllConfirmOpen}
        title="مسح جميع البيانات المحلية"
        message="سيتم حذف جميع المناقصات والصور وملف الشركة وعدّاد التسلسل من هذا المتصفح نهائياً. تأكد من تصدير نسخة احتياطية قبل المتابعة."
        confirmLabel="نعم، امسح الكل"
        destructive
        onConfirm={handleConfirmClearAll}
        onCancel={() => setClearAllConfirmOpen(false)}
      />

      <ConfirmDialog
        open={deletePreviewConfirmOpen}
        title="حذف مشاريع المعاينة"
        message={`سيتم حذف جميع مشاريع المعاينة (${projects.filter((p) => p.isPreview).length}) دفعة واحدة. لن تتأثر مشاريعك الحقيقية ولا عدّاد التسلسل.`}
        confirmLabel="حذف مشاريع المعاينة"
        destructive
        onConfirm={handleConfirmDeleteAllPreview}
        onCancel={() => setDeletePreviewConfirmOpen(false)}
      />

      <ConfirmDialog
        open={unfreezeConfirmOpen}
        title="إلغاء التجميد"
        message="هل تريد إلغاء تجميد أسعار هذا المشروع وإعادة ربطها بدليل أسعار السوق الحالي؟"
        confirmLabel="إلغاء التجميد"
        onConfirm={handleConfirmUnfreezeProjectPrices}
        onCancel={() => setUnfreezeConfirmOpen(false)}
      />

      <ToastBar toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
