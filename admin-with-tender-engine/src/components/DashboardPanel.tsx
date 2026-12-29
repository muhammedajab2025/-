import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpLeft,
  BellRing,
  Calculator,
  CheckCircle2,
  Clock,
  Gauge,
  History,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import {
  formatCompactCurrency,
  formatFullCurrency,
  type CountryProfile,
} from '../data/countries';
import {
  CLAIM_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
  ROLE_LABELS,
  isExternalPortalRole,
  resolveUserPermissions,
  type ApprovalKind,
  type ApprovalRequest,
  type AuditCategory,
  type AuditEvent,
  type AuthorizedUser,
  type ChangeOrder,
  type Claim,
  type CompanySubTab,
  type Contract,
  type Employee,
  type Equipment,
  type HandoverRequest,
  type HseLog,
  type InventoryItem,
  type OwnerTargets,
  type PillarKey,
  type Project,
  type PurchaseRequest,
  type StaffMonitorEntry,
  type SubcontractorNotice,
  type SubcontractorTender,
  type Tender,
  type Transaction,
} from '../types/erp';

const APPROVAL_KIND_LABELS: Record<ApprovalKind, string> = {
  subcontractor_qualification: 'تأهيل مقاول باطن',
  subcontractor_bid: 'ترسية عرض باطن',
  subcontractor_claim: 'مستخلص مقاول باطن',
  employee_access: 'تصريح دخول موظف',
  purchase_request: 'طلب شراء مواد',
  change_order: 'أمر تغيير مشروع',
};

const AUDIT_CATEGORY_LABELS: Record<'all' | AuditCategory, string> = {
  all: 'الكل',
  auth: 'دخول وأمان',
  hr_access: 'الكوادر والتصاريح',
  subcontractors: 'مقاولو الباطن',
  approvals: 'القرارات والاعتماد',
  procurement: 'المشتريات والمخازن',
  projects_exec: 'تنفيذ المشاريع',
  external_portal: 'البوابات الخارجية',
  operations: 'العمليات العامة',
};

interface EarlyWarningItem {
  id: string;
  severity: 'critical' | 'warning';
  domain: string;
  title: string;
  detail: string;
  actionLabel: string;
  targetPillar: PillarKey;
  targetCompanyTab?: CompanySubTab;
}

interface DashboardPanelProps {
  country: CountryProfile;
  activeUser: AuthorizedUser;
  projects: Project[];
  tenders: Tender[];
  claims: Claim[];
  employees: Employee[];
  equipment: Equipment[];
  transactions: Transaction[];
  contracts?: Contract[];
  hseLogs?: HseLog[];
  notices?: SubcontractorNotice[];
  openTenders?: SubcontractorTender[];
  approvals?: ApprovalRequest[];
  auditEvents?: AuditEvent[];
  staffAccounts?: StaffMonitorEntry[];
  inventoryItems?: InventoryItem[];
  handoverRequests?: HandoverRequest[];
  changeOrders?: ChangeOrder[];
  purchaseRequests?: PurchaseRequest[];
  ownerTargets?: OwnerTargets;
  onSaveOwnerTargets?: (targets: {
    annualNetProfitTarget: number;
    monthlyOverheadTarget: number;
    minAcceptableMarginPct: number;
  }) => Promise<void>;
  onNavigate: (pillar: PillarKey) => void;
  onNavigateCompanyTab?: (tab: CompanySubTab) => void;
  onApproveClaim: (claim: Claim) => Promise<void>;
  onDecideApproval?: (approvalId: string, decision: 'approved' | 'rejected') => Promise<void>;
  onToggleStaffAccess?: (entry: StaffMonitorEntry, active: boolean) => Promise<void>;
  onOpenModal: (tab: 'tender' | 'project' | 'claim' | 'transaction') => void;
}

function daysUntilDate(dateStr?: string): number | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(parsed);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function formatArabicDateTime(iso?: string): string {
  if (!iso) return 'لم يسجل دخول بعد';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return iso.slice(0, 16).replace('T', ' ');
  }
}

export function DashboardPanel({
  country,
  activeUser,
  projects,
  tenders,
  claims,
  employees,
  equipment,
  transactions,
  contracts = [],
  hseLogs = [],
  notices = [],
  openTenders = [],
  approvals = [],
  auditEvents = [],
  staffAccounts = [],
  inventoryItems = [],
  handoverRequests = [],
  changeOrders = [],
  purchaseRequests = [],
  ownerTargets,
  onSaveOwnerTargets,
  onNavigate,
  onNavigateCompanyTab,
  onApproveClaim,
  onDecideApproval,
  onToggleStaffAccess,
  onOpenModal,
}: DashboardPanelProps) {
  const [approvalsView, setApprovalsView] = useState<'pending' | 'archive'>('pending');
  const [auditFilter, setAuditFilter] = useState<'all' | AuditCategory>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [staffFilter, setStaffFilter] = useState<'all' | 'staff' | 'external'>('all');
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [simTab, setSimTab] = useState<'whatif' | 'target'>('whatif');

  // What-If Simulator inputs
  const [simProjectValue, setSimProjectValue] = useState(25_000_000);
  const [simMarginPct, setSimMarginPct] = useState(16);
  const [simDurationMonths, setSimDurationMonths] = useState(12);
  const [simWorkersNeeded, setSimWorkersNeeded] = useState(45);
  const [simAdvancePct, setSimAdvancePct] = useState(15);

  // Annual Profit Target inputs synced with ownerTargets
  const [targetNetProfit, setTargetNetProfit] = useState(
    ownerTargets?.annualNetProfitTarget ?? 18_500_000
  );
  const [targetMonthlyOverhead, setTargetMonthlyOverhead] = useState(
    ownerTargets?.monthlyOverheadTarget ?? 420_000
  );
  const [targetMinMarginPct, setTargetMinMarginPct] = useState(
    ownerTargets?.minAcceptableMarginPct ?? 14
  );
  const [savingTargets, setSavingTargets] = useState(false);

  useEffect(() => {
    if (ownerTargets) {
      setTargetNetProfit(ownerTargets.annualNetProfitTarget);
      setTargetMonthlyOverhead(ownerTargets.monthlyOverheadTarget);
      setTargetMinMarginPct(ownerTargets.minAcceptableMarginPct);
    }
  }, [ownerTargets]);

  const permissions = resolveUserPermissions(activeUser);
  const isGm = activeUser.role === 'general_manager';
  const canViewFinance = isGm || permissions.canManageFinance;

  const totalInflows = transactions
    .filter((t) => t.kind === 'inflow')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalOutflows = transactions
    .filter((t) => t.kind === 'outflow')
    .reduce((acc, t) => acc + t.amount, 0);
  const netLiquidity = totalInflows - totalOutflows;

  const totalContractValue = projects.reduce((acc, p) => acc + p.contractValue, 0);
  const totalSpentValue = projects.reduce((acc, p) => acc + p.spentValue, 0);
  const monthlyPayroll = employees.reduce((acc, e) => acc + (e.salary || 0), 0);

  const pendingClaimsTotal = claims
    .filter((c) => c.status !== 'collected')
    .reduce((acc, c) => acc + c.amount, 0);

  const presentEmployees = employees.filter((e) => e.attendance !== 'leave').length;
  const attendancePct =
    employees.length > 0 ? Math.round((presentEmployees / employees.length) * 1000) / 10 : 94.2;
  const totalSiteWorkers = projects.reduce((acc, p) => acc + (p.workersCount || 0), 0);

  const operationalEquipment = equipment.filter((e) => e.status === 'operational').length;
  const fleetReadiness =
    equipment.length > 0 ? Math.round((operationalEquipment / equipment.length) * 100) : 0;

  const urgentTenders = tenders.filter((t) => t.urgent && t.stage !== 'awarded');
  const delayedProjects = projects.filter((p) => p.status === 'delayed' || p.scheduleDeltaDays > 0);
  const pendingClaims = claims.filter((c) => c.status === 'pending');
  const pendingApprovals = approvals.filter((a) => a.status === 'pending');
  const decidedApprovals = approvals.filter((a) => a.status !== 'pending');

  const avgProjectProgress =
    projects.length > 0
      ? Math.round(projects.reduce((acc, p) => acc + p.progress, 0) / projects.length)
      : 0;
  const activeTendersValue = tenders
    .filter((t) => t.stage !== 'awarded')
    .reduce((acc, t) => acc + t.value, 0);
  const safeHseDaysMax = projects.reduce((max, p) => Math.max(max, p.hseDays || 0), 0);
  const hsePassedCount = hseLogs.filter((h) => h.status === 'pass').length;
  const hseCompliancePct =
    hseLogs.length > 0 ? Math.round((hsePassedCount / hseLogs.length) * 100) : 100;

  // Capacity & Simulator Deterministic Calculations
  const activeProjectsList = projects.filter((p) => p.status !== 'completed');
  const avgContractSize =
    projects.length > 0 ? Math.round(totalContractValue / projects.length) : 25_000_000;
  const capacityUtilizationPct = Math.min(
    100,
    Math.round(
      ((activeProjectsList.length / Math.max(1, employees.length * 1.8)) * 55) +
        (equipment.length > 0 ? (operationalEquipment / equipment.length) * 35 : 20)
    )
  );

  const simExpectedProfit = Math.round((simProjectValue * simMarginPct) / 100);
  const simAdvanceAmount = Math.round((simProjectValue * simAdvancePct) / 100);
  const simFirstQuarterCost = Math.round(
    ((simProjectValue * (1 - simMarginPct / 100)) / Math.max(1, simDurationMonths)) * 2.5
  );
  const simCashGap = Math.max(0, simFirstQuarterCost - simAdvanceAmount);
  const simLiquidityCovered = netLiquidity + simAdvanceAmount >= simFirstQuarterCost;
  const simLaborGap = Math.max(0, simWorkersNeeded - Math.max(20, Math.round(totalSiteWorkers * 0.2)));
  const simVerdict =
    simLiquidityCovered && simMarginPct >= targetMinMarginPct && simLaborGap <= 25
      ? { label: 'آمن للقبول المباشر', tone: 'pine' as const }
      : simMarginPct < 8 || (!simLiquidityCovered && simCashGap > Math.max(1, netLiquidity) * 0.8)
        ? { label: 'مخاطرة عالية — يتطلب إعادة تسعير أو تمويل', tone: 'terracotta' as const }
        : { label: 'ممكن بشرط رفع الدفعة المقدمة أو استقطاب عمالة', tone: 'amber' as const };

  const requiredAnnualGrossProfit = Math.max(0, targetNetProfit) + targetMonthlyOverhead * 12;
  const requiredAnnualRevenue =
    targetMinMarginPct > 0
      ? Math.round(requiredAnnualGrossProfit / (targetMinMarginPct / 100))
      : requiredAnnualGrossProfit;
  const requiredProjectsCount = Math.max(
    1,
    Math.ceil(requiredAnnualRevenue / Math.max(1_000_000, avgContractSize))
  );
  const annualTargetProgressPct =
    targetNetProfit > 0
      ? Math.min(100, Math.max(0, Math.round((Math.max(0, netLiquidity) / targetNetProfit) * 100)))
      : 0;

  const earlyWarnings = useMemo<EarlyWarningItem[]>(() => {
    const items: EarlyWarningItem[] = [];

    if (isGm) {
      const flaggedAccounts = staffAccounts.filter((acc) => (acc.failedAttempts ?? 0) > 0);
      flaggedAccounts.forEach((acc) => {
        items.push({
          id: `warn_auth_${acc.id}`,
          severity: (acc.failedAttempts ?? 0) >= 3 ? 'critical' : 'warning',
          domain: 'الأمان والدخول',
          title: `محاولات دخول خاطئة على حساب ${acc.name} (@${acc.username})`,
          detail: `${acc.failedAttempts} محاولة فاشلة مسجلة — آخر محاولة ${formatArabicDateTime(acc.lastFailedAt)}`,
          actionLabel: 'مراجعة الحساب',
          targetPillar: 'dashboard',
        });
      });

      staffAccounts.forEach((acc) => {
        if (!acc.expiresAt) return;
        const diff = daysUntilDate(acc.expiresAt);
        if (diff !== null && diff <= 7) {
          items.push({
            id: `warn_exp_${acc.id}`,
            severity: diff <= 0 ? 'critical' : 'warning',
            domain: 'حساب مؤقت',
            title:
              diff < 0
                ? `حساب مؤقت منتهي الصلاحية: ${acc.name} (@${acc.username})`
                : `حساب مؤقت ينتهي خلال ${diff} يوم: ${acc.name}`,
            detail: `تاريخ الانتهاء المحدد: ${acc.expiresAt}`,
            actionLabel: 'مراجعة التصريح',
            targetPillar: 'dashboard',
          });
        }
      });
    }

    // Inventory low stock alerts
    inventoryItems.forEach((inv) => {
      if (inv.quantity <= inv.minThreshold) {
        items.push({
          id: `warn_inv_${inv.id}`,
          severity: inv.quantity === 0 ? 'critical' : 'warning',
          domain: 'المخزون',
          title: `انخفاض مخزون: ${inv.name} (${inv.sku})`,
          detail: `الرصيد الحالي ${inv.quantity} ${inv.unit} مقابل حد أمان ${inv.minThreshold} ${inv.unit} · ${inv.location}`,
          actionLabel: 'المشتريات والمخازن',
          targetPillar: 'company',
          targetCompanyTab: 'procurement',
        });
      }
    });

    // Pending handover inspections
    handoverRequests
      .filter((h) => h.status === 'pending' || h.status === 'modifications_required')
      .forEach((h) => {
        items.push({
          id: `warn_hnd_${h.id}`,
          severity: h.status === 'modifications_required' ? 'critical' : 'warning',
          domain: 'الاستلام والفحص',
          title:
            h.status === 'modifications_required'
              ? `ملاحظات استشاري تتطلب معالجة: ${h.title}`
              : `طلب فحص بانتظار اعتماد الاستشاري: ${h.title}`,
          detail: `${h.projectName} · مقدم الطلب: ${h.requestedBy}`,
          actionLabel: 'ملف المشروع',
          targetPillar: 'projects',
        });
      });

    if (isGm || permissions.canManageContracts) {
      contracts.forEach((c) => {
        if (c.status === 'closed') return;
        const diff = daysUntilDate(c.endDate);
        if (diff !== null && diff <= 30) {
          items.push({
            id: `warn_cnt_${c.id}`,
            severity: diff <= 7 ? 'critical' : 'warning',
            domain: 'العقود',
            title:
              diff < 0
                ? `عقد منتهي الصلاحية: ${c.title}`
                : `عقد يقترب من الانتهاء خلال ${diff} يوم: ${c.title}`,
            detail: `${c.code} · الطرف: ${c.party} · الانتهاء: ${c.endDate}`,
            actionLabel: 'مراجعة العقود',
            targetPillar: 'company',
            targetCompanyTab: 'contracts',
          });
        }
      });
    }

    if (isGm || permissions.canManageTenders) {
      tenders.forEach((t) => {
        if (t.stage === 'awarded') return;
        const diff = daysUntilDate(t.deadline);
        if (t.urgent || (diff !== null && diff <= 7)) {
          items.push({
            id: `warn_tnd_${t.id}`,
            severity: diff !== null && diff <= 2 ? 'critical' : 'warning',
            domain: 'المناقصات',
            title:
              diff !== null && diff < 0
                ? `تجاوز موعد إغلاق المناقصة: ${t.title}`
                : `موعد تسليم قريب: ${t.title}`,
            detail: `${t.code} · الجهة: ${t.client} · الإغلاق: ${t.deadline}`,
            actionLabel: 'فتح المناقصات',
            targetPillar: 'tenders',
          });
        }
      });

      openTenders.forEach((st) => {
        if (st.status !== 'open') return;
        const diff = daysUntilDate(st.deadline);
        if (diff !== null && diff <= 7) {
          items.push({
            id: `warn_stnd_${st.id}`,
            severity: diff <= 2 ? 'critical' : 'warning',
            domain: 'كراسات الباطن',
            title: `إغلاق قريب لمناقصة الباطن: ${st.title}`,
            detail: `${st.code} · ${st.projectName} · الموعد: ${st.deadline}`,
            actionLabel: 'بوابة الباطن',
            targetPillar: 'company',
            targetCompanyTab: 'subcontractors',
          });
        }
      });
    }

    if (isGm || permissions.allowedPillars.includes('projects')) {
      projects.forEach((p) => {
        if (p.status === 'delayed' || p.scheduleDeltaDays > 0) {
          items.push({
            id: `warn_prj_delay_${p.id}`,
            severity: p.scheduleDeltaDays >= 7 ? 'critical' : 'warning',
            domain: 'المشاريع',
            title: `انحراف زمني في مشروع ${p.name}`,
            detail: `تأخر +${p.scheduleDeltaDays} أيام · الإنجاز ${p.progress}% · ${p.milestoneNote ?? ''}`,
            actionLabel: 'متابعة الموقع',
            targetPillar: 'projects',
          });
        }
        const spentPct = p.contractValue > 0 ? Math.round((p.spentValue / p.contractValue) * 100) : 0;
        if (
          (isGm || permissions.canManageProjects || permissions.canManageFinance) &&
          p.contractValue > 0 &&
          spentPct > p.progress + 10 &&
          p.status !== 'completed'
        ) {
          items.push({
            id: `warn_prj_burn_${p.id}`,
            severity: spentPct >= 95 ? 'critical' : 'warning',
            domain: 'ربحية مشروع',
            title: `صرف أسرع من الإنجاز في ${p.name}`,
            detail: `نسبة الصرف ${spentPct}% بينما الإنجاز الفعلي ${p.progress}% (فجوة +${spentPct - p.progress}%)`,
            actionLabel: 'فحص التكلفة',
            targetPillar: 'projects',
          });
        }
      });
    }

    if (isGm || permissions.canManageHse || permissions.canManageProjects) {
      hseLogs.forEach((h) => {
        if (h.status === 'hazard' || h.status === 'observation') {
          items.push({
            id: `warn_hse_${h.id}`,
            severity: h.status === 'hazard' ? 'critical' : 'warning',
            domain: 'السلامة HSE',
            title:
              h.status === 'hazard'
                ? `تنبيه خطر سلامة ميداني: ${h.projectName}`
                : `ملاحظة سلامة مفتوحة: ${h.projectName}`,
            detail: `${h.summary} · المشرف: ${h.inspector} (${h.date})`,
            actionLabel: 'سجل السلامة',
            targetPillar: 'projects',
          });
        }
      });
    }

    if (isGm || permissions.canManageSubcontractors) {
      notices.forEach((n) => {
        if (n.status !== 'resolved') {
          items.push({
            id: `warn_ntc_${n.id}`,
            severity: n.severity === 'hse' || n.status === 'open' ? 'critical' : 'warning',
            domain: 'إنذار مقاول باطن',
            title: `${n.title} — ${n.subcontractorName}`,
            detail: `${n.projectName} · ${n.status === 'responded' ? 'تم الرد وبانتظار الإغلاق' : 'بانتظار رد المقاول'}`,
            actionLabel: 'مراجعة الإنذار',
            targetPillar: 'company',
            targetCompanyTab: 'subcontractors',
          });
        }
      });
    }

    if (isGm || permissions.canManageHrFleet) {
      equipment
        .filter((eq) => eq.status === 'maintenance')
        .forEach((eq) => {
          items.push({
            id: `warn_eqp_${eq.id}`,
            severity: 'warning',
            domain: 'الأسطول والمعدات',
            title: `معدة متوقفة بالصيانة: ${eq.name} (${eq.code})`,
            detail: `الموقع المخصص: ${eq.projectName}`,
            actionLabel: 'سجل الأسطول',
            targetPillar: 'company',
            targetCompanyTab: 'fleet',
          });
        });
    }

    return items.sort((a, b) => (a.severity === b.severity ? 0 : a.severity === 'critical' ? -1 : 1));
  }, [
    isGm,
    permissions,
    staffAccounts,
    inventoryItems,
    handoverRequests,
    contracts,
    tenders,
    openTenders,
    projects,
    hseLogs,
    notices,
    equipment,
  ]);

  const urgentCount =
    urgentTenders.length +
    delayedProjects.length +
    pendingClaims.length +
    pendingApprovals.length +
    changeOrders.filter((c) => c.status === 'pending_gm').length +
    purchaseRequests.filter((p) => p.status === 'pending_gm').length;

  const sortedTx = [...transactions].sort((a, b) => a.date.localeCompare(b.date));
  const curveValues =
    sortedTx.length >= 2
      ? sortedTx.reduce<number[]>((acc, item) => {
          const prev = acc.length > 0 ? acc[acc.length - 1] : 0;
          acc.push(Math.max(0, prev + (item.kind === 'inflow' ? item.amount : -item.amount)));
          return acc;
        }, [])
      : [4, 7, 10, 14];

  const maxVal = Math.max(...curveValues, 1);
  const minVal = Math.min(...curveValues, 0);
  const range = Math.max(maxVal - minVal, 1);
  const width = 190;
  const height = 64;

  const coords = curveValues.map((val, idx) => {
    const x =
      curveValues.length === 1 ? width - 4 : 4 + (idx / (curveValues.length - 1)) * (width - 8);
    const y = 54 - ((val - minVal) / range) * 46;
    return { x: Math.round(x), y: Math.round(y) };
  });

  const linePath = coords.map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x},${pt.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L${coords[coords.length - 1].x},60 L${coords[0].x},60 Z`
      : 'M4,54 L186,6 L186,60 L4,60 Z';
  const lastPt = coords[coords.length - 1] ?? { x: 186, y: 6 };

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditEvents.filter((ev) => {
      if (auditFilter !== 'all' && ev.category !== auditFilter) return false;
      if (!q) return true;
      return (
        ev.actorName.toLowerCase().includes(q) ||
        ev.actorUsername.toLowerCase().includes(q) ||
        ev.action.toLowerCase().includes(q) ||
        ev.details.toLowerCase().includes(q)
      );
    });
  }, [auditEvents, auditFilter, auditSearch]);

  const filteredStaff = useMemo(() => {
    return staffAccounts.filter((acc) => {
      if (staffFilter === 'staff') return !isExternalPortalRole(acc.role);
      if (staffFilter === 'external') return isExternalPortalRole(acc.role);
      return true;
    });
  }, [staffAccounts, staffFilter]);

  const handleWarningNavigate = (item: EarlyWarningItem) => {
    if (item.targetPillar === 'company' && item.targetCompanyTab && onNavigateCompanyTab) {
      onNavigateCompanyTab(item.targetCompanyTab);
      return;
    }
    if (item.targetPillar === 'dashboard') {
      const monitorEl = document.getElementById('gm-staff-monitor');
      if (monitorEl) {
        monitorEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      return;
    }
    onNavigate(item.targetPillar);
  };

  const handleSaveTargetSubmit = async () => {
    if (!onSaveOwnerTargets) return;
    setSavingTargets(true);
    try {
      await onSaveOwnerTargets({
        annualNetProfitTarget: targetNetProfit,
        monthlyOverheadTarget: targetMonthlyOverhead,
        minAcceptableMarginPct: targetMinMarginPct,
      });
    } finally {
      setSavingTargets(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Executive 3-Card Bento Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {canViewFinance ? (
          <article className="lg:col-span-6 h-full bg-travertine border border-sand-border rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h4 className="font-title text-lg font-semibold text-ink-dark">السيولة والربحية النقدية</h4>
                <p className="text-[13px] text-ink-mid">
                  التدفق النقدي بـ{country.currencyName} · ضريبة القيمة المضافة {country.vatRate}%
                </p>
              </div>
              <span className="text-xs font-semibold bg-pine-tint text-pine px-2.5 py-1 rounded-full tabular-nums whitespace-nowrap">
                {country.currencyCode}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex flex-col gap-1">
                <p className="font-display text-3xl md:text-[38px] md:leading-[46px] font-extrabold text-pine tabular-nums">
                  {formatCompactCurrency(netLiquidity, country)}
                </p>
                <p className="text-[13px] text-ink-mid tabular-nums">
                  تحت التحصيل: {formatCompactCurrency(pendingClaimsTotal, country)} • التزامات:{' '}
                  {formatCompactCurrency(totalOutflows, country)}
                </p>
              </div>
              <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="none" aria-hidden="true" className="shrink-0">
                <path d={areaPath} fill="#E3EDE9" />
                <path d={linePath} stroke="#12372A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx={lastPt.x} cy={lastPt.y} r="4.5" fill="#B84A27" />
              </svg>
            </div>
          </article>
        ) : (
          <article className="lg:col-span-6 h-full bg-travertine border border-sand-border rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h4 className="font-title text-lg font-semibold text-ink-dark">موقف الإنجاز والتنفيذ الهندسي</h4>
                <p className="text-[13px] text-ink-mid">
                  متوسط نسبة التقدم الفعلي عبر جميع المواقع النشطة
                </p>
              </div>
              <span className="text-xs font-semibold bg-pine-tint text-pine px-2.5 py-1 rounded-full tabular-nums">
                {projects.length} مواقع
              </span>
            </div>
            <div className="flex flex-col gap-2">
              <p className="font-display text-3xl md:text-[38px] md:leading-[46px] font-extrabold text-pine tabular-nums">
                {avgProjectProgress}%
              </p>
              <div className="w-full h-2.5 bg-sand-soft rounded-full overflow-hidden">
                <div
                  className="h-full bg-pine rounded-full transition-all duration-200"
                  style={{ width: `${Math.min(100, avgProjectProgress)}%` }}
                />
              </div>
              <p className="text-[13px] text-ink-mid tabular-nums">
                مشاريع متأخرة: {delayedProjects.length} · مستخلصات معلقة: {pendingClaims.length} · سلامة {hseCompliancePct}%
              </p>
            </div>
          </article>
        )}

        <article className="lg:col-span-3 h-full bg-travertine border border-sand-border rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-title text-lg font-semibold text-ink-dark">نبض المواقع والطاقة</h4>
            <span className="font-mono text-xs text-pine">{capacityUtilizationPct}% إشغال</span>
          </div>
          <div className="flex flex-col gap-2">
            <p className="font-display text-3xl md:text-[38px] md:leading-[46px] font-extrabold text-ink-dark tabular-nums">
              {attendancePct}%
            </p>
            <div className="w-full h-2.5 bg-sand-soft rounded-full overflow-hidden">
              <div
                className="h-full bg-pine rounded-full transition-all duration-200"
                style={{ width: `${Math.min(100, attendancePct)}%` }}
              />
            </div>
            <p className="text-[13px] text-ink-mid tabular-nums">
              {totalSiteWorkers} عامل حاضر في {projects.length} مواقع · جاهزية {fleetReadiness}% ({safeHseDaysMax} يوم آمن)
            </p>
          </div>
        </article>

        <article className="lg:col-span-3 h-full bg-terracotta-tint border border-terracotta rounded-2xl p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-2">
            <h4 className="font-title text-lg font-semibold text-ink-dark">قرارات عاجلة</h4>
            <span className="text-xs font-semibold bg-terracotta text-ivory-card px-2.5 py-1 rounded-full tabular-nums whitespace-nowrap">
              {urgentCount} مهام
            </span>
          </div>
          <p className="text-[13px] text-ink-dark leading-5">
            {urgentCount > 0
              ? `متابعة ${pendingApprovals.length} طلبات اعتماد، و${pendingClaims.length} مستخلصات، و${delayedProjects.length} مشاريع متأخرة.`
              : 'جميع المستخلصات والمناقصات والموافقات محدثة ومستقرة دون قرارات متأخرة.'}
          </p>
          <button
            type="button"
            onClick={() =>
              onNavigate(
                permissions.allowedPillars.includes('tenders')
                  ? 'tenders'
                  : permissions.allowedPillars.includes('projects')
                    ? 'projects'
                    : 'company'
              )
            }
            className="w-full py-2 px-4 rounded-full bg-terracotta text-ivory-card text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            {permissions.allowedPillars.includes('tenders')
              ? 'معالجة المناقصات'
              : permissions.allowedPillars.includes('projects')
                ? 'متابعة المواقع'
                : 'مركز العمليات'}
          </button>
        </article>
      </div>

      {/* Owner 10 Core Daily Questions Scorecard (GM Only) */}
      {isGm && (
        <div className="flex flex-col gap-3 pt-2 border-t border-sand-soft">
          <div className="flex items-center justify-between gap-2">
            <h4 className="font-title text-base font-semibold text-ink-dark">
              ملخص المالك الفوري — إجابات الأسئلة العشرة اليومية
            </h4>
            <span className="text-xs font-mono text-ink-soft tabular-nums">
              تحديث حي من قاعدة التشغيل
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              {
                q: '1. صافي المركز النقدي',
                v: formatCompactCurrency(netLiquidity, country),
                sub: netLiquidity >= 0 ? 'فائض تشغيلي' : 'عجز نقدي',
              },
              {
                q: '2. حجم العقود vs المنصرف',
                v: `${formatCompactCurrency(totalContractValue, country)}`,
                sub: `المنصرف ${formatCompactCurrency(totalSpentValue, country)}`,
              },
              {
                q: '3. مستحقات تحت التحصيل',
                v: formatCompactCurrency(pendingClaimsTotal, country),
                sub: `${pendingClaims.length} مستخلص معلق`,
              },
              {
                q: '4. الرواتب والتدفقات الخارجة',
                v: formatCompactCurrency(monthlyPayroll, country),
                sub: `رواتب ${employees.length} موظف/شهر`,
              },
              {
                q: '5. حالة المواقع والتنفيذ',
                v: `${projects.length - delayedProjects.length} سليم / ${delayedProjects.length} متأخر`,
                sub: `متوسط إنجاز ${avgProjectProgress}%`,
              },
              {
                q: '6. أخطر إنذار مبكر',
                v: `${earlyWarnings.filter((w) => w.severity === 'critical').length} حرج`,
                sub: earlyWarnings[0]?.domain ?? 'الوضع مستقر',
              },
              {
                q: '7. إنتاجية العقد للعمالة',
                v: formatCompactCurrency(
                  Math.round(totalContractValue / Math.max(1, totalSiteWorkers)),
                  country
                ),
                sub: 'متوسط تغطية العامل',
              },
              {
                q: '8. طلبات الاعتماد والترسية',
                v: `${pendingApprovals.length} معلق`,
                sub: `${changeOrders.filter((c) => c.status === 'pending_gm').length} تغيير · ${purchaseRequests.filter((p) => p.status === 'pending_gm').length} شراء`,
              },
              {
                q: '9. عطاءات ومناقصات جديدة',
                v: formatCompactCurrency(activeTendersValue, country),
                sub: `${tenders.filter((t) => t.stage !== 'awarded').length} فرصة قيد الدراسة`,
              },
              {
                q: '10. تحقق هدف الربح السنوي',
                v: `${annualTargetProgressPct}%`,
                sub: `الهدف ${formatCompactCurrency(targetNetProfit, country)}`,
              },
            ].map((item) => (
              <div
                key={item.q}
                className="bg-travertine border border-sand-border rounded-2xl p-3.5 flex flex-col gap-1"
              >
                <span className="text-[11px] text-ink-soft font-semibold">{item.q}</span>
                <span className="text-sm font-bold text-ink-dark tabular-nums">{item.v}</span>
                <span className="text-[11px] text-pine truncate">{item.sub}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Owner Deterministic Simulator: What-If Project + Annual Profit Target (GM Only) */}
      {isGm && (
        <section className="border border-sand-border rounded-2xl bg-travertine p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Gauge className="w-5 h-5 text-pine" />
              <div>
                <h4 className="font-title text-base font-bold text-ink-dark">
                  محاكي قرارات المالك: الطاقة الاستيعابية · ماذا لو؟ · هدف الربح السنوي
                </h4>
                <p className="text-xs text-ink-mid">
                  حسابات مالية وتشغيلية حتمية من أرقام الشركة الفعلية قبل توقيع أي عقد جديد
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSimTab('whatif')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  simTab === 'whatif'
                    ? 'bg-pine text-ivory-card'
                    : 'bg-ivory-card border border-sand-border text-ink-mid hover:border-pine'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span>محاكي: ماذا لو قبلنا مشروعاً جديداً؟</span>
              </button>
              <button
                type="button"
                onClick={() => setSimTab('target')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  simTab === 'target'
                    ? 'bg-pine text-ivory-card'
                    : 'bg-ivory-card border border-sand-border text-ink-mid hover:border-pine'
                }`}
              >
                <Target className="w-3.5 h-3.5" />
                <span>حاسبة هدف الربح السنوي</span>
              </button>
            </div>
          </div>

          {simTab === 'whatif' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 bg-ivory-card border border-sand-border rounded-2xl p-4">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">قيمة المشروع ({country.currencyCode})</span>
                  <input
                    type="number"
                    min={100000}
                    step={500000}
                    value={simProjectValue}
                    onChange={(e) => setSimProjectValue(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">هامش الربح المتوقع (%)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={simMarginPct}
                    onChange={(e) => setSimMarginPct(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">المدة الزمنية (شهر)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={simDurationMonths}
                    onChange={(e) => setSimDurationMonths(Math.max(1, Number(e.target.value) || 1))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">العمالة المطلوبة (عامل)</span>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={simWorkersNeeded}
                    onChange={(e) => setSimWorkersNeeded(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">الدفعة المقدمة (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={simAdvancePct}
                    onChange={(e) => setSimAdvancePct(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <div className="flex flex-col justify-center gap-0.5 text-xs bg-travertine rounded-xl px-3 py-2 border border-sand-soft">
                  <span className="text-ink-soft">السيولة المتاحة الآن</span>
                  <span className="font-bold text-pine tabular-nums">
                    {formatCompactCurrency(netLiquidity, country)}
                  </span>
                </div>
              </div>

              <div className="lg:col-span-5 bg-ivory-card border border-sand-border rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink-mid">توصية المحاكي التنفيذي</span>
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      simVerdict.tone === 'pine'
                        ? 'bg-pine-tint text-pine'
                        : simVerdict.tone === 'terracotta'
                          ? 'bg-terracotta text-ivory-card'
                          : 'bg-terracotta-tint text-terracotta'
                    }`}
                  >
                    {simVerdict.label}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-travertine border border-sand-soft">
                    <span className="text-ink-soft block">صافي الربح المتوقع</span>
                    <strong className="text-pine tabular-nums text-sm">
                      {formatFullCurrency(simExpectedProfit, country)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-travertine border border-sand-soft">
                    <span className="text-ink-soft block">سيولة التأسيس (أول 75 يوماً)</span>
                    <strong className="text-ink-dark tabular-nums text-sm">
                      {formatFullCurrency(simFirstQuarterCost, country)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-travertine border border-sand-soft">
                    <span className="text-ink-soft block">الفجوة النقدية بعد الدفعة</span>
                    <strong
                      className={`tabular-nums text-sm ${
                        simLiquidityCovered ? 'text-pine' : 'text-terracotta'
                      }`}
                    >
                      {simCashGap === 0 ? 'مغطاة بالكامل' : formatFullCurrency(simCashGap, country)}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded-xl bg-travertine border border-sand-soft">
                    <span className="text-ink-soft block">فجوة العمالة الإضافية</span>
                    <strong
                      className={`tabular-nums text-sm ${
                        simLaborGap === 0 ? 'text-pine' : 'text-terracotta'
                      }`}
                    >
                      {simLaborGap === 0 ? 'مغطى بالطاقم الحالي' : `+${simLaborGap} عامل إضافي`}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 bg-ivory-card border border-sand-border rounded-2xl p-4">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">هدف الربح الصافي السنوي</span>
                  <input
                    type="number"
                    min={100000}
                    step={500000}
                    value={targetNetProfit}
                    onChange={(e) => setTargetNetProfit(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">المصاريف الإدارية الشهرية</span>
                  <input
                    type="number"
                    min={0}
                    step={25000}
                    value={targetMonthlyOverhead}
                    onChange={(e) => setTargetMonthlyOverhead(Math.max(0, Number(e.target.value) || 0))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold text-ink-dark">متوسط هامش الربح المستهدف (%)</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={targetMinMarginPct}
                    onChange={(e) => setTargetMinMarginPct(Math.max(1, Number(e.target.value) || 1))}
                    className="bg-travertine border border-sand-border rounded-xl px-3 py-2 text-xs font-mono tabular-nums focus:border-pine focus:outline-none"
                  />
                </label>
                {onSaveOwnerTargets && (
                  <div className="sm:col-span-3 flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={savingTargets}
                      onClick={() => void handleSaveTargetSubmit()}
                      className="px-4 py-1.5 rounded-full bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover disabled:opacity-60"
                    >
                      {savingTargets ? 'جاري الحفظ...' : 'حفظ هدف المالك السنوي'}
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-ivory-card border border-sand-border rounded-2xl p-4 flex flex-col gap-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink-mid">حجم الأعمال السنوي المطلوب لتحقيق الهدف</span>
                  <strong className="text-pine text-base font-extrabold tabular-nums">
                    {formatCompactCurrency(requiredAnnualRevenue, country)}
                  </strong>
                </div>
                <p className="text-ink-mid leading-5">
                  لتغطية مصاريف إدارية سنوية ({formatCompactCurrency(targetMonthlyOverhead * 12, country)}) وتحقيق صافي ربح{' '}
                  <strong>{formatCompactCurrency(targetNetProfit, country)}</strong> بهامش {targetMinMarginPct}%، تحتاج الشركة إلى نحو{' '}
                  <strong className="text-pine">{requiredProjectsCount} مشاريع</strong> بمتوسط عقد {formatCompactCurrency(avgContractSize, country)}.
                </p>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Automatic Early Warning Radar */}
      <div className="flex flex-col gap-3 pt-2 border-t border-sand-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-terracotta" />
            <h4 className="font-title text-base font-semibold text-ink-dark">
              رادار الإنذار المبكر التلقائي
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-terracotta-tint text-terracotta text-xs font-semibold tabular-nums">
              {earlyWarnings.filter((w) => w.severity === 'critical').length} حرج
            </span>
            <span className="px-3 py-1 rounded-full bg-sand-soft text-ink-dark text-xs font-semibold tabular-nums">
              {earlyWarnings.length} إجمالي الإنذارات
            </span>
          </div>
        </div>

        <div className="border border-sand-border rounded-2xl bg-travertine divide-y divide-sand-soft max-h-80 overflow-y-auto">
          {earlyWarnings.map((item) => (
            <div
              key={item.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="min-w-0 flex flex-col gap-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${
                      item.severity === 'critical'
                        ? 'bg-terracotta text-ivory-card'
                        : 'bg-terracotta-tint text-terracotta'
                    }`}
                  >
                    {item.severity === 'critical' ? 'حرج' : 'تنبيه مبكر'}
                  </span>
                  <span className="text-[11px] font-semibold text-ink-soft">
                    {item.domain} ·
                  </span>
                  <span className="text-sm font-semibold text-ink-dark">{item.title}</span>
                </div>
                <p className="text-xs text-ink-mid">{item.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => handleWarningNavigate(item)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-sand-border bg-ivory-card text-xs font-semibold text-pine hover:border-pine whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                <span>{item.actionLabel}</span>
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {earlyWarnings.length === 0 && (
            <div className="p-4 flex items-center gap-2 text-xs text-pine font-semibold">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>لا توجد إنذارات مبكرة حرجة؛ العقود، المخزون، المناقصات، المشاريع والسلامة في الوضع الآمن.</span>
            </div>
          )}
        </div>
      </div>

      {/* Country Regulatory Standards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 py-4 px-5 rounded-2xl bg-travertine border border-sand-border text-xs">
        <div className="flex flex-col gap-0.5">
          <span className="text-ink-soft">النظام والمنصة المعتمدة</span>
          <span className="font-semibold text-ink-dark">{country.tenderPlatform}</span>
          <span className="text-ink-mid">{country.tenderAuthority}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-ink-soft">تصنيف المقاول وكود البناء</span>
          <span className="font-semibold text-pine">{country.contractorGrade}</span>
          <span className="text-ink-mid">{country.buildingCode}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-ink-soft">الضرائب والضمان الابتدائي</span>
          <span className="font-semibold text-ink-dark tabular-nums">
            ضريبة القيمة المضافة: {country.vatRate}%
          </span>
          <span className="text-ink-mid tabular-nums">
            الضمان الابتدائي القياسي: {country.defaultBidBondPct}%
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-ink-soft">الجهة العمالية والتأمينات</span>
          <span className="font-semibold text-ink-dark">{country.laborAuthority}</span>
          <span className="text-ink-mid">العملة: {country.currencyName} ({country.currencySymbol})</span>
        </div>
      </div>

      {/* Owner / GM Final Approval Alerts Queue + Archive */}
      <div className="flex flex-col gap-3 pt-2 border-t border-sand-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-terracotta" />
            <h4 className="font-title text-base font-semibold text-ink-dark">
              تنبيهات واعتمادات صاحب العمل / المالك
            </h4>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setApprovalsView('pending')}
              className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums transition-colors ${
                approvalsView === 'pending'
                  ? 'bg-terracotta text-ivory-card'
                  : 'bg-travertine border border-sand-border text-ink-mid hover:border-pine'
              }`}
            >
              بانتظار القرار ({pendingApprovals.length})
            </button>
            <button
              type="button"
              onClick={() => setApprovalsView('archive')}
              className={`px-3 py-1 rounded-full text-xs font-semibold tabular-nums transition-colors ${
                approvalsView === 'archive'
                  ? 'bg-pine text-ivory-card'
                  : 'bg-travertine border border-sand-border text-ink-mid hover:border-pine'
              }`}
            >
              أرشيف القرارات ({decidedApprovals.length})
            </button>
          </div>
        </div>

        <div className="divide-y divide-sand-soft border border-sand-border rounded-2xl bg-travertine overflow-hidden">
          {approvalsView === 'pending' ? (
            <>
              {pendingApprovals.map((apr) => (
                <div
                  key={apr.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-pine-tint text-pine text-[11px] font-semibold">
                        {APPROVAL_KIND_LABELS[apr.kind] ?? apr.kind}
                      </span>
                      <span className="font-semibold text-sm text-ink-dark">{apr.title}</span>
                    </div>
                    <p className="text-xs text-ink-mid">
                      {apr.summary} · مقدّم الطلب: {apr.requestedBy}
                      {typeof apr.amount === 'number' && apr.amount !== 0
                        ? ` · القيمة: ${formatFullCurrency(apr.amount, country)}`
                        : ''}
                    </p>
                  </div>

                  {isGm && onDecideApproval ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void onDecideApproval(apr.id, 'approved')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void onDecideApproval(apr.id, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-terracotta bg-ivory-card text-terracotta text-xs font-semibold hover:bg-terracotta-tint whitespace-nowrap"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض</span>
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sand-soft text-ink-mid text-[11px] font-semibold whitespace-nowrap shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>بانتظار موافقة صاحب العمل</span>
                    </span>
                  )}
                </div>
              ))}

              {pendingApprovals.length === 0 && (
                <div className="p-4 text-xs text-ink-mid">
                  لا توجد تنبيهات اعتماد معلقة للمشتريات أو أوامر التغيير أو مقاولي الباطن حالياً.
                </div>
              )}
            </>
          ) : (
            <>
              {decidedApprovals.slice(0, 20).map((apr) => (
                <div
                  key={apr.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          apr.status === 'approved'
                            ? 'bg-pine-tint text-pine'
                            : 'bg-terracotta-tint text-terracotta'
                        }`}
                      >
                        {apr.status === 'approved' ? 'معتمد' : 'مرفوض'}
                      </span>
                      <span className="text-xs font-semibold text-ink-soft">
                        {APPROVAL_KIND_LABELS[apr.kind] ?? apr.kind}
                      </span>
                      <span className="font-semibold text-sm text-ink-dark">{apr.title}</span>
                    </div>
                    <p className="text-xs text-ink-mid">
                      {apr.decisionNote ?? apr.summary}
                      {typeof apr.amount === 'number' && apr.amount !== 0
                        ? ` · ${formatFullCurrency(apr.amount, country)}`
                        : ''}
                    </p>
                  </div>
                  <span className="text-[11px] text-ink-soft tabular-nums whitespace-nowrap shrink-0">
                    {formatArabicDateTime(apr.decidedAt ?? apr.createdAt)}
                  </span>
                </div>
              ))}

              {decidedApprovals.length === 0 && (
                <div className="p-4 text-xs text-ink-mid">
                  لم يتم تسجيل أي قرارات سابقة في الأرشيف بعد.
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* GM-Only Staff Login Monitor & Complete Real-Time Audit Log */}
      {isGm && (
        <div
          id="gm-staff-monitor"
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-sand-soft"
        >
          {/* Staff & External Login Monitor */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-pine" />
                <h4 className="font-title text-base font-semibold text-ink-dark">
                  مراقب دخول الموظفين والأطراف الخارجية
                </h4>
              </div>
              <div className="flex items-center gap-1">
                {(
                  [
                    { key: 'all', label: 'الكل' },
                    { key: 'staff', label: 'الكوادر' },
                    { key: 'external', label: 'البوابات الخارجية' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStaffFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                      staffFilter === tab.key
                        ? 'bg-pine text-ivory-card'
                        : 'bg-travertine border border-sand-border text-ink-mid hover:border-pine'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-sand-border rounded-2xl bg-travertine divide-y divide-sand-soft max-h-96 overflow-y-auto">
              {filteredStaff.map((acc) => {
                const isSelf = acc.id === activeUser.id;
                const canToggle = Boolean(onToggleStaffAccess) && !isSelf && acc.id !== 'usr_env_gm';
                const hasFailed = (acc.failedAttempts ?? 0) > 0;
                const expDiff = daysUntilDate(acc.expiresAt);
                const isExpired = expDiff !== null && expDiff < 0;
                return (
                  <div key={acc.id} className="p-3.5 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex flex-col gap-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            acc.active && !isExpired
                              ? 'bg-pine-tint text-pine'
                              : 'bg-terracotta-tint text-terracotta'
                          }`}
                        >
                          {acc.active && !isExpired ? (
                            <UserCheck className="w-3 h-3" />
                          ) : (
                            <UserX className="w-3 h-3" />
                          )}
                          <span>
                            {isExpired
                              ? 'منتهي الصلاحية'
                              : acc.active
                                ? 'مسموح بالدخول'
                                : 'موقوف / معلق'}
                          </span>
                        </span>
                        <span className="text-sm font-semibold text-ink-dark truncate">{acc.name}</span>
                        <span className="font-mono text-[11px] text-ink-soft">@{acc.username}</span>
                      </div>
                      <p className="text-[11px] text-ink-mid">
                        {ROLE_LABELS[acc.role]}
                        {acc.expiresAt ? ` · ينتهي: ${acc.expiresAt}` : ''}
                        {acc.customAllowedPillars && acc.customAllowedPillars.length > 0
                          ? ` · ${acc.customAllowedPillars.length} محاور`
                          : ''}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-soft tabular-nums">
                        <span>آخر دخول: {formatArabicDateTime(acc.lastLoginAt)}</span>
                        {acc.lastLoginIp && <span>· {acc.lastLoginIp}</span>}
                        {hasFailed && (
                          <span className="px-2 py-0.5 rounded-full bg-terracotta text-ivory-card text-[10px] font-semibold">
                            {acc.failedAttempts} محاولة فاشلة
                          </span>
                        )}
                      </div>
                    </div>

                    {canToggle && onToggleStaffAccess && (
                      <button
                        type="button"
                        disabled={busyAccountId === acc.id}
                        onClick={() => {
                          setBusyAccountId(acc.id);
                          void onToggleStaffAccess(acc, !acc.active).finally(() =>
                            setBusyAccountId(null)
                          );
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          acc.active
                            ? 'border border-terracotta bg-ivory-card text-terracotta hover:bg-terracotta-tint'
                            : 'bg-pine text-ivory-card hover:bg-pine-hover'
                        }`}
                      >
                        {busyAccountId === acc.id
                          ? 'جاري...'
                          : acc.active
                            ? 'إيقاف فوري'
                            : 'تفعيل'}
                      </button>
                    )}
                  </div>
                );
              })}

              {filteredStaff.length === 0 && (
                <div className="p-4 text-xs text-ink-mid">لا توجد حسابات مطابقة للتصنيف المحدد.</div>
              )}
            </div>
          </div>

          {/* Real-Time Complete Activity & Audit Feed */}
          <div className="lg:col-span-7 flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-pine" />
                <h4 className="font-title text-base font-semibold text-ink-dark">
                  سجل الحركات اللحظي على كامل المنصة
                </h4>
              </div>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-ink-soft absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="بحث بالاسم أو الحركة..."
                  className="bg-travertine border border-sand-border rounded-full pr-8 pl-3 py-1 text-xs text-ink-dark focus:border-pine focus:outline-none w-48"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(AUDIT_CATEGORY_LABELS) as ('all' | AuditCategory)[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAuditFilter(cat)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    auditFilter === cat
                      ? 'bg-pine text-ivory-card'
                      : 'bg-travertine border border-sand-border text-ink-mid hover:border-pine'
                  }`}
                >
                  {AUDIT_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="border border-sand-border rounded-2xl bg-travertine divide-y divide-sand-soft max-h-96 overflow-y-auto">
              {filteredAudit.slice(0, 60).map((ev) => (
                <div key={ev.id} className="p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`text-[11px] font-bold ${
                          ev.severity === 'critical'
                            ? 'text-terracotta'
                            : ev.severity === 'warning'
                              ? 'text-terracotta'
                              : 'text-pine'
                        }`}
                      >
                        [{ev.severity === 'critical' ? 'حرج' : ev.severity === 'warning' ? 'تنبيه' : 'عملية'}]
                      </span>
                      <span className="text-xs font-bold text-ink-dark">{ev.action}</span>
                      <span className="text-[11px] font-semibold text-ink-soft">
                        · {AUDIT_CATEGORY_LABELS[ev.category] ?? ev.category}
                      </span>
                    </div>
                    <p className="text-xs text-ink-mid">{ev.details}</p>
                    <p className="text-[11px] text-ink-soft">
                      بواسطة: {ev.actorName} (@{ev.actorUsername})
                      {ev.ip ? ` · ${ev.ip}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-ink-soft tabular-nums whitespace-nowrap shrink-0">
                    <History className="w-3 h-3" />
                    <span>{formatArabicDateTime(ev.createdAt)}</span>
                  </div>
                </div>
              ))}

              {filteredAudit.length === 0 && (
                <div className="p-5 text-xs text-ink-mid">
                  لا توجد حركات مسجلة ضمن هذا التصنيف حتى الآن.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Operational Action Queue & Project Profitability Watch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2 border-t border-sand-soft">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className="font-title text-base font-semibold text-ink-dark">اعتمادات المستخلصات والعاجل</h4>
            {(permissions.canApproveClaims || permissions.canManageProjects) && (
              <button
                type="button"
                onClick={() => onOpenModal('claim')}
                className="text-xs font-semibold text-pine hover:underline whitespace-nowrap"
              >
                + رفع مستخلص
              </button>
            )}
          </div>

          <div className="divide-y divide-sand-soft border border-sand-border rounded-2xl bg-travertine overflow-hidden">
            {pendingClaims.map((claim) => {
              const withinLimit = claim.amount <= activeUser.approvalLimit;
              const canApproveThis = permissions.canApproveClaims && withinLimit;
              return (
                <div key={claim.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-ink-dark">
                      <Clock className="w-4 h-4 text-terracotta shrink-0" />
                      <span className="truncate">
                        مستخلص {claim.claimNumber} · {claim.projectName}
                      </span>
                    </div>
                    <span className="text-xs text-ink-mid tabular-nums">
                      {formatFullCurrency(claim.amount, country)} · استحقاق {claim.dueDate} · {CLAIM_STATUS_LABELS[claim.status]}
                    </span>
                  </div>
                  {canApproveThis ? (
                    <button
                      type="button"
                      onClick={() => void onApproveClaim(claim)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>اعتماد</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sand-soft text-ink-mid text-[11px] font-semibold whitespace-nowrap shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>{permissions.canApproveClaims ? 'يتجاوز السقف' : 'للعرض فقط'}</span>
                    </span>
                  )}
                </div>
              );
            })}

            {delayedProjects.map((proj) => (
              <div key={proj.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex flex-col gap-0.5">
                  <span className="text-sm font-semibold text-ink-dark truncate">{proj.name}</span>
                  <span className="text-xs text-terracotta tabular-nums">
                    انحراف زمني +{proj.scheduleDeltaDays} أيام · {proj.milestoneNote}
                  </span>
                </div>
                {permissions.allowedPillars.includes('projects') && (
                  <button
                    type="button"
                    onClick={() => onNavigate('projects')}
                    className="px-3 py-1.5 rounded-full border border-sand-border bg-ivory-card text-ink-dark text-xs font-semibold hover:border-pine whitespace-nowrap shrink-0"
                  >
                    متابعة
                  </button>
                )}
              </div>
            ))}

            {pendingClaims.length === 0 && delayedProjects.length === 0 && (
              <div className="p-5 text-xs text-ink-mid">لا توجد مستخلصات معلقة أو مشاريع متأخرة حالياً.</div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className="font-title text-base font-semibold text-ink-dark">
              مراقب ربحية المشاريع النشطة
            </h4>
            {permissions.canManageFinance && (
              <button
                type="button"
                onClick={() => onOpenModal('transaction')}
                className="text-xs font-semibold text-pine hover:underline whitespace-nowrap"
              >
                + تسجيل حركة مالية
              </button>
            )}
          </div>

          <div className="border border-sand-border rounded-2xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-sand-soft text-xs text-ink-soft">
                  <th className="py-3 px-4 font-semibold">المشروع</th>
                  <th className="py-3 px-4 font-semibold">العقد / المنصرف</th>
                  <th className="py-3 px-4 font-semibold">الإنجاز مقابل الصرف</th>
                  <th className="py-3 px-4 font-semibold">الوضع المالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {projects.slice(0, 6).map((project) => {
                  const spentPct =
                    project.contractValue > 0
                      ? Math.round((project.spentValue / project.contractValue) * 100)
                      : 0;
                  const burnAlert = spentPct > project.progress + 10 && project.status !== 'completed';
                  const estMargin = project.contractValue - project.spentValue;
                  return (
                    <tr key={project.id} className="hover:bg-ivory-card/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink-dark">{project.name}</div>
                        <div className="text-xs text-ink-soft">
                          {project.code} · {project.location}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-dark whitespace-nowrap">
                        <div>{formatCompactCurrency(project.contractValue, country)}</div>
                        <div className="text-ink-soft">
                          صرف: {formatCompactCurrency(project.spentValue, country)} ({spentPct}%)
                        </div>
                      </td>
                      <td className="py-3 px-4 tabular-nums">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 bg-sand-soft rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${burnAlert ? 'bg-terracotta' : 'bg-pine'}`}
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold text-pine">{project.progress}%</span>
                        </div>
                        {burnAlert && (
                          <span className="text-[11px] font-semibold text-terracotta">
                            تحذير: الصرف يسبق الإنجاز
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <div className={project.status === 'delayed' ? 'text-terracotta font-semibold' : 'text-pine font-semibold'}>
                          {PROJECT_STATUS_LABELS[project.status]}
                          {project.scheduleDeltaDays > 0 ? ` (+${project.scheduleDeltaDays} أيام)` : ''}
                        </div>
                        <div className="text-[11px] text-ink-soft tabular-nums">
                          متبقي بالعقد: {formatCompactCurrency(estMargin, country)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
