import { useEffect, useState, type FormEvent } from 'react';
import {
  Boxes,
  Building,
  Calculator,
  FileText,
  Handshake,
  KeyRound,
  Landmark,
  Plus,
  QrCode,
  Search,
  Stamp,
  Trash2,
  Truck,
  Users,
  UsersRound,
} from 'lucide-react';
import {
  formatCompactCurrency,
  formatFullCurrency,
  type CountryProfile,
} from '../data/countries';
import type { CompanyPortalSummary } from '../services/portalService';
import {
  ATTENDANCE_LABELS,
  CONTRACT_STATUS_LABELS,
  CONTRACT_TYPE_LABELS,
  DEPARTMENT_LABELS,
  EMPLOYEE_ROLE_OPTIONS,
  EQUIPMENT_STATUS_LABELS,
  ROLE_LABELS,
  resolveUserPermissions,
  type AttendanceStatus,
  type AuthorizedUser,
  type Claim,
  type CompanyIdentity,
  type CompanySubTab,
  type Contract,
  type ContractStatus,
  type Employee,
  type Equipment,
  type EquipmentStatus,
  type ExternalParty,
  type ExternalPartyKind,
  type HseLog,
  type InventoryItem,
  type NoticeSeverity,
  type Project,
  type PurchaseOrder,
  type PurchaseRequest,
  type RateAnalysisTemplate,
  type SubcontractorTenderVisibility,
  type Tender,
  type Transaction,
  type UserRole,
} from '../types/erp';
import { ExternalPartiesPanel } from './ExternalPartiesPanel';
import { IdentityAndUsersPanel, type LetterPreset } from './IdentityAndUsersPanel';
import { ProcurementPanel } from './ProcurementPanel';
import { QrTagModal } from './QrTagModal';
import { RateAnalysisLibraryPanel } from './RateAnalysisLibraryPanel';
import { SubcontractorsPanel } from './SubcontractorsPanel';

interface CompanyPanelProps {
  country: CountryProfile;
  activeUser: AuthorizedUser;
  identity: CompanyIdentity;
  authorizedUsers: AuthorizedUser[];
  projects: Project[];
  claims: Claim[];
  tenders: Tender[];
  hseLogs: HseLog[];
  employees: Employee[];
  equipment: Equipment[];
  contracts: Contract[];
  transactions: Transaction[];
  portal: CompanyPortalSummary | null;
  inventoryItems?: InventoryItem[];
  purchaseRequests?: PurchaseRequest[];
  purchaseOrders?: PurchaseOrder[];
  externalParties?: ExternalParty[];
  rateLibrary?: RateAnalysisTemplate[];
  requestedTab?: CompanySubTab | null;
  letterPreset?: LetterPreset | null;
  onSaveIdentity: (
    next: Omit<CompanyIdentity, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onCreateUser: (
    next: Omit<AuthorizedUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { passcode?: string }
  ) => Promise<void>;
  onUpdateUser: (
    id: string,
    next: Omit<AuthorizedUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { passcode?: string }
  ) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onChangeOwnPasscode?: (currentPasscode: string, newPasscode: string) => Promise<void>;
  onOpenModal: (tab: 'employee' | 'equipment' | 'contract' | 'transaction') => void;
  onUpdateAttendance: (id: string, attendance: AttendanceStatus) => Promise<void>;
  onGrantEmployeeAccess: (
    emp: Employee,
    input: {
      username: string;
      passcode: string;
      role: Exclude<UserRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>;
      expiresAt?: string;
    }
  ) => Promise<void>;
  onToggleEmployeeAccess: (emp: Employee, active: boolean) => Promise<void>;
  onDeleteEmployee: (emp: Employee) => Promise<void>;
  onUpdateEquipmentStatus: (id: string, status: EquipmentStatus, projectName: string) => Promise<void>;
  onDeleteEquipment: (id: string) => Promise<void>;
  onUpdateContractStatus: (id: string, status: ContractStatus) => Promise<void>;
  onDeleteContract: (id: string) => Promise<void>;
  onDeleteTransaction: (id: string) => Promise<void>;
  onCreateSubcontractor: (input: {
    companyName: string;
    contactName: string;
    commercialReg: string;
    specialty: string;
    phone: string;
    email: string;
    username: string;
    passcode: string;
  }) => Promise<void>;
  onUpdateSubcontractorStatus: (id: string, status: 'approved' | 'suspended') => Promise<void>;
  onDeleteSubcontractor: (id: string) => Promise<void>;
  onCreateOpenTender: (input: {
    code?: string;
    title: string;
    specialty: string;
    projectName: string;
    deadline: string;
    scopeSummary: string;
    estimatedBudget?: number;
    visibility?: SubcontractorTenderVisibility;
    invitedSubcontractorIds?: string[];
  }) => Promise<void>;
  onAnswerInquiry?: (inquiryId: string, answer: string) => Promise<void>;
  onEvaluateSubcontractor?: (input: {
    subcontractorId: string;
    projectName: string;
    qualityScore: number;
    scheduleScore: number;
    safetyScore: number;
    notes: string;
  }) => Promise<void>;
  onRecommendBid: (bidId: string) => Promise<void>;
  onReviewOrPayClaim: (claimId: string, action: 'review' | 'paid') => Promise<void>;
  onIssueNotice: (input: {
    subcontractorId: string;
    projectName: string;
    severity: NoticeSeverity;
    title: string;
    details: string;
  }) => Promise<void>;
  onResolveNotice: (noticeId: string) => Promise<void>;
  onUpsertInventory?: (input: {
    sku?: string;
    name: string;
    category: string;
    unit: string;
    quantity: number;
    minThreshold: number;
    unitCost: number;
    location: string;
  }) => Promise<void>;
  onIssueStock?: (itemId: string, quantity: number, projectName: string) => Promise<void>;
  onSubmitPurchaseRequest?: (input: {
    projectId?: string;
    projectName: string;
    itemName: string;
    inventoryItemId?: string;
    quantity: number;
    unit: string;
    estimatedCost: number;
    stockWarningAck?: boolean;
    fulfillFromStock?: boolean;
    supplierId?: string;
    supplierName?: string;
    notes?: string;
  }) => Promise<void>;
  onPurchaseOrderAction?: (
    poId: string,
    action: 'approve_quote' | 'receive'
  ) => Promise<void>;
  onCreateExternalParty?: (input: {
    kind: ExternalPartyKind;
    name: string;
    organization: string;
    phone: string;
    email: string;
    commercialReg?: string;
    specialty?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }) => Promise<void>;
  onCreateExternalPortalAccount?: (input: {
    partyId?: string;
    role: 'client' | 'consultant' | 'supplier';
    username: string;
    passcode: string;
    name: string;
    organization?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }) => Promise<void>;
  onUpsertRateTemplate?: (tpl: RateAnalysisTemplate) => Promise<void>;
  onDeleteRateTemplate?: (id: string) => Promise<void>;
  onSeedRateSkeleton?: (
    templates: RateAnalysisTemplate[],
    overwriteExisting?: boolean
  ) => Promise<void>;
}

export function CompanyPanel({
  country,
  activeUser,
  identity,
  authorizedUsers,
  projects,
  claims,
  tenders,
  hseLogs,
  employees,
  equipment,
  contracts,
  transactions,
  portal,
  inventoryItems = [],
  purchaseRequests = [],
  purchaseOrders = [],
  externalParties = [],
  rateLibrary = [],
  requestedTab,
  letterPreset,
  onSaveIdentity,
  onCreateUser,
  onUpdateUser,
  onDeleteUser,
  onChangeOwnPasscode,
  onOpenModal,
  onUpdateAttendance,
  onGrantEmployeeAccess,
  onToggleEmployeeAccess,
  onDeleteEmployee,
  onUpdateEquipmentStatus,
  onDeleteEquipment,
  onUpdateContractStatus,
  onDeleteContract,
  onDeleteTransaction,
  onCreateSubcontractor,
  onUpdateSubcontractorStatus,
  onDeleteSubcontractor,
  onCreateOpenTender,
  onAnswerInquiry,
  onEvaluateSubcontractor,
  onRecommendBid,
  onReviewOrPayClaim,
  onIssueNotice,
  onResolveNotice,
  onUpsertInventory,
  onIssueStock,
  onSubmitPurchaseRequest,
  onPurchaseOrderAction,
  onCreateExternalParty,
  onCreateExternalPortalAccount,
  onUpsertRateTemplate,
  onDeleteRateTemplate,
  onSeedRateSkeleton,
}: CompanyPanelProps) {
  const permissions = resolveUserPermissions(activeUser);
  const allowedTabs = permissions.allowedCompanyTabs;
  const [subTab, setSubTab] = useState<CompanySubTab>(allowedTabs[0] ?? 'identity');
  const [searchTerm, setSearchTerm] = useState('');
  const [qrPayload, setQrPayload] = useState<{
    code: string;
    title: string;
    subtitle: string;
    location: string;
  } | null>(null);

  // Inline HR Grant System Access dialog
  const [grantTargetEmp, setGrantTargetEmp] = useState<Employee | null>(null);
  const [grantUsername, setGrantUsername] = useState('');
  const [grantPasscode, setGrantPasscode] = useState('');
  const [grantRole, setGrantRole] =
    useState<Exclude<UserRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>>('project_manager');
  const [grantExpiresAt, setGrantExpiresAt] = useState('');
  const [grantError, setGrantError] = useState('');
  const [grantBusy, setGrantBusy] = useState(false);

  useEffect(() => {
    if (requestedTab && allowedTabs.includes(requestedTab)) {
      setSubTab(requestedTab);
    } else if (!allowedTabs.includes(subTab)) {
      setSubTab(allowedTabs[0] ?? 'identity');
    }
  }, [activeUser.id, requestedTab, allowedTabs]);

  const operationalEquip = equipment.filter((e) => e.status === 'operational').length;
  const fleetPct = equipment.length > 0 ? Math.round((operationalEquip / equipment.length) * 100) : 0;

  const totalInflows = transactions.filter((t) => t.kind === 'inflow').reduce((s, t) => s + t.amount, 0);
  const totalOutflows = transactions.filter((t) => t.kind === 'outflow').reduce((s, t) => s + t.amount, 0);
  const marginPct = totalInflows > 0 ? Math.round(((totalInflows - totalOutflows) / totalInflows) * 1000) / 10 : 0;

  const activeContracts = contracts.filter((c) => c.status === 'active').length;
  const subcontractorsList = portal?.subcontractors ?? [];
  const approvedSubCount = subcontractorsList.filter((s) => s.status === 'approved').length;

  const q = searchTerm.trim().toLowerCase();

  const filteredEmployees = employees.filter(
    (e) =>
      !q ||
      e.name.toLowerCase().includes(q) ||
      e.role.toLowerCase().includes(q) ||
      e.projectName.toLowerCase().includes(q)
  );

  const filteredEquipment = equipment.filter(
    (eq) =>
      !q ||
      eq.name.toLowerCase().includes(q) ||
      eq.category.toLowerCase().includes(q) ||
      eq.projectName.toLowerCase().includes(q)
  );

  const filteredTransactions = transactions.filter(
    (tr) =>
      !q ||
      tr.title.toLowerCase().includes(q) ||
      tr.category.toLowerCase().includes(q) ||
      tr.projectName.toLowerCase().includes(q)
  );

  const filteredContracts = contracts.filter(
    (c) =>
      !q ||
      c.title.toLowerCase().includes(q) ||
      c.party.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q)
  );

  const summaryCards: {
    key: CompanySubTab;
    code: string;
    title: string;
    metric: string;
    detail: string;
    Icon: typeof Users;
  }[] = [
    {
      key: 'hr',
      code: 'HR-01',
      title: 'الكوادر ودخول النظام',
      metric: `${employees.length} موظفاً`,
      detail: `${country.laborAuthority}`,
      Icon: Users,
    },
    {
      key: 'fleet',
      code: 'FLT-02',
      title: 'الأسطول والمعدات',
      metric: `${fleetPct}% جاهزية`,
      detail: `${operationalEquip} قيد التشغيل · ${equipment.filter((e) => e.status === 'maintenance').length} في الصيانة`,
      Icon: Truck,
    },
    {
      key: 'finance',
      code: 'ACC-03',
      title: 'الشؤون المالية',
      metric: formatCompactCurrency(totalInflows - totalOutflows, country),
      detail: `هامش ${marginPct}% · ضريبة ${country.vatRate}%`,
      Icon: Landmark,
    },
    {
      key: 'procurement',
      code: 'PRC-04',
      title: 'المشتريات والمخازن QR',
      metric: `${inventoryItems.length} أصناف`,
      detail: `${purchaseOrders.length} أوامر شراء · ${purchaseRequests.filter((p) => p.status === 'pending_gm').length} معلق`,
      Icon: Boxes,
    },
    {
      key: 'contracts',
      code: 'LGL-05',
      title: 'العقود والقانونية',
      metric: `${contracts.length} عقود`,
      detail: `${activeContracts} سارية · ${country.contractorGrade}`,
      Icon: FileText,
    },
    {
      key: 'parties',
      code: 'PRT-06',
      title: 'العملاء والاستشاريون والموردون',
      metric: `${externalParties.length} جهات`,
      detail: 'سجل موحد وبوابات دخول معزولة لكل طرف',
      Icon: UsersRound,
    },
    {
      key: 'subcontractors',
      code: 'SUB-07',
      title: 'مقاولو الباطن والبوابة',
      metric: `${subcontractorsList.length} مقاولاً`,
      detail: `${approvedSubCount} معتمد · عروض ومستخلصات وتقييم`,
      Icon: Handshake,
    },
    {
      key: 'rate_library',
      code: 'LIB-08',
      title: 'مكتبة تحليل الأسعار',
      metric: `${rateLibrary.length} بنداً`,
      detail: 'مركزية وتخصصية · مواد وتشوين ومخاطر وأرباح',
      Icon: Calculator,
    },
    {
      key: 'identity',
      code: 'ID-09',
      title: 'الهوية والصلاحيات والتوقيعات',
      metric: `${authorizedUsers.length} مخوّلين`,
      detail: `الترويسة والختم · ${identity.commercialReg}`,
      Icon: Stamp,
    },
  ];

  const visibleSummaryCards = summaryCards.filter((card) => allowedTabs.includes(card.key));

  const modalTabMap: Partial<Record<CompanySubTab, 'employee' | 'equipment' | 'transaction' | 'contract'>> = {
    hr: 'employee',
    fleet: 'equipment',
    finance: 'transaction',
    contracts: 'contract',
  };

  const addButtonLabels: Partial<Record<CompanySubTab, string>> = {
    hr: 'إضافة موظف',
    fleet: 'إضافة معدة',
    finance: 'تسجيل قيد مالي',
    contracts: 'تسجيل عقد جديد',
  };

  const currentModalTarget = modalTabMap[subTab];
  const canMutateCurrentTab =
    (subTab === 'hr' && permissions.canManageHrFleet) ||
    (subTab === 'fleet' && permissions.canManageHrFleet) ||
    (subTab === 'finance' && permissions.canManageFinance) ||
    (subTab === 'contracts' && permissions.canManageContracts);

  const gridColsClass =
    visibleSummaryCards.length <= 2
      ? 'lg:grid-cols-2'
      : visibleSummaryCards.length === 3
        ? 'lg:grid-cols-3'
        : visibleSummaryCards.length === 4
          ? 'lg:grid-cols-4'
          : 'lg:grid-cols-3';

  const handleGrantSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!grantTargetEmp) return;
    setGrantError('');
    setGrantBusy(true);
    try {
      if (grantRole === 'temp_specialist' && !grantExpiresAt) {
        setGrantError('يرجى تحديد تاريخ انتهاء صلاحية الحساب المؤقت.');
        return;
      }
      await onGrantEmployeeAccess(grantTargetEmp, {
        username: grantUsername.trim(),
        passcode: grantPasscode,
        role: grantRole,
        expiresAt: grantExpiresAt || undefined,
      });
      setGrantTargetEmp(null);
      setGrantUsername('');
      setGrantPasscode('');
      setGrantExpiresAt('');
    } catch (err) {
      setGrantError(err instanceof Error ? err.message : 'تعذر منح تصريح الدخول.');
    } finally {
      setGrantBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className={`print:hidden grid grid-cols-1 sm:grid-cols-2 ${gridColsClass} gap-4 items-stretch`}>
        {visibleSummaryCards.map(({ key, code, title, metric, detail, Icon }) => {
          const active = subTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSubTab(key)}
              className={`min-w-0 text-right h-full rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                active
                  ? 'bg-pine-tint border-pine text-ink-dark'
                  : 'bg-travertine border-sand-border hover:border-pine text-ink-dark'
              }`}
            >
              <div className="w-full flex items-center justify-between">
                <Icon className={`w-5 h-5 ${key === 'fleet' ? 'text-terracotta' : 'text-pine'}`} />
                <span className="font-mono text-xs text-ink-soft">{code}</span>
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="font-title text-base font-semibold text-ink-dark">{title}</h4>
                <p className={`font-headline text-2xl font-bold tabular-nums ${key === 'fleet' ? 'text-terracotta' : 'text-pine'}`}>
                  {metric}
                </p>
                <p className="text-xs text-ink-mid truncate">{detail}</p>
              </div>
            </button>
          );
        })}
      </div>

      {subTab !== 'identity' && subTab !== 'rate_library' && (
        <div className="print:hidden flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-soft">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-ink-soft absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث بالاسم أو المشروع أو الرمز..."
              className="w-full pr-9 pl-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm text-ink-dark placeholder:text-ink-soft"
            />
          </div>

          {canMutateCurrentTab && currentModalTarget && (
            <button
              type="button"
              onClick={() => onOpenModal(currentModalTarget)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-pine text-ivory-card text-sm font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>{addButtonLabels[subTab]}</span>
            </button>
          )}
        </div>
      )}

      {subTab === 'rate_library' && onUpsertRateTemplate && onDeleteRateTemplate && onSeedRateSkeleton && (
        <RateAnalysisLibraryPanel
          country={country}
          rateLibrary={rateLibrary}
          canManage={
            activeUser.role === 'general_manager' ||
            permissions.canManageTenders
          }
          onUpsertTemplate={onUpsertRateTemplate}
          onDeleteTemplate={onDeleteRateTemplate}
          onSeedSkeleton={onSeedRateSkeleton}
        />
      )}

      {subTab === 'identity' && (
        <IdentityAndUsersPanel
          country={country}
          identity={identity}
          authorizedUsers={authorizedUsers}
          activeUser={activeUser}
          projects={projects}
          claims={claims}
          tenders={tenders}
          hseLogs={hseLogs}
          initialPreset={letterPreset}
          onSaveIdentity={onSaveIdentity}
          onCreateUser={onCreateUser}
          onUpdateUser={onUpdateUser}
          onDeleteUser={onDeleteUser}
          onChangeOwnPasscode={onChangeOwnPasscode}
        />
      )}

      {subTab === 'procurement' && onUpsertInventory && onIssueStock && onSubmitPurchaseRequest && onPurchaseOrderAction && (
        <ProcurementPanel
          country={country}
          projects={projects}
          inventoryItems={inventoryItems}
          purchaseRequests={purchaseRequests}
          purchaseOrders={purchaseOrders}
          suppliers={externalParties.filter((p) => p.kind === 'supplier')}
          approvalLimit={activeUser.approvalLimit}
          canManage={
            permissions.canManageFinance ||
            permissions.canManageProjects ||
            permissions.canManageHrFleet ||
            activeUser.role === 'general_manager'
          }
          onOpenQrTag={setQrPayload}
          onUpsertInventory={onUpsertInventory}
          onIssueStock={onIssueStock}
          onSubmitPurchaseRequest={onSubmitPurchaseRequest}
          onPurchaseOrderAction={onPurchaseOrderAction}
        />
      )}

      {subTab === 'parties' && onCreateExternalParty && onCreateExternalPortalAccount && (
        <ExternalPartiesPanel
          parties={externalParties}
          projects={projects}
          canManageParties={
            activeUser.role === 'general_manager' ||
            permissions.canManageContracts ||
            permissions.canManageTenders
          }
          canCreateAccounts={activeUser.role === 'general_manager' || permissions.canManageUsers}
          onCreateParty={onCreateExternalParty}
          onCreatePortalAccount={onCreateExternalPortalAccount}
        />
      )}

      {subTab === 'subcontractors' && (
        <SubcontractorsPanel
          country={country}
          activeUser={activeUser}
          projects={projects}
          portal={portal}
          searchTerm={searchTerm}
          onCreateSubcontractor={onCreateSubcontractor}
          onUpdateSubcontractorStatus={onUpdateSubcontractorStatus}
          onDeleteSubcontractor={onDeleteSubcontractor}
          onCreateOpenTender={onCreateOpenTender}
          onAnswerInquiry={onAnswerInquiry}
          onEvaluateSubcontractor={onEvaluateSubcontractor}
          onRecommendBid={onRecommendBid}
          onReviewOrPayClaim={onReviewOrPayClaim}
          onIssueNotice={onIssueNotice}
          onResolveNotice={onResolveNotice}
        />
      )}

      {subTab === 'hr' && (
        <div className="flex flex-col gap-4">
          {grantTargetEmp && (
            <form
              onSubmit={(e) => void handleGrantSubmit(e)}
              className="rounded-2xl bg-ivory-card border border-pine p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <h5 className="font-title text-sm font-bold text-ink-dark">
                  منح تصريح دخول للمنصة — {grantTargetEmp.name}
                </h5>
                {activeUser.role !== 'general_manager' && (
                  <span className="text-xs font-semibold text-terracotta">
                    يُفعّل التصريح بعد موافقة المدير العام في لوحة القيادة
                  </span>
                )}
              </div>
              {grantError && (
                <div className="p-2.5 rounded-lg bg-terracotta-tint text-xs font-semibold text-terracotta">
                  {grantError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={grantRole}
                  onChange={(e) =>
                    setGrantRole(
                      e.target.value as Exclude<
                        UserRole,
                        'subcontractor' | 'client' | 'consultant' | 'supplier'
                      >
                    )
                  }
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs"
                >
                  {EMPLOYEE_ROLE_OPTIONS.filter(
                    (rk) => activeUser.role === 'general_manager' || rk !== 'general_manager'
                  ).map((rk) => (
                    <option key={rk} value={rk}>
                      {ROLE_LABELS[rk]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  dir="ltr"
                  placeholder="اسم المستخدم (إنجليزي)"
                  value={grantUsername}
                  onChange={(e) => setGrantUsername(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  placeholder="رمز المرور (6 خانات+)"
                  value={grantPasscode}
                  onChange={(e) => setGrantPasscode(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs font-mono text-left"
                />
                <input
                  type="date"
                  required={grantRole === 'temp_specialist'}
                  title="تاريخ انتهاء الصلاحية للحسابات المؤقتة"
                  value={grantExpiresAt}
                  onChange={(e) => setGrantExpiresAt(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-travertine border border-sand-border text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGrantTargetEmp(null)}
                  className="px-4 py-1.5 rounded-lg border border-sand-border text-xs font-semibold text-ink-mid"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={grantBusy}
                  className="px-4 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover disabled:opacity-50"
                >
                  {grantBusy ? 'جاري الحفظ...' : 'حفظ ومنح التصريح'}
                </button>
              </div>
            </form>
          )}

          <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-sand-soft text-xs text-ink-soft">
                  <th className="py-3 px-4 font-semibold">الرمز والموظف</th>
                  <th className="py-3 px-4 font-semibold">المسمى والقسم</th>
                  <th className="py-3 px-4 font-semibold">الموقع المعين</th>
                  <th className="py-3 px-4 font-semibold">الراتب الشهري</th>
                  <th className="py-3 px-4 font-semibold">تصريح دخول النظام</th>
                  <th className="py-3 px-4 font-semibold">حالة الدوام</th>
                  <th className="py-3 px-4 font-semibold">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-soft">
                {filteredEmployees.map((emp) => {
                  const hasSystemLogin = Boolean(emp.systemUsername);
                  const isAccessActive = emp.systemAccessActive !== false;
                  return (
                    <tr key={emp.id} className="hover:bg-ivory-card/60 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-ink-dark">{emp.name}</div>
                        <div className="font-mono text-xs text-ink-soft">{emp.code}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-ink-dark">{emp.role}</div>
                        <div className="text-xs text-ink-soft">{DEPARTMENT_LABELS[emp.department]}</div>
                      </td>
                      <td className="py-3 px-4 text-ink-mid">{emp.projectName}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                        {formatFullCurrency(emp.salary, country)}
                      </td>
                      <td className="py-3 px-4">
                        {hasSystemLogin ? (
                          <div className="flex flex-col gap-1">
                            <span
                              className={`inline-flex w-fit items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                isAccessActive
                                  ? 'bg-pine-tint text-pine'
                                  : 'bg-terracotta-tint text-terracotta'
                              }`}
                            >
                              <span dir="ltr">@{emp.systemUsername}</span>
                              <span>· {isAccessActive ? 'مفعل' : 'بانتظار الموافقة / موقوف'}</span>
                            </span>
                            {emp.systemRole && (
                              <span className="text-[11px] text-ink-soft">
                                {ROLE_LABELS[emp.systemRole]}
                              </span>
                            )}
                          </div>
                        ) : permissions.canManageHrFleet ? (
                          <button
                            type="button"
                            onClick={() => {
                              setGrantTargetEmp(emp);
                              setGrantUsername('');
                              setGrantPasscode('');
                              setGrantError('');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-pine text-pine text-xs font-semibold hover:bg-pine-tint"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>منح دخول</span>
                          </button>
                        ) : (
                          <span className="text-xs text-ink-soft">بدون دخول نظام</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`تحديث دوام ${emp.name}`}
                          disabled={!permissions.canManageHrFleet}
                          value={emp.attendance}
                          onChange={(e) => void onUpdateAttendance(emp.id, e.target.value as AttendanceStatus)}
                          className="px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark disabled:opacity-60"
                        >
                          <option value="present">{ATTENDANCE_LABELS.present}</option>
                          <option value="site_visit">{ATTENDANCE_LABELS.site_visit}</option>
                          <option value="leave">{ATTENDANCE_LABELS.leave}</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          {activeUser.role === 'general_manager' && emp.authUserId && (
                            <button
                              type="button"
                              onClick={() => void onToggleEmployeeAccess(emp, !isAccessActive)}
                              className="px-2.5 py-1 rounded-lg border border-sand-border bg-ivory-card text-[11px] font-semibold text-ink-dark hover:border-pine"
                            >
                              {isAccessActive ? 'إيقاف' : 'تفعيل'}
                            </button>
                          )}
                          {permissions.canManageHrFleet && (
                            <button
                              type="button"
                              onClick={() => void onDeleteEmployee(emp)}
                              title="حذف الموظف وإلغاء تصريح دخوله تلقائياً"
                              aria-label={`حذف ${emp.name} وإلغاء دخوله`}
                              className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredEmployees.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 px-4 text-center text-sm text-ink-mid">
                      لا توجد سجلات موظفين مطابقة.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'fleet' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">المعدة والرمز</th>
                <th className="py-3 px-4 font-semibold">التصنيف</th>
                <th className="py-3 px-4 font-semibold">الموقع</th>
                <th className="py-3 px-4 font-semibold">التكلفة اليومية</th>
                <th className="py-3 px-4 font-semibold">الجاهزية</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredEquipment.map((eq) => (
                <tr key={eq.id} className="hover:bg-ivory-card/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink-dark">{eq.name}</div>
                    <div className="font-mono text-xs text-ink-soft">{eq.code}</div>
                  </td>
                  <td className="py-3 px-4 text-ink-mid">{eq.category}</td>
                  <td className="py-3 px-4 text-ink-mid">{eq.projectName}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatFullCurrency(eq.dailyRate, country)} / يوم
                  </td>
                  <td className="py-3 px-4">
                    <select
                      aria-label={`تحديث جاهزية ${eq.name}`}
                      disabled={!permissions.canManageHrFleet}
                      value={eq.status}
                      onChange={(e) => void onUpdateEquipmentStatus(eq.id, e.target.value as EquipmentStatus, eq.projectName)}
                      className="px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark disabled:opacity-60"
                    >
                      <option value="operational">{EQUIPMENT_STATUS_LABELS.operational}</option>
                      <option value="maintenance">{EQUIPMENT_STATUS_LABELS.maintenance}</option>
                      <option value="idle">{EQUIPMENT_STATUS_LABELS.idle}</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setQrPayload({
                            code: eq.code,
                            title: eq.name,
                            subtitle: `${eq.category} · ${EQUIPMENT_STATUS_LABELS[eq.status]}`,
                            location: eq.projectName,
                          })
                        }
                        title="بطاقة QR للمعدة"
                        className="p-1.5 rounded-lg bg-ivory-card border border-sand-border text-pine hover:border-pine"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                      </button>
                      {permissions.canManageHrFleet && (
                        <button
                          type="button"
                          onClick={() => void onDeleteEquipment(eq.id)}
                          aria-label={`حذف ${eq.name}`}
                          className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredEquipment.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد معدات مسجلة مطابقة.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'finance' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">البيان</th>
                <th className="py-3 px-4 font-semibold">البند والمشروع</th>
                <th className="py-3 px-4 font-semibold">التاريخ</th>
                <th className="py-3 px-4 font-semibold">النوع</th>
                <th className="py-3 px-4 font-semibold">المبلغ</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredTransactions.map((tr) => (
                <tr key={tr.id} className="hover:bg-ivory-card/60 transition-colors">
                  <td className="py-3 px-4 font-semibold text-ink-dark">{tr.title}</td>
                  <td className="py-3 px-4 text-ink-mid">
                    {tr.category} · {tr.projectName}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-soft">{tr.date}</td>
                  <td className="py-3 px-4 text-xs font-semibold">
                    <span className={tr.kind === 'inflow' ? 'text-pine' : 'text-terracotta'}>
                      {tr.kind === 'inflow' ? 'وارد نقدي' : 'منصرف تشغيلي'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                    <span className={tr.kind === 'inflow' ? 'text-pine' : 'text-terracotta'}>
                      {tr.kind === 'inflow' ? '+' : '-'} {formatFullCurrency(tr.amount, country)}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {permissions.canManageFinance && (
                      <button
                        type="button"
                        onClick={() => void onDeleteTransaction(tr.id)}
                        aria-label={`حذف ${tr.title}`}
                        className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredTransactions.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد حركات مالية مسجلة حتى الآن.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {subTab === 'contracts' && (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">العقد والرمز</th>
                <th className="py-3 px-4 font-semibold">الطرف المتعاقد</th>
                <th className="py-3 px-4 font-semibold">النوع</th>
                <th className="py-3 px-4 font-semibold">القيمة (قبل الضريبة)</th>
                <th className="py-3 px-4 font-semibold">الانتهاء</th>
                <th className="py-3 px-4 font-semibold">الحالة</th>
                <th className="py-3 px-4 font-semibold">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredContracts.map((cnt) => (
                <tr key={cnt.id} className="hover:bg-ivory-card/60 transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-ink-dark flex items-center gap-1.5">
                      <Building className="w-3.5 h-3.5 text-pine shrink-0" />
                      <span>{cnt.title}</span>
                    </div>
                    <div className="font-mono text-xs text-ink-soft">{cnt.code}</div>
                  </td>
                  <td className="py-3 px-4 text-ink-mid">{cnt.party}</td>
                  <td className="py-3 px-4 text-xs text-ink-mid">{CONTRACT_TYPE_LABELS[cnt.type]}</td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatCompactCurrency(cnt.value, country)}
                  </td>
                  <td className="py-3 px-4 font-mono text-xs tabular-nums text-ink-soft">{cnt.endDate}</td>
                  <td className="py-3 px-4">
                    {cnt.status === 'closed' ? (
                      <span className="text-xs font-semibold text-ink-soft">{CONTRACT_STATUS_LABELS.closed}</span>
                    ) : (
                      <select
                        aria-label={`تحديث حالة ${cnt.title}`}
                        disabled={!permissions.canManageContracts}
                        value={cnt.status}
                        onChange={(e) => void onUpdateContractStatus(cnt.id, e.target.value as ContractStatus)}
                        className="px-2.5 py-1 rounded-lg bg-ivory-card border border-sand-border text-xs font-semibold text-ink-dark disabled:opacity-60"
                      >
                        <option value="active">{CONTRACT_STATUS_LABELS.active}</option>
                        <option value="renewal">{CONTRACT_STATUS_LABELS.renewal}</option>
                        <option value="closed">{CONTRACT_STATUS_LABELS.closed}</option>
                      </select>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {permissions.canManageContracts && (
                      <button
                        type="button"
                        onClick={() => void onDeleteContract(cnt.id)}
                        aria-label={`حذف ${cnt.title}`}
                        className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta hover:bg-terracotta-tint transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {filteredContracts.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد عقود مسجلة حتى الآن.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <QrTagModal
        isOpen={Boolean(qrPayload)}
        code={qrPayload?.code ?? ''}
        title={qrPayload?.title ?? ''}
        subtitle={qrPayload?.subtitle ?? ''}
        location={qrPayload?.location ?? ''}
        onClose={() => setQrPayload(null)}
      />
    </div>
  );
}
