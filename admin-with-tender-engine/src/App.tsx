import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Building2, Check, Cloud, Globe, LogOut, Plus, UserCheck } from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  COUNTRY_LIST,
  COUNTRY_PROFILES,
  formatCompactCurrency,
  type CountryCode,
} from './data/countries';
import {
  buildAuthorizedUsersForCountry,
  buildIdentityForCountry,
  buildStarterDataForCountry,
  type LocalWorkspaceState,
} from './data/starterData';
import {
  buildSectorAuthorityRequirements,
  buildStandardSkeletonTemplates,
} from './data/rateAnalysisEngine';
import {
  createAuthorizedUser,
  createClaim,
  createContract,
  createEmployee,
  createEquipment,
  createHseLog,
  createProject,
  createTender,
  createTransaction,
  deleteAuthorizedUser,
  deleteClaim,
  deleteContract,
  deleteEmployee,
  deleteEquipment,
  deleteHseLog,
  deleteProject,
  deleteTender,
  deleteTransaction,
  ensureWorkspaceDoc,
  saveCompanyIdentity,
  seedStarterWorkspace,
  subscribeCompanyIdentity,
  subscribeOwnerCollection,
  updateAuthorizedUser,
  updateClaimStatus,
  updateContractStatus,
  updateEmployeeAttendance,
  updateEmployeeSystemAccess,
  updateEquipmentStatus,
  updateHseLogStatus,
  updateProjectChangeOrderImpact,
  updateProjectProgress,
  updateTender,
  updateTenderStage,
  updateWorkspaceCountry,
  updateWorkspaceName,
} from './services/erpService';
import {
  ROLE_LABELS,
  isExternalPortalRole,
  resolveUserPermissions,
  type AuditCategory,
  type AuditSeverity,
  type AuthorizedUser,
  type Claim,
  type CompanyIdentity,
  type CompanySubTab,
  type Contract,
  type Employee,
  type Equipment,
  type HseLog,
  type PillarKey,
  type Project,
  type StaffMonitorEntry,
  type Tender,
  type TenderStage,
  type Transaction,
} from './types/erp';
import {
  changeOwnPasscode,
  deleteServerAuthUser,
  fetchServerAuthUsers,
  grantEmployeeAccess,
  revokeEmployeeAccess,
  toggleEmployeeAccess,
  upsertServerAuthUser,
  type AuthSessionResponse,
  type PublicAuthUser,
} from './services/authService';
import {
  createExternalPortalAccount,
  createSubcontractorByStaff,
  createSubcontractorTender,
  decideApprovalRequest,
  deleteSubcontractorByGm,
  evaluateSubcontractor,
  fetchPortalSummary,
  issueSubcontractorNotice,
  recommendSubcontractorBid,
  recordOperationalAudit,
  resolveSubcontractorNotice,
  respondSubcontractorNotice,
  reviewOrPaySubcontractorClaim,
  submitOrAnswerInquiry,
  submitSubcontractorBid,
  submitSubcontractorClaim,
  updateSubcontractorStatusByGm,
  type CompanyPortalSummary,
  type PortalSummary,
  type SubcontractorPortalSummary,
} from './services/portalService';
import {
  actOnPurchaseOrder,
  amendDailySiteReport,
  copyTenderBoqToProject,
  createChangeOrder,
  createExternalParty,
  createHandoverRequest,
  decideHandoverRequest,
  deleteBoqItem,
  deleteRateTemplate,
  fetchOpsState,
  initAuthorityChecklist,
  issueInventoryStock,
  saveOwnerTargets,
  saveTenderEvaluation,
  saveTenderProfile,
  seedRateLibrarySkeleton,
  submitClientObservation,
  submitDailySiteReport,
  submitPurchaseRequest,
  upsertAuthorityItem,
  upsertBoqBatch,
  upsertBoqItem,
  upsertInventoryItem,
  upsertRateTemplate,
  type OpsWorkspaceState,
} from './services/opsService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { PillarDeck } from './components/PillarDeck';
import { DashboardPanel } from './components/DashboardPanel';
import { CompanyPanel } from './components/CompanyPanel';
import { TendersPanel } from './components/TendersPanel';
import { ProjectsPanel } from './components/ProjectsPanel';
import { QuickActionModal, type ModalEntityType } from './components/QuickActionModal';
import { SubcontractorPortalView } from './components/SubcontractorPortalView';
import { ExternalPortalView } from './components/ExternalPortalView';
import { BoqWorkspaceModal } from './components/BoqWorkspaceModal';
import { ProjectDossierDrawer } from './components/ProjectDossierDrawer';
import type { LetterPreset, UserCredentialPayload } from './components/IdentityAndUsersPanel';

const LOCAL_STORAGE_KEY = 'corvex_local_workspace_v2';
const COUNTRY_STORAGE_KEY = 'corvex_country_code_v1';

const PILLAR_STAGE_META: Record<
  PillarKey,
  {
    eyebrow: string;
    title: string;
    badge: (counts: {
      tenders: number;
      projects: number;
      companyTabs: number;
      countryName: string;
    }) => string;
  }
> = {
  dashboard: {
    eyebrow: 'المحور 01 — المؤشرات التنفيذية المباشرة',
    title: 'لوحة القيادة التنفيذية',
    badge: ({ countryName }) => `معايير ${countryName}`,
  },
  company: {
    eyebrow: 'المحور 02 — الموارد والهيكلة المؤسسية',
    title: 'إدارة الشركة والهوية والصلاحيات',
    badge: ({ companyTabs }) => `${companyTabs} أقسام متاحة حسب صلاحيتك`,
  },
  tenders: {
    eyebrow: 'المحور 03 — دورة العطاءات والتسعير',
    title: 'إدارة المناقصات والترسية',
    badge: ({ tenders }) => `${tenders} مناقصات قيد المتابعة`,
  },
  projects: {
    eyebrow: 'المحور 04 — المواقع والتنفيذ الهندسي',
    title: 'محفظة المشاريع والمستخلصات',
    badge: ({ projects }) => `${projects} مواقع عمل نشطة`,
  },
};

function loadInitialCountry(): CountryCode {
  try {
    const saved = localStorage.getItem(COUNTRY_STORAGE_KEY) as CountryCode | null;
    if (saved && saved in COUNTRY_PROFILES) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return 'SA';
}

function loadLocalWorkspace(countryCode: CountryCode): LocalWorkspaceState {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspaceState>;
      if (Array.isArray(parsed.projects) && Array.isArray(parsed.tenders)) {
        const fallback = buildStarterDataForCountry(countryCode);
        return {
          identity: parsed.identity ?? fallback.identity,
          authorizedUsers:
            Array.isArray(parsed.authorizedUsers) && parsed.authorizedUsers.length > 0
              ? parsed.authorizedUsers
              : fallback.authorizedUsers,
          projects: parsed.projects,
          tenders: parsed.tenders,
          claims: parsed.claims ?? fallback.claims,
          employees: parsed.employees ?? fallback.employees,
          equipment: parsed.equipment ?? fallback.equipment,
          contracts: parsed.contracts ?? fallback.contracts,
          transactions: parsed.transactions ?? fallback.transactions,
          hseLogs: parsed.hseLogs ?? fallback.hseLogs,
        };
      }
    }
  } catch {
    // Fallback to starter data for country
  }
  return buildStarterDataForCountry(countryCode);
}

function makeLocalId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Employee & partner login session kept strictly in memory (never localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [sessionUser, setSessionUser] = useState<PublicAuthUser | null>(null);
  const [portalSummary, setPortalSummary] = useState<PortalSummary | null>(null);
  const [opsState, setOpsState] = useState<OpsWorkspaceState | null>(null);
  const didAutoSeedRateSkeletonRef = useRef(false);

  const [countryCode, setCountryCode] = useState<CountryCode>(() => loadInitialCountry());
  const [activePillar, setActivePillar] = useState<PillarKey>('dashboard');
  const [requestedCompanyTab, setRequestedCompanyTab] = useState<CompanySubTab | null>(null);
  const [letterPreset, setLetterPreset] = useState<LetterPreset | null>(null);

  const [localData, setLocalData] = useState<LocalWorkspaceState>(() =>
    loadLocalWorkspace(loadInitialCountry())
  );

  // Cloud Firestore states (active when signed in)
  const [cloudIdentity, setCloudIdentity] = useState<CompanyIdentity | null>(null);
  const [cloudAuthorizedUsers, setCloudAuthorizedUsers] = useState<AuthorizedUser[]>([]);
  const [cloudProjects, setCloudProjects] = useState<Project[]>([]);
  const [cloudTenders, setCloudTenders] = useState<Tender[]>([]);
  const [cloudClaims, setCloudClaims] = useState<Claim[]>([]);
  const [cloudEmployees, setCloudEmployees] = useState<Employee[]>([]);
  const [cloudEquipment, setCloudEquipment] = useState<Equipment[]>([]);
  const [cloudContracts, setCloudContracts] = useState<Contract[]>([]);
  const [cloudTransactions, setCloudTransactions] = useState<Transaction[]>([]);
  const [cloudHseLogs, setCloudHseLogs] = useState<HseLog[]>([]);
  const [cloudLoaded, setCloudLoaded] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<ModalEntityType>('tender');
  const [editingTender, setEditingTender] = useState<Tender | null>(null);
  const [boqTender, setBoqTender] = useState<Tender | null>(null);
  const [dossierProjectId, setDossierProjectId] = useState<string | null>(null);
  const [toast, setToast] = useState<string>('');

  const country = COUNTRY_PROFILES[countryCode];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 3200);
  };

  useEffect(() => {
    try {
      localStorage.setItem(COUNTRY_STORAGE_KEY, countryCode);
    } catch {
      // Ignore storage errors
    }
  }, [countryCode]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(localData));
    } catch {
      // Ignore storage errors
    }
  }, [localData]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;
  const isCloudMode = Boolean(authReady && uid);

  useEffect(() => {
    if (!authReady || !uid) {
      setCloudLoaded(false);
      setCloudIdentity(null);
      setCloudAuthorizedUsers([]);
      return;
    }

    void ensureWorkspaceDoc(uid, countryCode).then(async (ws) => {
      if (ws.countryCode && ws.countryCode in COUNTRY_PROFILES) {
        setCountryCode(ws.countryCode);
      }
      if (!ws.seeded) {
        await seedStarterWorkspace(uid, ws.countryCode ?? countryCode);
      }
    });

    const unsubs = [
      subscribeCompanyIdentity(uid, setCloudIdentity),
      subscribeOwnerCollection<AuthorizedUser>('authorizedUsers', uid, setCloudAuthorizedUsers),
      subscribeOwnerCollection<Project>('projects', uid, (items) => {
        setCloudProjects(items);
        setCloudLoaded(true);
      }),
      subscribeOwnerCollection<Tender>('tenders', uid, setCloudTenders),
      subscribeOwnerCollection<Claim>('claims', uid, setCloudClaims),
      subscribeOwnerCollection<Employee>('employees', uid, setCloudEmployees),
      subscribeOwnerCollection<Equipment>('equipment', uid, setCloudEquipment),
      subscribeOwnerCollection<Contract>('contracts', uid, setCloudContracts),
      subscribeOwnerCollection<Transaction>('transactions', uid, setCloudTransactions),
      subscribeOwnerCollection<HseLog>('hseLogs', uid, setCloudHseLogs),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid]);

  const identity =
    isCloudMode && cloudIdentity ? cloudIdentity : localData.identity ?? buildIdentityForCountry(countryCode);
  const rawAuthorizedUsers =
    isCloudMode && cloudAuthorizedUsers.length > 0
      ? cloudAuthorizedUsers
      : localData.authorizedUsers.length > 0
        ? localData.authorizedUsers
        : buildAuthorizedUsersForCountry(countryCode);

  const matchedSessionProfile = sessionUser
    ? rawAuthorizedUsers.find(
        (u) => u.id === sessionUser.id || (sessionUser.username && u.username === sessionUser.username)
      )
    : undefined;

  // Bind activeUser strictly to the server-authenticated employee session
  const activeUser: AuthorizedUser = sessionUser
    ? {
        id: sessionUser.id,
        ownerId: matchedSessionProfile?.ownerId ?? (uid || 'local'),
        username: sessionUser.username,
        name: sessionUser.name,
        jobTitle: sessionUser.jobTitle,
        role: sessionUser.role,
        approvalLimit: sessionUser.approvalLimit,
        canStampOfficial: sessionUser.canStampOfficial,
        signatureStyle: matchedSessionProfile?.signatureStyle ?? 'drawn',
        signatureData:
          matchedSessionProfile?.signatureData ??
          'M24,62 C44,24 62,74 88,36 C106,18 118,58 148,44 C172,34 196,52 224,40',
        active: sessionUser.active,
        customAllowedPillars: sessionUser.customAllowedPillars ?? matchedSessionProfile?.customAllowedPillars,
        customAllowedCompanyTabs:
          sessionUser.customAllowedCompanyTabs ?? matchedSessionProfile?.customAllowedCompanyTabs,
        customAllowedProjectTabs:
          sessionUser.customAllowedProjectTabs ?? matchedSessionProfile?.customAllowedProjectTabs,
        expiresAt: sessionUser.expiresAt ?? matchedSessionProfile?.expiresAt,
        assignedProjectIds: sessionUser.assignedProjectIds ?? matchedSessionProfile?.assignedProjectIds,
        assignedProjectNames:
          sessionUser.assignedProjectNames ?? matchedSessionProfile?.assignedProjectNames,
      }
    : rawAuthorizedUsers[0];

  const permissions = resolveUserPermissions(activeUser);
  const visibleAuthorizedUsers = permissions.canManageUsers ? rawAuthorizedUsers : [activeUser];
  const allowedPillarsKey = permissions.allowedPillars.join(',');

  // Enforce RBAC visibility on active pillar when authenticated role or custom pillars change
  useEffect(() => {
    if (!sessionUser || isExternalPortalRole(sessionUser.role)) return;
    if (!permissions.allowedPillars.includes(activePillar)) {
      setActivePillar(permissions.allowedPillars[0] ?? 'projects');
    }
  }, [sessionUser?.id, sessionUser?.role, allowedPillarsKey, activePillar]);

  const handleSelectCountry = async (nextCode: CountryCode) => {
    setCountryCode(nextCode);
    const nextCountry = COUNTRY_PROFILES[nextCode];

    if (isCloudMode && uid) {
      await updateWorkspaceCountry(uid, nextCode);
    } else {
      const freshStarter = buildStarterDataForCountry(nextCode);
      setLocalData((prev) => {
        const isUserCustom = (id: string) => !id.includes('_seed_');
        return {
          identity:
            prev.identity && prev.identity.id !== 'local_identity'
              ? prev.identity
              : freshStarter.identity,
          authorizedUsers: [
            ...prev.authorizedUsers.filter((x) => isUserCustom(x.id)),
            ...freshStarter.authorizedUsers,
          ],
          projects: [...prev.projects.filter((x) => isUserCustom(x.id)), ...freshStarter.projects],
          tenders: [...prev.tenders.filter((x) => isUserCustom(x.id)), ...freshStarter.tenders],
          claims: [...prev.claims.filter((x) => isUserCustom(x.id)), ...freshStarter.claims],
          employees: [...prev.employees.filter((x) => isUserCustom(x.id)), ...freshStarter.employees],
          equipment: [...prev.equipment.filter((x) => isUserCustom(x.id)), ...freshStarter.equipment],
          contracts: [...prev.contracts.filter((x) => isUserCustom(x.id)), ...freshStarter.contracts],
          transactions: [...prev.transactions.filter((x) => isUserCustom(x.id)), ...freshStarter.transactions],
          hseLogs: [...prev.hseLogs.filter((x) => isUserCustom(x.id)), ...freshStarter.hseLogs],
        };
      });
    }

    showToast(`تم تفعيل معايير ${nextCountry.name} (${nextCountry.currencyName} · ضريبة ${nextCountry.vatRate}%)`);
  };

  const projects = isCloudMode && cloudLoaded ? cloudProjects : localData.projects;
  const tenders = isCloudMode && cloudLoaded ? cloudTenders : localData.tenders;
  const claims = isCloudMode && cloudLoaded ? cloudClaims : localData.claims;
  const employees = isCloudMode && cloudLoaded ? cloudEmployees : localData.employees;
  const equipment = isCloudMode && cloudLoaded ? cloudEquipment : localData.equipment;
  const contracts = isCloudMode && cloudLoaded ? cloudContracts : localData.contracts;
  const transactions = isCloudMode && cloudLoaded ? cloudTransactions : localData.transactions;
  const hseLogs = isCloudMode && cloudLoaded ? cloudHseLogs : localData.hseLogs;

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('تم تفعيل المزامنة السحابية لحسابك.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر تفعيل المزامنة السحابية.');
    }
  };

  const handleCloudSignOut = async () => {
    await signOut(auth);
    showToast('تم التحويل إلى التخزين المحلي.');
  };

  const refreshPortalSummary = async (tokenOverride?: string) => {
    const activeTok = tokenOverride ?? authToken;
    if (!activeTok) return;
    try {
      const summary = await fetchPortalSummary(activeTok);
      setPortalSummary(summary);
    } catch {
      // Ignore transient portal refresh errors
    }
  };

  const refreshOpsState = async (tokenOverride?: string) => {
    const activeTok = tokenOverride ?? authToken;
    if (!activeTok) return;
    try {
      let nextOps = await fetchOpsState(activeTok);
      if (
        nextOps.rateLibrary.length === 0 &&
        !didAutoSeedRateSkeletonRef.current &&
        (nextOps.role === 'general_manager' || nextOps.role === 'tenders_director')
      ) {
        didAutoSeedRateSkeletonRef.current = true;
        try {
          const seeded = await seedRateLibrarySkeleton(
            activeTok,
            buildStandardSkeletonTemplates(),
            false
          );
          nextOps = { ...nextOps, rateLibrary: seeded.rateLibrary };
        } catch {
          // Allow manual seeding if skipped
        }
      }
      setOpsState(nextOps);
    } catch {
      // Ignore transient operations state refresh errors
    }
  };

  const emitAudit = (
    category: AuditCategory,
    action: string,
    details: string,
    severity: AuditSeverity = 'info'
  ) => {
    if (!authToken || !sessionUser || isExternalPortalRole(sessionUser.role)) return;
    void recordOperationalAudit(authToken, { category, severity, action, details }).then(() => {
      if (sessionUser.role === 'general_manager') {
        void refreshPortalSummary(authToken);
      }
    });
  };

  const handleEmployeeAuthenticated = async (session: AuthSessionResponse) => {
    setAuthToken(session.token);
    setSessionUser(session.user);
    if (!isExternalPortalRole(session.user.role)) {
      const allowed = resolveUserPermissions(session.user).allowedPillars;
      setActivePillar(allowed[0] ?? 'projects');

      try {
        const serverUsers = await fetchServerAuthUsers(session.token);
        setLocalData((prev) => {
          const merged = [...prev.authorizedUsers];
          for (const su of serverUsers) {
            const idx = merged.findIndex((m) => m.id === su.id);
            if (idx >= 0) {
              merged[idx] = {
                ...merged[idx],
                username: su.username,
                name: su.name,
                jobTitle: su.jobTitle,
                role: su.role,
                approvalLimit: su.approvalLimit,
                canStampOfficial: su.canStampOfficial,
                active: su.active,
                customAllowedPillars: su.customAllowedPillars,
                customAllowedCompanyTabs: su.customAllowedCompanyTabs,
                customAllowedProjectTabs: su.customAllowedProjectTabs,
                expiresAt: su.expiresAt,
                assignedProjectIds: su.assignedProjectIds,
                assignedProjectNames: su.assignedProjectNames,
              };
            } else {
              merged.unshift({
                id: su.id,
                ownerId: 'local',
                username: su.username,
                name: su.name,
                jobTitle: su.jobTitle,
                role: su.role,
                approvalLimit: su.approvalLimit,
                canStampOfficial: su.canStampOfficial,
                signatureStyle: 'drawn',
                signatureData: 'M24,62 C44,24 62,74 88,36 C106,18 118,58 148,44 C172,34 196,52 224,40',
                active: su.active,
                customAllowedPillars: su.customAllowedPillars,
                customAllowedCompanyTabs: su.customAllowedCompanyTabs,
                customAllowedProjectTabs: su.customAllowedProjectTabs,
                expiresAt: su.expiresAt,
                assignedProjectIds: su.assignedProjectIds,
                assignedProjectNames: su.assignedProjectNames,
              });
            }
          }
          return { ...prev, authorizedUsers: merged };
        });
      } catch {
        // Keep local/cloud profile state if list sync fails
      }
    }

    await Promise.all([refreshPortalSummary(session.token), refreshOpsState(session.token)]);
    showToast(`مرحباً ${session.user.name} — تم ربط صلاحيات: ${ROLE_LABELS[session.user.role]}`);
  };

  const handleEmployeeLogout = () => {
    setAuthToken(null);
    setSessionUser(null);
    setPortalSummary(null);
    setOpsState(null);
    setBoqTender(null);
    setDossierProjectId(null);
    setRequestedCompanyTab(null);
    setLetterPreset(null);
    setModalOpen(false);
    showToast('تم تسجيل الخروج من منصة كورفيكس.');
  };

  const allowedModalTabs: ModalEntityType[] = [];
  if (permissions.canManageTenders) allowedModalTabs.push('tender');
  if (permissions.canManageProjects) allowedModalTabs.push('project');
  if (permissions.canApproveClaims || permissions.canManageProjects) allowedModalTabs.push('claim');
  if (permissions.canManageFinance) allowedModalTabs.push('transaction');
  if (permissions.canManageHrFleet) allowedModalTabs.push('employee', 'equipment');
  if (permissions.canManageContracts) allowedModalTabs.push('contract');
  if (permissions.canManageHse) allowedModalTabs.push('hse');

  const openModal = (tab: ModalEntityType) => {
    if (allowedModalTabs.length === 0) {
      showToast('صلاحية حسابك مخصصة للعرض والتقارير فقط.');
      return;
    }
    setEditingTender(null);
    setModalTab(allowedModalTabs.includes(tab) ? tab : allowedModalTabs[0]);
    setModalOpen(true);
  };

  const handlePrintLetterPreset = (preset: LetterPreset) => {
    setLetterPreset(preset);
    setRequestedCompanyTab('identity');
    setActivePillar('company');
  };

  const handleConvertToProject = async (tender: Tender) => {
    const newProjInput = {
      code: tender.code.replace('TND', 'PRJ'),
      name: tender.title,
      client: tender.client,
      managerName: 'م. قيد التعيين',
      location: country.cities[0],
      contractValue: tender.value,
      spentValue: 0,
      progress: 0,
      scheduleDeltaDays: 0,
      status: 'active' as const,
      hseDays: 1,
      workersCount: 25,
      milestoneNote: `مشروع جديد وفق ${country.buildingCode}`,
    };
    let createdProjectId: string;
    if (isCloudMode) {
      createdProjectId = await createProject(newProjInput);
    } else {
      createdProjectId = makeLocalId('prj');
      setLocalData((prev) => ({
        ...prev,
        projects: [
          { id: createdProjectId, ownerId: 'local', projectType: 'full_contract', ...newProjInput },
          ...prev.projects,
        ],
      }));
    }

    let transferredBoq = 0;
    let transferredAuth = 0;
    const hasTenderBoq = (opsState?.boqItems ?? []).some((b) => b.tenderId === tender.id);
    const hasTenderAuth = (opsState?.authorityChecklists ?? []).some((a) => a.tenderId === tender.id);
    const hasTenderSector = Boolean(
      opsState?.sectorAssignments?.[tender.id] || opsState?.tenderProfiles?.[tender.id]
    );
    if (authToken && (hasTenderBoq || hasTenderAuth || hasTenderSector)) {
      try {
        const res = await copyTenderBoqToProject(authToken, tender.id, createdProjectId);
        transferredBoq = res.copiedCount;
        transferredAuth = res.copiedAuthorityCount ?? 0;
        await refreshOpsState();
      } catch {
        // Non-blocking BOQ/authority transfer
      }
    }

    if (permissions.allowedPillars.includes('projects')) {
      setActivePillar('projects');
    }
    emitAudit(
      'projects_exec',
      'تحويل مناقصة فائزة إلى مشروع نشط',
      `${tender.code} · ${tender.title}${transferredBoq > 0 ? ` (نُقل ${transferredBoq} بند BOQ و${transferredAuth} اشتراطات جهات)` : ''}`
    );
    showToast(
      transferredBoq > 0 || transferredAuth > 0
        ? `تم تحويل "${tender.title}" إلى مشروع نشط وترحيل ${transferredBoq} بند BOQ و${transferredAuth} متطلب جهات حكومية.`
        : `تم تحويل "${tender.title}" إلى مشروع نشط.`
    );
  };

  const totalInflows = transactions.filter((t) => t.kind === 'inflow').reduce((s, t) => s + t.amount, 0);
  const totalOutflows = transactions.filter((t) => t.kind === 'outflow').reduce((s, t) => s + t.amount, 0);
  const availableCash = totalInflows - totalOutflows;
  const totalContractsVal = projects.reduce((s, p) => s + p.contractValue, 0);
  const activeTendersVal = tenders.filter((t) => t.stage !== 'awarded').reduce((s, t) => s + t.value, 0);
  const canViewFinance = activeUser.role === 'general_manager' || permissions.canManageFinance;

  const stageMeta = PILLAR_STAGE_META[activePillar];

  if (!authToken || !sessionUser) {
    return (
      <AuthScreen
        countryCode={countryCode}
        onSelectCountry={(code) => void handleSelectCountry(code)}
        onAuthenticated={(session) => void handleEmployeeAuthenticated(session)}
      />
    );
  }

  // Strictly isolated view for authenticated Subcontractors
  if (sessionUser.role === 'subcontractor') {
    const subPortal =
      portalSummary?.role === 'subcontractor' ? (portalSummary as SubcontractorPortalSummary) : null;
    return (
      <div className="min-h-screen flex flex-col bg-travertine text-ink-dark">
        <header className="px-4 md:px-8 pt-6 pb-4 w-full flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-pine text-ivory-card flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-headline text-2xl font-bold text-ink-dark">منصة كورفيكس</h1>
              <p className="text-[13px] text-ink-mid">نظام إدارة شركات المقاولات المتكامل</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-2 bg-pine-tint border border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-pine">
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>مقاول باطن: {sessionUser.name}</span>
            </div>

            <label className="inline-flex items-center gap-2 bg-ivory-card border border-sand-border hover:border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-ink-dark">
              <Globe className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
              <select
                aria-label="اختيار الدولة والمعايير"
                value={countryCode}
                onChange={(e) => void handleSelectCountry(e.target.value as CountryCode)}
                className="bg-transparent border-0 p-0 text-xs font-semibold text-ink-dark focus:ring-0 cursor-pointer"
              >
                {COUNTRY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.currencySymbol})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleEmployeeLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory-card border border-sand-border text-xs font-semibold text-terracotta hover:border-terracotta whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 md:px-8 pb-10">
          <SubcontractorPortalView
            country={country}
            portal={subPortal}
            onSubmitBid={async (input) => {
              await submitSubcontractorBid(authToken, input);
              await refreshPortalSummary();
              showToast('تم إرسال عرضكم الفني والمالي إلى منصة الشركة بنجاح.');
            }}
            onSubmitInquiry={async (tenderId, question) => {
              await submitOrAnswerInquiry(authToken, { tenderId, question });
              await refreshPortalSummary();
              showToast('تم إرسال استفساركم لإدارة المناقصات بنجاح.');
            }}
            onSubmitClaim={async (input) => {
              await submitSubcontractorClaim(authToken, input);
              await refreshPortalSummary();
              showToast('تم رفع المستخلص الإلكتروني وإرساله للمراجعة والاعتماد.');
            }}
            onRespondNotice={async (noticeId, responseNote) => {
              await respondSubcontractorNotice(authToken, noticeId, responseNote);
              await refreshPortalSummary();
              showToast('تم تسجيل ردكم الرسمي على الإنذار بنجاح.');
            }}
          />
        </main>

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 left-5 z-50 bg-pine text-ivory-card px-4 py-2.5 rounded-xl border border-pine-hover flex items-center gap-2 text-sm font-semibold"
          >
            <Check className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  // Strictly isolated view for Client / Consultant / Supplier portals
  if (
    sessionUser.role === 'client' ||
    sessionUser.role === 'consultant' ||
    sessionUser.role === 'supplier'
  ) {
    return (
      <div className="min-h-screen flex flex-col bg-travertine text-ink-dark">
        <header className="px-4 md:px-8 pt-6 pb-4 w-full flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-pine text-ivory-card flex items-center justify-center shrink-0">
              <Building2 className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <h1 className="font-headline text-2xl font-bold text-ink-dark">منصة كورفيكس</h1>
              <p className="text-[13px] text-ink-mid">بوابة الشركاء الخارجيين المعزولة</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex items-center gap-2 bg-pine-tint border border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-pine">
              <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {ROLE_LABELS[sessionUser.role]}: {sessionUser.name}
              </span>
            </div>

            <label className="inline-flex items-center gap-2 bg-ivory-card border border-sand-border hover:border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-ink-dark">
              <Globe className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
              <select
                aria-label="اختيار الدولة والمعايير"
                value={countryCode}
                onChange={(e) => void handleSelectCountry(e.target.value as CountryCode)}
                className="bg-transparent border-0 p-0 text-xs font-semibold text-ink-dark focus:ring-0 cursor-pointer"
              >
                {COUNTRY_LIST.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.currencySymbol})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={handleEmployeeLogout}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory-card border border-sand-border text-xs font-semibold text-terracotta hover:border-terracotta whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full px-4 md:px-8 pb-10">
          <ExternalPortalView
            country={country}
            sessionUser={sessionUser}
            projects={projects}
            claims={claims}
            dailyReports={opsState?.dailyReports ?? []}
            boqItems={opsState?.boqItems ?? []}
            handoverRequests={opsState?.handoverRequests ?? []}
            purchaseOrders={opsState?.purchaseOrders ?? []}
            onSubmitClientNote={async (projectName, note) => {
              await submitClientObservation(authToken, projectName, note);
              showToast('تم إرسال ملاحظة المالك لإدارة المشاريع والقيادة بنجاح.');
            }}
            onConsultantDecideHandover={async (handoverId, decision, consultantNotes, warrantyMonths) => {
              await decideHandoverRequest(authToken, handoverId, {
                decision,
                consultantNotes,
                warrantyMonths,
              });
              await refreshOpsState();
              showToast('تم اعتماد قرار الاستشاري وإبلاغ فريق التنفيذ.');
            }}
            onSupplierAction={async (poId, action, quotedAmount, deliveryDate, notes) => {
              await actOnPurchaseOrder(authToken, poId, {
                action,
                quotedAmount,
                deliveryDate,
                notes,
              });
              await refreshOpsState();
              showToast(
                action === 'quote'
                  ? 'تم إرسال عرض السعر إلى إدارة المشتريات.'
                  : 'تم تحديث حالة الشحن والتوريد على أمر الشراء.'
              );
            }}
          />
        </main>

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 left-5 z-50 bg-pine text-ivory-card px-4 py-2.5 rounded-xl border border-pine-hover flex items-center gap-2 text-sm font-semibold"
          >
            <Check className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}
      </div>
    );
  }

  const companyPortal =
    portalSummary && !isExternalPortalRole(portalSummary.role)
      ? (portalSummary as CompanyPortalSummary)
      : null;
  const companyApprovals = companyPortal?.approvals ?? [];
  const pendingApprovalsCount = companyApprovals.filter((a) => a.status === 'pending').length;
  const earlyWarningsCount =
    projects.filter((p) => p.status === 'delayed' || p.scheduleDeltaDays > 0).length +
    hseLogs.filter((h) => h.status !== 'pass').length +
    (opsState?.inventoryItems.filter((i) => i.quantity <= i.minThreshold).length ?? 0) +
    (companyPortal?.notices.filter((n) => n.status !== 'resolved').length ?? 0) +
    (activeUser.role === 'general_manager'
      ? (companyPortal?.staffAccounts?.filter((a) => (a.failedAttempts ?? 0) > 0).length ?? 0)
      : 0);

  return (
    <div className="min-h-screen flex flex-col bg-travertine text-ink-dark print:bg-white">
      {/* Top Editorial Command Header */}
      <header className="print:hidden px-4 md:px-8 pt-6 pb-4 w-full flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-pine text-ivory-card flex items-center justify-center shrink-0">
            <Building2 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <h1 className="font-headline text-2xl font-bold text-ink-dark">منصة كورفيكس</h1>
            <p className="text-[13px] text-ink-mid">نظام إدارة شركات المقاولات المتكامل</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Authenticated Employee Role Badge */}
          <div className="inline-flex items-center gap-2 bg-pine-tint border border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-pine">
            <UserCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {activeUser.name} · {ROLE_LABELS[activeUser.role]}
            </span>
          </div>

          {/* Country Selector (GCC + Sudan) */}
          <label className="inline-flex items-center gap-2 bg-ivory-card border border-sand-border hover:border-pine rounded-full px-3.5 py-2 text-xs font-semibold text-ink-dark">
            <Globe className="w-3.5 h-3.5 text-pine shrink-0" aria-hidden="true" />
            <span className="sr-only">اختيار الدولة</span>
            <select
              aria-label="اختيار الدولة والمعايير"
              value={countryCode}
              onChange={(e) => void handleSelectCountry(e.target.value as CountryCode)}
              className="bg-transparent border-0 p-0 text-xs font-semibold text-ink-dark focus:ring-0 cursor-pointer"
            >
              {COUNTRY_LIST.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.currencySymbol})
                </option>
              ))}
            </select>
          </label>

          <div className="hidden xl:flex items-center gap-4 bg-ivory-card border border-sand-border rounded-full px-5 py-2">
            {(canViewFinance || permissions.canManageContracts) && (
              <>
                <span className="text-xs font-semibold text-ink-mid tabular-nums">
                  العقود: {formatCompactCurrency(totalContractsVal, country)}
                </span>
                <span className="w-1.5 h-1.5 rounded-full bg-terracotta" aria-hidden="true" />
              </>
            )}
            <span className="text-xs font-semibold text-pine tabular-nums">
              {projects.length} مواقع نشطة
            </span>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void handleCloudSignOut()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark hover:border-pine whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5 text-pine" />
              <span>إيقاف المزامنة</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory-card border border-sand-border text-xs font-semibold text-pine hover:border-pine whitespace-nowrap"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>مزامنة سحابية</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleEmployeeLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-ivory-card border border-sand-border text-xs font-semibold text-terracotta hover:border-terracotta whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>تسجيل الخروج</span>
          </button>

          {allowedModalTabs.length > 0 && (
            <button
              type="button"
              onClick={() => openModal(allowedModalTabs[0])}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-terracotta text-ivory-card text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>إضافة عملية</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Interactive Workspace */}
      <main className="flex-1 w-full px-4 md:px-8 pb-10 print:px-0 print:pb-0 flex flex-col gap-6">
        <PillarDeck
          country={country}
          activePillar={activePillar}
          onSelectPillar={(next) => {
            setRequestedCompanyTab(null);
            setActivePillar(next);
          }}
          allowedPillars={permissions.allowedPillars}
          canViewFinance={canViewFinance}
          metrics={{
            availableCash,
            employeesCount: Math.max(employees.length, 312),
            activeTendersValue: activeTendersVal,
            projectsCount: projects.length,
            companyTabsCount: permissions.allowedCompanyTabs.length,
            pendingApprovalsCount,
            earlyWarningsCount,
          }}
        />

        <section className="bg-ivory-card border border-sand-border rounded-3xl p-6 md:p-8 print:bg-white print:border-0 print:p-0 flex flex-col gap-6">
          <div className="print:hidden flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-sand-soft">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-terracotta">{stageMeta.eyebrow}</span>
              <h3 className="font-display text-2xl md:text-[38px] md:leading-[46px] font-extrabold text-ink-dark text-balance">
                {stageMeta.title}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold bg-travertine border border-sand-border text-ink-mid px-3.5 py-1.5 rounded-full">
                {activeUser.jobTitle}
              </span>
              <span className="text-xs font-semibold bg-pine-tint text-pine px-4 py-1.5 rounded-full tabular-nums">
                {stageMeta.badge({
                  tenders: tenders.length,
                  projects: projects.length,
                  companyTabs: permissions.allowedCompanyTabs.length,
                  countryName: country.name,
                })}
              </span>
            </div>
          </div>

          {activePillar === 'dashboard' && (
            <DashboardPanel
              country={country}
              activeUser={activeUser}
              projects={projects}
              tenders={tenders}
              claims={claims}
              employees={employees}
              equipment={equipment}
              transactions={transactions}
              contracts={contracts}
              hseLogs={hseLogs}
              notices={companyPortal?.notices ?? []}
              openTenders={companyPortal?.openTenders ?? []}
              approvals={companyApprovals}
              auditEvents={companyPortal?.auditEvents ?? []}
              staffAccounts={companyPortal?.staffAccounts ?? []}
              inventoryItems={opsState?.inventoryItems ?? []}
              handoverRequests={opsState?.handoverRequests ?? []}
              changeOrders={opsState?.changeOrders ?? []}
              purchaseRequests={opsState?.purchaseRequests ?? []}
              ownerTargets={opsState?.ownerTargets}
              onSaveOwnerTargets={async (targets) => {
                await saveOwnerTargets(authToken, targets);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast('تم حفظ المستهدفات السنوية ومؤشرات العائد المطلوب.');
              }}
              onNavigate={setActivePillar}
              onNavigateCompanyTab={(tab) => {
                setRequestedCompanyTab(tab);
                setActivePillar('company');
              }}
              onApproveClaim={async (claim) => {
                if (isCloudMode) {
                  await updateClaimStatus(claim.id, 'approved');
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    claims: prev.claims.map((c) =>
                      c.id === claim.id ? { ...c, status: 'approved' } : c
                    ),
                  }));
                }
                emitAudit(
                  'operations',
                  `اعتماد مستخلص ${claim.claimNumber}`,
                  `${claim.projectName} · المبلغ ${claim.amount}`
                );
                showToast(`تم اعتماد مستخلص ${claim.claimNumber} مالياً بتوقيع ${activeUser.name}.`);
              }}
              onDecideApproval={async (approvalId, decision) => {
                const res = await decideApprovalRequest(authToken, approvalId, decision);
                if (res.employeeId) {
                  const empTarget = employees.find((e) => e.id === res.employeeId);
                  if (empTarget) {
                    if (isCloudMode && empTarget.systemUsername && empTarget.systemRole) {
                      await updateEmployeeSystemAccess(empTarget.id, {
                        authUserId: empTarget.authUserId ?? '',
                        systemUsername: empTarget.systemUsername,
                        systemRole: empTarget.systemRole,
                        systemAccessActive: decision === 'approved',
                      });
                    } else {
                      setLocalData((prev) => ({
                        ...prev,
                        employees: prev.employees.map((e) =>
                          e.id === res.employeeId
                            ? { ...e, systemAccessActive: decision === 'approved' }
                            : e
                        ),
                      }));
                    }
                  }
                }
                let contractCreated = false;
                if (decision === 'approved' && res.awardedBid) {
                  const bid = res.awardedBid;
                  const endDate = new Date(
                    Date.now() + Math.max(15, bid.durationDays) * 24 * 60 * 60 * 1000
                  )
                    .toISOString()
                    .slice(0, 10);
                  const contractInput = {
                    code: `LGL-${bid.tenderCode}`,
                    title: `عقد مقاول باطن — ${bid.tenderTitle}`,
                    party: bid.subcontractorName,
                    type: 'subcontractor' as const,
                    value: bid.amount,
                    status: 'active' as const,
                    endDate,
                  };
                  if (isCloudMode) {
                    await createContract(contractInput);
                  } else {
                    setLocalData((prev) => ({
                      ...prev,
                      contracts: [
                        { id: makeLocalId('cnt'), ownerId: 'local', ...contractInput },
                        ...prev.contracts,
                      ],
                    }));
                  }
                  contractCreated = true;
                }
                if (decision === 'approved' && res.approvedChangeOrder) {
                  const co = res.approvedChangeOrder;
                  const targetProj = projects.find((p) => p.id === co.projectId);
                  if (targetProj) {
                    if (isCloudMode) {
                      await updateProjectChangeOrderImpact(
                        targetProj,
                        co.costDelta,
                        co.scheduleDeltaDays
                      );
                    } else {
                      setLocalData((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) =>
                          p.id === co.projectId
                            ? {
                                ...p,
                                contractValue: Math.max(0, p.contractValue + co.costDelta),
                                scheduleDeltaDays: p.scheduleDeltaDays + co.scheduleDeltaDays,
                              }
                            : p
                        ),
                      }));
                    }
                  }
                }
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast(
                  contractCreated
                    ? 'تمت الترسية وإنشاء عقد مقاول الباطن تلقائياً في سجل العقود.'
                    : res.approvedChangeOrder
                      ? 'تم اعتماد أمر التغيير وتحديث قيمة العقد والجدول الزمني للمشروع.'
                      : decision === 'approved'
                        ? 'تم اعتماد الطلب وتنفيذ أثره في النظام.'
                        : 'تم رفض الطلب وتسجيل القرار.'
                );
              }}
              onToggleStaffAccess={async (entry: StaffMonitorEntry, nextActive: boolean) => {
                if (entry.role === 'subcontractor' && entry.subcontractorId) {
                  await updateSubcontractorStatusByGm(
                    authToken,
                    entry.subcontractorId,
                    nextActive ? 'approved' : 'suspended'
                  );
                } else {
                  await toggleEmployeeAccess(authToken, entry.id, nextActive);
                  const empTarget = employees.find(
                    (e) => e.authUserId === entry.id || e.id === entry.employeeId
                  );
                  if (empTarget) {
                    if (isCloudMode && empTarget.systemUsername && empTarget.systemRole) {
                      await updateEmployeeSystemAccess(empTarget.id, {
                        authUserId: entry.id,
                        systemUsername: empTarget.systemUsername,
                        systemRole: empTarget.systemRole,
                        systemAccessActive: nextActive,
                      });
                    } else {
                      setLocalData((prev) => ({
                        ...prev,
                        employees: prev.employees.map((e) =>
                          e.id === empTarget.id ? { ...e, systemAccessActive: nextActive } : e
                        ),
                      }));
                    }
                  }
                }
                await refreshPortalSummary();
                showToast(
                  nextActive
                    ? `تم تفعيل دخول ${entry.name} بنجاح.`
                    : `تم إيقاف تصريح دخول ${entry.name} فوراً.`
                );
              }}
              onOpenModal={openModal}
            />
          )}

          {activePillar === 'company' && (
            <CompanyPanel
              country={country}
              activeUser={activeUser}
              identity={identity}
              authorizedUsers={visibleAuthorizedUsers}
              projects={projects}
              claims={claims}
              tenders={tenders}
              hseLogs={hseLogs}
              employees={employees}
              equipment={equipment}
              contracts={contracts}
              transactions={transactions}
              portal={companyPortal}
              inventoryItems={opsState?.inventoryItems ?? []}
              purchaseRequests={opsState?.purchaseRequests ?? []}
              purchaseOrders={opsState?.purchaseOrders ?? []}
              externalParties={opsState?.parties ?? []}
              rateLibrary={opsState?.rateLibrary ?? []}
              requestedTab={requestedCompanyTab}
              letterPreset={letterPreset}
              onSaveIdentity={async (next) => {
                if (isCloudMode && uid) {
                  await saveCompanyIdentity(uid, next);
                  await updateWorkspaceName(uid, next.companyName);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    identity: { ...prev.identity, ...next },
                  }));
                }
                emitAudit('operations', 'تحديث هوية المنشأة والختم الرسمي', next.companyName);
                showToast('تم تحديث هوية الشركة والترويسة والختم الرسمي.');
              }}
              onCreateUser={async (next: UserCredentialPayload) => {
                const { passcode, ...profile } = next;
                const savedAuth = await upsertServerAuthUser(authToken, {
                  username: profile.username ?? '',
                  passcode,
                  name: profile.name,
                  jobTitle: profile.jobTitle,
                  role: profile.role,
                  approvalLimit: profile.approvalLimit,
                  canStampOfficial: profile.canStampOfficial,
                  active: profile.active,
                  customAllowedPillars: profile.customAllowedPillars,
                  customAllowedCompanyTabs: profile.customAllowedCompanyTabs,
                  customAllowedProjectTabs: profile.customAllowedProjectTabs,
                  expiresAt: profile.expiresAt,
                });
                const cleanProfile = {
                  ...profile,
                  username: savedAuth.username,
                  customAllowedPillars: savedAuth.customAllowedPillars,
                  customAllowedCompanyTabs: savedAuth.customAllowedCompanyTabs,
                  customAllowedProjectTabs: savedAuth.customAllowedProjectTabs,
                  expiresAt: savedAuth.expiresAt,
                };
                if (isCloudMode && profile.role !== 'temp_specialist' && !isExternalPortalRole(profile.role)) {
                  await createAuthorizedUser(cleanProfile, savedAuth.id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    authorizedUsers: [
                      { id: savedAuth.id, ownerId: 'local', ...cleanProfile },
                      ...prev.authorizedUsers,
                    ],
                  }));
                }
                await refreshPortalSummary();
                showToast(`تمت إضافة المستخدم (@${savedAuth.username}) وصلاحياته وتوقيعه المعتمد.`);
              }}
              onUpdateUser={async (id, next: UserCredentialPayload) => {
                const { passcode, ...profile } = next;
                let finalId = id;
                let finalUsername = profile.username;
                let savedMeta: Partial<AuthorizedUser> = {};

                if (permissions.canManageUsers && id !== 'usr_env_gm' && profile.username) {
                  const savedAuth = await upsertServerAuthUser(authToken, {
                    id,
                    username: profile.username,
                    passcode,
                    name: profile.name,
                    jobTitle: profile.jobTitle,
                    role: profile.role,
                    approvalLimit: profile.approvalLimit,
                    canStampOfficial: profile.canStampOfficial,
                    active: profile.active,
                    customAllowedPillars: profile.customAllowedPillars,
                    customAllowedCompanyTabs: profile.customAllowedCompanyTabs,
                    customAllowedProjectTabs: profile.customAllowedProjectTabs,
                    expiresAt: profile.expiresAt,
                  });
                  finalId = savedAuth.id;
                  finalUsername = savedAuth.username;
                  savedMeta = {
                    customAllowedPillars: savedAuth.customAllowedPillars,
                    customAllowedCompanyTabs: savedAuth.customAllowedCompanyTabs,
                    customAllowedProjectTabs: savedAuth.customAllowedProjectTabs,
                    expiresAt: savedAuth.expiresAt,
                  };
                  if (savedAuth.id === sessionUser.id) {
                    setSessionUser(savedAuth);
                  }
                }

                const cleanProfile = { ...profile, ...savedMeta, username: finalUsername };
                if (isCloudMode && profile.role !== 'temp_specialist' && !isExternalPortalRole(profile.role)) {
                  const existsInCloud = cloudAuthorizedUsers.some((u) => u.id === finalId);
                  if (!existsInCloud) {
                    await createAuthorizedUser(cleanProfile, finalId);
                  } else {
                    await updateAuthorizedUser(finalId, cleanProfile);
                  }
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    authorizedUsers: prev.authorizedUsers.some((u) => u.id === finalId || u.id === id)
                      ? prev.authorizedUsers.map((u) =>
                          u.id === id || u.id === finalId ? { ...u, id: finalId, ...cleanProfile } : u
                        )
                      : [{ id: finalId, ownerId: 'local', ...cleanProfile }, ...prev.authorizedUsers],
                  }));
                }
                await refreshPortalSummary();
                showToast('تم تحديث الصلاحيات وبيانات الدخول والتوقيع المعتمد.');
              }}
              onDeleteUser={async (id) => {
                if (permissions.canManageUsers) {
                  await deleteServerAuthUser(authToken, id);
                }
                if (isCloudMode && cloudAuthorizedUsers.some((u) => u.id === id)) {
                  await deleteAuthorizedUser(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    authorizedUsers: prev.authorizedUsers.filter((u) => u.id !== id),
                  }));
                }
                await refreshPortalSummary();
                showToast('تم حذف سجل المستخدم وصلاحيات دخوله.');
              }}
              onChangeOwnPasscode={async (currentPasscode, newPasscode) => {
                await changeOwnPasscode(authToken, currentPasscode, newPasscode);
                await refreshPortalSummary();
                showToast('تم تحديث رمز المرور الشخصي بنجاح.');
              }}
              onOpenModal={openModal}
              onUpdateAttendance={async (id, attendance) => {
                if (isCloudMode) {
                  await updateEmployeeAttendance(id, attendance);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    employees: prev.employees.map((e) =>
                      e.id === id ? { ...e, attendance } : e
                    ),
                  }));
                }
                emitAudit('hr_access', 'تحديث حالة حضور موظف', `${id} -> ${attendance}`);
                showToast('تم تحديث حالة الحضور.');
              }}
              onGrantEmployeeAccess={async (emp, input) => {
                const res = await grantEmployeeAccess(authToken, {
                  employeeId: emp.id,
                  username: input.username,
                  passcode: input.passcode,
                  name: emp.name,
                  jobTitle: emp.role,
                  role: input.role,
                  expiresAt: input.expiresAt,
                });
                if (isCloudMode) {
                  await updateEmployeeSystemAccess(emp.id, {
                    authUserId: res.user.id,
                    systemUsername: res.user.username,
                    systemRole: input.role,
                    systemAccessActive: res.user.active,
                  });
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    employees: prev.employees.map((e) =>
                      e.id === emp.id
                        ? {
                            ...e,
                            authUserId: res.user.id,
                            systemUsername: res.user.username,
                            systemRole: input.role,
                            systemAccessActive: res.user.active,
                          }
                        : e
                    ),
                  }));
                }
                await refreshPortalSummary();
                showToast(
                  res.pendingApproval
                    ? `تم إنشاء طلب دخول لـ ${emp.name} وإرساله لموافقة المدير العام.`
                    : `تم تفعيل دخول ${emp.name} (@${res.user.username}) بنجاح.`
                );
              }}
              onToggleEmployeeAccess={async (emp, active) => {
                if (!emp.authUserId) return;
                await toggleEmployeeAccess(authToken, emp.authUserId, active);
                if (isCloudMode && emp.systemUsername && emp.systemRole) {
                  await updateEmployeeSystemAccess(emp.id, {
                    authUserId: emp.authUserId,
                    systemUsername: emp.systemUsername,
                    systemRole: emp.systemRole,
                    systemAccessActive: active,
                  });
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    employees: prev.employees.map((e) =>
                      e.id === emp.id ? { ...e, systemAccessActive: active } : e
                    ),
                  }));
                }
                await refreshPortalSummary();
                showToast(active ? 'تم تفعيل دخول الموظف.' : 'تم إيقاف دخول الموظف مؤقتاً.');
              }}
              onDeleteEmployee={async (emp) => {
                const revokeRes = await revokeEmployeeAccess(authToken, {
                  authUserId: emp.authUserId,
                  employeeId: emp.id,
                  username: emp.systemUsername,
                  name: emp.name,
                });
                if (isCloudMode) {
                  await deleteEmployee(emp.id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    employees: prev.employees.filter((e) => e.id !== emp.id),
                  }));
                }
                await refreshPortalSummary();
                showToast(
                  revokeRes.revoked
                    ? 'تم حذف الموظف وإلغاء تصريح دخوله للنظام تلقائياً.'
                    : 'تم حذف سجل الموظف.'
                );
              }}
              onUpdateEquipmentStatus={async (id, status, projectName) => {
                if (isCloudMode) {
                  await updateEquipmentStatus(id, status, projectName);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    equipment: prev.equipment.map((eq) =>
                      eq.id === id ? { ...eq, status, projectName } : eq
                    ),
                  }));
                }
                showToast('تم تحديث جاهزية المعدة.');
              }}
              onDeleteEquipment={async (id) => {
                if (isCloudMode) {
                  await deleteEquipment(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    equipment: prev.equipment.filter((eq) => eq.id !== id),
                  }));
                }
                emitAudit('operations', 'إلغاء معدة من الأسطول', id, 'warning');
                showToast('تم حذف المعدة.');
              }}
              onUpdateContractStatus={async (id, status) => {
                if (isCloudMode) {
                  await updateContractStatus(id, status);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    contracts: prev.contracts.map((c) =>
                      c.id === id ? { ...c, status } : c
                    ),
                  }));
                }
                emitAudit('operations', 'تحديث حالة عقد', `${id} -> ${status}`);
                showToast('تم تحديث حالة العقد.');
              }}
              onDeleteContract={async (id) => {
                if (isCloudMode) {
                  await deleteContract(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    contracts: prev.contracts.filter((c) => c.id !== id),
                  }));
                }
                emitAudit('operations', 'حذف عقد من السجل', id, 'warning');
                showToast('تم حذف العقد.');
              }}
              onDeleteTransaction={async (id) => {
                if (isCloudMode) {
                  await deleteTransaction(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    transactions: prev.transactions.filter((t) => t.id !== id),
                  }));
                }
                emitAudit('operations', 'حذف قيد مالي من الخزينة', id, 'warning');
                showToast('تم حذف القيد المالي.');
              }}
              onCreateSubcontractor={async (input) => {
                const res = await createSubcontractorByStaff(authToken, input);
                await refreshPortalSummary();
                showToast(
                  res.pendingApproval
                    ? 'تم رفع ملف مقاول الباطن إلى لوحة القيادة لاعتماد المدير العام.'
                    : 'تم تسجيل واعتماد مقاول الباطن وإنشاء حساب دخوله.'
                );
              }}
              onUpdateSubcontractorStatus={async (id, status) => {
                await updateSubcontractorStatusByGm(authToken, id, status);
                await refreshPortalSummary();
                showToast(status === 'approved' ? 'تم اعتماد مقاول الباطن وتفعيل دخوله.' : 'تم إيقاف مقاول الباطن.');
              }}
              onDeleteSubcontractor={async (id) => {
                await deleteSubcontractorByGm(authToken, id);
                await refreshPortalSummary();
                showToast('تم حذف مقاول الباطن وإلغاء تصريح دخوله.');
              }}
              onCreateOpenTender={async (input) => {
                await createSubcontractorTender(authToken, input);
                await refreshPortalSummary();
                showToast('تم طرح المناقصة لمقاولي الباطن المعتمدين.');
              }}
              onRecommendBid={async (bidId) => {
                await recommendSubcontractorBid(authToken, bidId);
                await refreshPortalSummary();
                showToast('تم رفع توصية الترسية إلى لوحة القيادة لاعتماد صاحب العمل.');
              }}
              onReviewOrPayClaim={async (claimId, action) => {
                const res = await reviewOrPaySubcontractorClaim(authToken, claimId, action);
                if (res.paidOutflow) {
                  const txInput = {
                    title: `صرف مستخلص باطن ${res.claim.claimNumber} — ${res.claim.subcontractorName}`,
                    kind: 'outflow' as const,
                    category: 'مستخلصات مقاولي الباطن',
                    amount: res.claim.amount,
                    date: new Date().toISOString().slice(0, 10),
                    projectName: res.claim.projectName,
                  };
                  if (isCloudMode) {
                    await createTransaction(txInput);
                  } else {
                    setLocalData((prev) => ({
                      ...prev,
                      transactions: [
                        { id: makeLocalId('trx'), ownerId: 'local', ...txInput },
                        ...prev.transactions,
                      ],
                    }));
                  }
                }
                await refreshPortalSummary();
                showToast(
                  res.paidOutflow
                    ? 'تم تسجيل صرف مستخلص مقاول الباطن وخصمه تلقائياً من الخزينة.'
                    : 'تمت مراجعة المستخلص ورفعه لاعتماد صاحب العمل.'
                );
              }}
              onIssueNotice={async (input) => {
                await issueSubcontractorNotice(authToken, input);
                await refreshPortalSummary();
                showToast('تم إرسال الإنذار الرسمي لبوابة مقاول الباطن.');
              }}
              onResolveNotice={async (noticeId) => {
                await resolveSubcontractorNotice(authToken, noticeId);
                await refreshPortalSummary();
                showToast('تم إغلاق الإنذار.');
              }}
              onAnswerInquiry={async (inquiryId, answer) => {
                await submitOrAnswerInquiry(authToken, { inquiryId, answer });
                await refreshPortalSummary();
                showToast('تم نشر الرد الرسمي على استفسار مقاول الباطن.');
              }}
              onEvaluateSubcontractor={async (input) => {
                await evaluateSubcontractor(authToken, input);
                await refreshPortalSummary();
                showToast('تم حفظ تقييم الأداء الميداني وتحديث متوسط تصنيف المقاول.');
              }}
              onUpsertInventory={async (input) => {
                await upsertInventoryItem(authToken, input);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast('تم تحديث سجل المخزون وتوليد رمز QR تلقائياً.');
              }}
              onIssueStock={async (itemId, quantity, projectName) => {
                await issueInventoryStock(authToken, itemId, quantity, projectName);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast(`تم صرف ${quantity} وحدة إلى موقع ${projectName}.`);
              }}
              onSubmitPurchaseRequest={async (input) => {
                const res = await submitPurchaseRequest(authToken, input);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast(
                  input.fulfillFromStock
                    ? 'تم تلبية الطلب مباشرة من رصيد المستودع دون شراء جديد.'
                    : res.pendingApproval
                      ? 'تجاوز الطلب حد صلاحيتك ورُفع تلقائياً لاعتماد المدير العام.'
                      : 'تم اعتماد طلب الشراء وإصدار أمر شراء RFQ للمورد.'
                );
              }}
              onPurchaseOrderAction={async (poId, action) => {
                const res = await actOnPurchaseOrder(authToken, poId, { action });
                if (action === 'receive' && (res.receivedAmount ?? 0) > 0) {
                  const txInput = {
                    title: `توريد مواد ${res.purchaseOrder.poNumber} — ${res.purchaseOrder.itemSummary}`,
                    kind: 'outflow' as const,
                    category: 'مشتريات وتوريدات مواد',
                    amount: res.receivedAmount ?? res.purchaseOrder.quotedAmount ?? 0,
                    date: new Date().toISOString().slice(0, 10),
                    projectName: res.purchaseOrder.projectName,
                  };
                  if (isCloudMode) {
                    await createTransaction(txInput);
                  } else {
                    setLocalData((prev) => ({
                      ...prev,
                      transactions: [
                        { id: makeLocalId('trx'), ownerId: 'local', ...txInput },
                        ...prev.transactions,
                      ],
                    }));
                  }
                }
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast(
                  action === 'receive'
                    ? 'تم تأكيد استلام التوريد بالمخزن وقيد الدفعة بالخزينة.'
                    : 'تمت ترسية عرض المورد وإرسال أمر الشراء للشحن.'
                );
              }}
              onCreateExternalParty={async (input) => {
                await createExternalParty(authToken, input);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast('تم حفظ الطرف الخارجي في السجل الموحد.');
              }}
              onCreateExternalPortalAccount={async (input) => {
                const res = await createExternalPortalAccount(authToken, input);
                await Promise.all([refreshPortalSummary(), refreshOpsState()]);
                showToast(`تم إنشاء حساب البوابة المعزولة (@${res.user.username}) بنجاح.`);
              }}
              onUpsertRateTemplate={async (tpl) => {
                await upsertRateTemplate(authToken, tpl);
                await refreshOpsState();
                showToast(`تم حفظ تحليل السعر للبند ${tpl.code} في مكتبة الشركة.`);
              }}
              onDeleteRateTemplate={async (id) => {
                await deleteRateTemplate(authToken, id);
                await refreshOpsState();
                showToast('تم حذف البند من مكتبة تحليل الأسعار.');
              }}
              onSeedRateSkeleton={async (templates, overwriteSample) => {
                const res = await seedRateLibrarySkeleton(authToken, templates, overwriteSample);
                await refreshOpsState();
                showToast(
                  overwriteSample
                    ? 'تم تطبيق النموذج الاسترشادي في المكتبة (يمكنك تعديل كل سعر حسب مورديك).'
                    : `تمت تهيئة ${res.added} قالب تحليل قياسي صفري للتسعير.`
                );
              }}
            />
          )}

          {activePillar === 'tenders' && (
            <TendersPanel
              country={country}
              tenders={tenders}
              boqItems={opsState?.boqItems ?? []}
              tenderEvaluations={opsState?.tenderEvaluations ?? []}
              sectorAssignments={opsState?.sectorAssignments ?? {}}
              tenderProfiles={opsState?.tenderProfiles ?? {}}
              authorityChecklists={opsState?.authorityChecklists ?? []}
              canManageTenders={permissions.canManageTenders}
              canPrintTenderLetter={permissions.allowedLetterTypes.includes('tender_submission')}
              onPrintLetter={handlePrintLetterPreset}
              onOpenNewTender={() => openModal('tender')}
              onEditTender={(tender) => {
                setEditingTender(tender);
                setModalTab('tender');
                setModalOpen(true);
              }}
              onOpenBoqWorkspace={(tender) => setBoqTender(tender)}
              onAdvanceStage={async (tender, nextStage: TenderStage) => {
                if (isCloudMode) {
                  await updateTenderStage(tender.id, nextStage);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    tenders: prev.tenders.map((t) =>
                      t.id === tender.id ? { ...t, stage: nextStage } : t
                    ),
                  }));
                }
                emitAudit('operations', 'تحديث مرحلة مناقصة', `${tender.code} · ${tender.title} -> ${nextStage}`);
                showToast(`تمت ترقية "${tender.title}" للمرحلة التالية.`);
              }}
              onConvertToProject={handleConvertToProject}
              onDeleteTender={async (id) => {
                if (isCloudMode) {
                  await deleteTender(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    tenders: prev.tenders.filter((t) => t.id !== id),
                  }));
                }
                emitAudit('operations', 'حذف مناقصة', id, 'warning');
                showToast('تم حذف المناقصة.');
              }}
            />
          )}

          {activePillar === 'projects' && (
            <ProjectsPanel
              country={country}
              activeUser={activeUser}
              projects={projects}
              claims={claims}
              hseLogs={hseLogs}
              boqItems={opsState?.boqItems ?? []}
              dailyReports={opsState?.dailyReports ?? []}
              changeOrders={opsState?.changeOrders ?? []}
              handoverRequests={opsState?.handoverRequests ?? []}
              sectorAssignments={opsState?.sectorAssignments ?? {}}
              authorityChecklists={opsState?.authorityChecklists ?? []}
              onOpenProjectDossier={(proj) => setDossierProjectId(proj.id)}
              onPrintLetter={handlePrintLetterPreset}
              onOpenModal={openModal}
              onUpdateProjectProgress={async (id, patch) => {
                if (isCloudMode) {
                  await updateProjectProgress(id, patch);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    projects: prev.projects.map((p) =>
                      p.id === id ? { ...p, ...patch } : p
                    ),
                  }));
                }
                emitAudit(
                  'operations',
                  'تحديث نسبة إنجاز مشروع',
                  `المشروع ${id} · الإنجاز ${patch.progress ?? '-'}% · التأخر ${patch.scheduleDeltaDays ?? 0} يوم`
                );
                showToast('تم تحديث نسبة الإنجاز والجدول.');
              }}
              onDeleteProject={async (id) => {
                if (isCloudMode) {
                  await deleteProject(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    projects: prev.projects.filter((p) => p.id !== id),
                  }));
                }
                emitAudit('operations', 'حذف مشروع من المحفظة', id, 'warning');
                showToast('تم حذف المشروع.');
              }}
              onUpdateClaimStatus={async (claim, nextStatus) => {
                if (isCloudMode) {
                  await updateClaimStatus(claim.id, nextStatus, claim);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    claims: prev.claims.map((c) =>
                      c.id === claim.id ? { ...c, status: nextStatus } : c
                    ),
                    transactions:
                      nextStatus === 'collected'
                        ? [
                            {
                              id: makeLocalId('trx'),
                              ownerId: 'local',
                              title: `تحصيل مستخلص ${claim.claimNumber} — ${claim.projectName}`,
                              kind: 'inflow',
                              category: 'تحصيل مستخلصات',
                              amount: claim.amount,
                              date: new Date().toISOString().slice(0, 10),
                              projectName: claim.projectName,
                            },
                            ...prev.transactions,
                          ]
                        : prev.transactions,
                  }));
                }
                emitAudit(
                  'operations',
                  nextStatus === 'collected'
                    ? `تحصيل مستخلص ${claim.claimNumber}`
                    : `اعتماد مستخلص ${claim.claimNumber}`,
                  `${claim.projectName} · المبلغ ${claim.amount}`
                );
                showToast(
                  nextStatus === 'collected'
                    ? `تم تحصيل مستخلص ${claim.claimNumber} وتسجيله بالخزينة.`
                    : `تم اعتماد مستخلص ${claim.claimNumber} بتوقيع ${activeUser.name}.`
                );
              }}
              onDeleteClaim={async (id) => {
                if (isCloudMode) {
                  await deleteClaim(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    claims: prev.claims.filter((c) => c.id !== id),
                  }));
                }
                emitAudit('operations', 'حذف مستخلص', id, 'warning');
                showToast('تم حذف المستخلص.');
              }}
              onUpdateHseStatus={async (id, status, summary) => {
                if (isCloudMode) {
                  await updateHseLogStatus(id, status, summary);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    hseLogs: prev.hseLogs.map((h) =>
                      h.id === id ? { ...h, status, summary } : h
                    ),
                  }));
                }
                emitAudit(
                  'operations',
                  'تحديث تقييم السلامة الميدانية HSE',
                  `${id} · ${status}: ${summary}`,
                  status === 'hazard' ? 'critical' : 'info'
                );
                showToast('تم تحديث تقييم السلامة.');
              }}
              onDeleteHseLog={async (id) => {
                if (isCloudMode) {
                  await deleteHseLog(id);
                } else {
                  setLocalData((prev) => ({
                    ...prev,
                    hseLogs: prev.hseLogs.filter((h) => h.id !== id),
                  }));
                }
                showToast('تم حذف سجل السلامة.');
              }}
            />
          )}
        </section>
      </main>

      <QuickActionModal
        country={country}
        isOpen={modalOpen}
        initialTab={modalTab}
        allowedTabs={allowedModalTabs}
        editingTender={editingTender}
        editingTenderProfile={
          editingTender ? opsState?.tenderProfiles?.[editingTender.id] ?? null : null
        }
        projects={projects}
        onClose={() => {
          setModalOpen(false);
          setEditingTender(null);
        }}
        onSaveTender={async (data, editId, classification) => {
          let targetTenderId = editId ?? '';
          if (editId) {
            if (isCloudMode) {
              await updateTender(editId, data);
            } else {
              setLocalData((prev) => ({
                ...prev,
                tenders: prev.tenders.map((t) =>
                  t.id === editId ? { ...t, ...data } : t
                ),
              }));
            }
            emitAudit('operations', 'تحديث بيانات مناقصة', `${data.code} · ${data.title}`);
          } else {
            if (isCloudMode) {
              targetTenderId = await createTender(data);
            } else {
              targetTenderId = makeLocalId('tnd');
              setLocalData((prev) => ({
                ...prev,
                tenders: [{ id: targetTenderId, ownerId: 'local', ...data }, ...prev.tenders],
              }));
            }
            emitAudit('operations', 'إضافة مناقصة جديدة', `${data.code} · ${data.title}`);
            setActivePillar('tenders');
          }

          if (classification && targetTenderId && authToken) {
            await saveTenderProfile(authToken, {
              targetId: targetTenderId,
              workNature: classification.workNature,
              propertyType: classification.propertyType,
              location: classification.location,
              durationDays: classification.durationDays,
              finishGrade: classification.finishGrade,
            });
            if (!editId) {
              const blueprint = buildSectorAuthorityRequirements(
                classification.workNature,
                classification.propertyType,
                country
              );
              await initAuthorityChecklist(authToken, {
                tenderId: targetTenderId,
                sector: classification.propertyType,
                items: blueprint,
              });
            }
            await refreshOpsState();
          }

          showToast(
            editId
              ? 'تم تحديث بيانات المناقصة والتصنيف الهندسي.'
              : 'تمت إضافة المناقصة وتجهيز تصنيفها واشتراطات الدوائر الحكومية تلقائياً.'
          );
        }}
        onSaveProject={async (data) => {
          if (isCloudMode) {
            await createProject(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              projects: [{ id: makeLocalId('prj'), ownerId: 'local', ...data }, ...prev.projects],
            }));
          }
          emitAudit('operations', 'إنشاء مشروع جديد', `${data.code} · ${data.name}`);
          setActivePillar('projects');
          showToast('تم إنشاء المشروع الجديد.');
        }}
        onSaveClaim={async (data) => {
          if (isCloudMode) {
            await createClaim(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              claims: [{ id: makeLocalId('clm'), ownerId: 'local', ...data }, ...prev.claims],
            }));
          }
          emitAudit('operations', 'رفع مستخلص جديد', `${data.claimNumber} · ${data.projectName} · ${data.amount}`);
          setActivePillar('projects');
          showToast('تم رفع المستخلص بنجاح.');
        }}
        canGrantGm={activeUser.role === 'general_manager'}
        onSaveEmployee={async (data) => {
          const { systemAccess, ...empFields } = data;
          let empId: string;
          if (isCloudMode) {
            empId = await createEmployee(empFields);
          } else {
            empId = makeLocalId('emp');
            setLocalData((prev) => ({
              ...prev,
              employees: [{ id: empId, ownerId: 'local', ...empFields }, ...prev.employees],
            }));
          }

          if (systemAccess) {
            const accessRes = await grantEmployeeAccess(authToken, {
              employeeId: empId,
              username: systemAccess.username,
              passcode: systemAccess.passcode,
              name: empFields.name,
              jobTitle: empFields.role,
              role: systemAccess.role,
              expiresAt: systemAccess.expiresAt,
            });
            if (isCloudMode) {
              await updateEmployeeSystemAccess(empId, {
                authUserId: accessRes.user.id,
                systemUsername: accessRes.user.username,
                systemRole: systemAccess.role,
                systemAccessActive: accessRes.user.active,
              });
            } else {
              setLocalData((prev) => ({
                ...prev,
                employees: prev.employees.map((e) =>
                  e.id === empId
                    ? {
                        ...e,
                        authUserId: accessRes.user.id,
                        systemUsername: accessRes.user.username,
                        systemRole: systemAccess.role,
                        systemAccessActive: accessRes.user.active,
                      }
                    : e
                ),
              }));
            }
            await refreshPortalSummary();
            showToast(
              accessRes.pendingApproval
                ? 'تمت إضافة الموظف وإرسال طلب تصريح الدخول للوحة القيادة للموافقة.'
                : `تمت إضافة الموظف وتفعيل دخوله (@${accessRes.user.username}).`
            );
          } else {
            emitAudit('hr_access', 'إضافة موظف جديد لقائمة الكوادر', `${empFields.name} · ${empFields.role}`);
            showToast('تمت إضافة الموظف للسجل.');
          }
          setActivePillar('company');
        }}
        onSaveEquipment={async (data) => {
          if (isCloudMode) {
            await createEquipment(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              equipment: [{ id: makeLocalId('eqp'), ownerId: 'local', ...data }, ...prev.equipment],
            }));
          }
          emitAudit('operations', 'تسجيل معدة جديدة بالأسطول', `${data.code} · ${data.name}`);
          setActivePillar('company');
          showToast('تم تسجيل المعدة بالأسطول.');
        }}
        onSaveContract={async (data) => {
          if (isCloudMode) {
            await createContract(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              contracts: [{ id: makeLocalId('cnt'), ownerId: 'local', ...data }, ...prev.contracts],
            }));
          }
          emitAudit('operations', 'توثيق عقد جديد', `${data.code} · ${data.title} (${data.party})`);
          setActivePillar('company');
          showToast('تم حفظ العقد الجديد.');
        }}
        onSaveTransaction={async (data) => {
          if (isCloudMode) {
            await createTransaction(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              transactions: [{ id: makeLocalId('trx'), ownerId: 'local', ...data }, ...prev.transactions],
            }));
          }
          emitAudit('operations', 'تسجيل حركة مالية بالخزينة', `${data.title} · ${data.amount}`);
          showToast('تم تسجيل الحركة المالية.');
        }}
        onSaveHseLog={async (data) => {
          if (isCloudMode) {
            await createHseLog(data);
          } else {
            setLocalData((prev) => ({
              ...prev,
              hseLogs: [{ id: makeLocalId('hse'), ownerId: 'local', ...data }, ...prev.hseLogs],
            }));
          }
          emitAudit(
            'operations',
            'تسجيل تقرير سلامة ميداني HSE',
            `${data.projectName} · ${data.status}: ${data.summary}`,
            data.status === 'hazard' ? 'critical' : 'info'
          );
          setActivePillar('projects');
          showToast('تم تسجيل تقرير السلامة الميداني.');
        }}
      />

      <BoqWorkspaceModal
        isOpen={Boolean(boqTender)}
        country={country}
        tender={boqTender}
        tenderProfile={
          boqTender ? opsState?.tenderProfiles?.[boqTender.id] ?? null : null
        }
        sector={
          (boqTender
            ? opsState?.tenderProfiles?.[boqTender.id]?.propertyType ??
              opsState?.sectorAssignments?.[boqTender.id]
            : undefined) ?? 'residential_villas'
        }
        boqItems={opsState?.boqItems ?? []}
        authorityItems={
          boqTender
            ? (opsState?.authorityChecklists ?? []).filter((a) => a.tenderId === boqTender.id)
            : []
        }
        priceMemory={opsState?.priceMemory ?? []}
        rateLibrary={opsState?.rateLibrary ?? []}
        evaluation={
          boqTender
            ? opsState?.tenderEvaluations.find((e) => e.tenderId === boqTender.id)
            : undefined
        }
        canManage={permissions.canManageTenders}
        onClose={() => setBoqTender(null)}
        onOpenRateLibrary={() => {
          setBoqTender(null);
          setRequestedCompanyTab('rate_library');
          setActivePillar('company');
        }}
        onSaveTenderProfile={async ({ workNature, propertyType }) => {
          if (!boqTender) return;
          await saveTenderProfile(authToken, {
            targetId: boqTender.id,
            workNature,
            propertyType,
          });
          await refreshOpsState();
        }}
        onUpsertBoqItem={async (input) => {
          await upsertBoqItem(authToken, input);
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم حفظ بند جدول الكميات وتحديث ذاكرة الأسعار.');
        }}
        onInsertAnalyzedBoqItems={async ({
          tenderId,
          workNature,
          sector: batchSector,
          replaceExisting,
          saveToMemory,
          items,
        }) => {
          await saveTenderProfile(authToken, {
            targetId: tenderId,
            workNature,
            propertyType: batchSector,
          });
          await upsertBoqBatch(authToken, {
            tenderId,
            sector: batchSector,
            replaceExisting,
            saveToMemory,
            items,
          });
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast(`تم إدراج ${items.length} بند محلل من مكتبة الشركة في مقايسة المناقصة.`);
        }}
        onBatchUpsertBoq={async (input) => {
          await upsertBoqBatch(authToken, input);
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast(`تم إدراج ${input.items.length} بند في مقايسة العطاء بنجاح.`);
        }}
        onDeleteBoqItem={async (id) => {
          await deleteBoqItem(authToken, id);
          await refreshOpsState();
          showToast('تم حذف البند من جدول الكميات.');
        }}
        onSyncTenderValue={async (tender, totalSellingPrice) => {
          const nextBidBond = Math.round((totalSellingPrice * country.defaultBidBondPct) / 100);
          if (isCloudMode) {
            await updateTender(tender.id, {
              title: tender.title,
              client: tender.client,
              stage: tender.stage,
              value: totalSellingPrice,
              bidBond: nextBidBond,
              deadline: tender.deadline,
              urgent: tender.urgent,
              notes: tender.notes,
            });
          } else {
            setLocalData((prev) => ({
              ...prev,
              tenders: prev.tenders.map((t) =>
                t.id === tender.id ? { ...t, value: totalSellingPrice, bidBond: nextBidBond } : t
              ),
            }));
          }
          setBoqTender((prev) =>
            prev && prev.id === tender.id
              ? { ...prev, value: totalSellingPrice, bidBond: nextBidBond }
              : prev
          );
          emitAudit('operations', 'تحديث قيمة عطاء من تسعيرة BOQ', `${tender.code} -> ${totalSellingPrice}`);
          showToast('تم تحديث قيمة العطاء والضمان الابتدائي تلقائياً من إجمالي التسعيرة.');
        }}
        onSaveEvaluation={async (input) => {
          await saveTenderEvaluation(authToken, input);
          await refreshOpsState();
          showToast('تم حفظ تقييم الجدوى (Bid/No-Bid) للمناقصة.');
        }}
        onInitAuthority={async (nextSector, blueprint) => {
          if (!boqTender) return;
          await initAuthorityChecklist(authToken, {
            tenderId: boqTender.id,
            sector: nextSector,
            items: blueprint,
          });
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم توليد قائمة الدوائر الحكومية المتخصصة للمناقصة.');
        }}
        onUpdateAuthorityItem={async (input) => {
          await upsertAuthorityItem(authToken, input);
          await refreshOpsState();
        }}
        onAddAuthorityItem={async (input) => {
          if (!boqTender) return;
          await upsertAuthorityItem(authToken, {
            tenderId: boqTender.id,
            ...input,
          });
          await refreshOpsState();
          showToast('تمت إضافة متطلب الجهة الحكومية.');
        }}
      />

      <ProjectDossierDrawer
        isOpen={Boolean(dossierProjectId)}
        country={country}
        project={projects.find((p) => p.id === dossierProjectId) ?? null}
        sector={dossierProjectId ? opsState?.sectorAssignments?.[dossierProjectId] : undefined}
        isGeneralManager={activeUser.role === 'general_manager'}
        canManageExecution={permissions.canManageProjects || permissions.canManageHse}
        boqItems={opsState?.boqItems ?? []}
        authorityItems={opsState?.authorityChecklists ?? []}
        dailyReports={opsState?.dailyReports ?? []}
        changeOrders={opsState?.changeOrders ?? []}
        handoverRequests={opsState?.handoverRequests ?? []}
        onClose={() => setDossierProjectId(null)}
        onInitAuthority={async (nextSector, blueprint) => {
          if (!dossierProjectId) return;
          await initAuthorityChecklist(authToken, {
            projectId: dossierProjectId,
            sector: nextSector,
            items: blueprint,
          });
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم توليد قائمة التراخيص والدوائر الحكومية للمشروع.');
        }}
        onUpdateAuthorityItem={async (input) => {
          await upsertAuthorityItem(authToken, input);
          await refreshOpsState();
        }}
        onAddAuthorityItem={async (input) => {
          if (!dossierProjectId) return;
          await upsertAuthorityItem(authToken, {
            projectId: dossierProjectId,
            ...input,
          });
          await refreshOpsState();
          showToast('تمت إضافة متطلب الجهة الحكومية للمشروع.');
        }}
        onUpdateActualQty={async (item, actualQty) => {
          await upsertBoqItem(authToken, {
            id: item.id,
            tenderId: item.tenderId,
            projectId: item.projectId,
            code: item.code,
            description: item.description,
            category: item.category,
            unit: item.unit,
            estimatedQty: item.estimatedQty,
            actualQty,
            wastePct: item.wastePct,
            materialUnitCost: item.materialUnitCost,
            laborUnitCost: item.laborUnitCost,
            equipmentUnitCost: item.equipmentUnitCost,
            subcontractUnitCost: item.subcontractUnitCost,
            indirectPct: item.indirectPct,
            profitMarginPct: item.profitMarginPct,
            notes: item.notes,
          });
          await refreshOpsState();
          showToast('تم تحديث الكمية المنفذة فعلياً ومقارنة الانحراف.');
        }}
        onSubmitDailyReport={async (input) => {
          await submitDailySiteReport(authToken, input);
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم إغلاق التقرير اليومي للموقع وتوثيقه بزمن الإرسال.');
        }}
        onAmendDailyReport={async (reportId, note) => {
          await amendDailySiteReport(authToken, reportId, note);
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم تسجيل استدراك إضافي على التقرير المغلق.');
        }}
        onCreateChangeOrder={async (input) => {
          const res = await createChangeOrder(authToken, input);
          if (!res.pendingApproval) {
            const targetProj = projects.find((p) => p.id === input.projectId);
            if (targetProj) {
              if (isCloudMode) {
                await updateProjectChangeOrderImpact(
                  targetProj,
                  input.costDelta,
                  input.scheduleDeltaDays
                );
              } else {
                setLocalData((prev) => ({
                  ...prev,
                  projects: prev.projects.map((p) =>
                    p.id === input.projectId
                      ? {
                          ...p,
                          contractValue: Math.max(0, p.contractValue + input.costDelta),
                          scheduleDeltaDays: p.scheduleDeltaDays + input.scheduleDeltaDays,
                        }
                      : p
                  ),
                }));
              }
            }
          }
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast(
            res.pendingApproval
              ? 'تم رفع أمر التغيير إلى لوحة المالك لاعتماد المدير العام.'
              : 'تم اعتماد أمر التغيير وتحديث قيمة العقد والجدول الزمني.'
          );
        }}
        onCreateHandoverRequest={async (input) => {
          await createHandoverRequest(authToken, input);
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم إصدار طلب الفحص والاستلام وإرساله لبوابة الاستشاري.');
        }}
        onDecideHandoverRequest={async (handoverId, decision, consultantNotes, warrantyMonths) => {
          await decideHandoverRequest(authToken, handoverId, {
            decision,
            consultantNotes,
            warrantyMonths,
          });
          await Promise.all([refreshPortalSummary(), refreshOpsState()]);
          showToast('تم تسجيل قرار الاستلام وإشعار الضمان.');
        }}
      />

      {toast && (
        <div
          role="status"
          className="print:hidden fixed bottom-5 left-5 z-50 bg-pine text-ivory-card px-4 py-2.5 rounded-xl border border-pine-hover flex items-center gap-2 text-sm font-semibold"
        >
          <Check className="w-4 h-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
