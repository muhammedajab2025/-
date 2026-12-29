import type {
  AuthorityComplianceItem,
  AuthorityRequirementStage,
  AuthorityRequirementStatus,
  BoqAnalysisSnapshot,
  BoqCategory,
  BoqItem,
  BoqPricingMode,
  BuildingSector,
  ChangeOrder,
  DailySiteReport,
  ExternalParty,
  ExternalPartyKind,
  HandoverKind,
  HandoverRequest,
  InventoryItem,
  OwnerTargets,
  PriceMemoryItem,
  PurchaseOrder,
  PurchaseRequest,
  RateAnalysisTemplate,
  TenderEvaluation,
  TenderProfile,
  UserRole,
  WorkNature,
} from '../types/erp';

export interface OpsWorkspaceState {
  role: UserRole;
  boqItems: BoqItem[];
  priceMemory: PriceMemoryItem[];
  tenderEvaluations: TenderEvaluation[];
  dailyReports: DailySiteReport[];
  changeOrders: ChangeOrder[];
  handoverRequests: HandoverRequest[];
  inventoryItems: InventoryItem[];
  purchaseRequests: PurchaseRequest[];
  purchaseOrders: PurchaseOrder[];
  parties: ExternalParty[];
  ownerTargets: OwnerTargets;
  sectorAssignments: Record<string, BuildingSector>;
  authorityChecklists: AuthorityComplianceItem[];
  rateLibrary: RateAnalysisTemplate[];
  tenderProfiles: Record<string, TenderProfile>;
}

async function parseOpsJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تنفيذ العملية التشغيلية مع الخادم.');
  }
  return data;
}

export async function fetchOpsState(token: string): Promise<OpsWorkspaceState> {
  const res = await fetch('/api/ops/state', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const raw = await parseOpsJson<Partial<OpsWorkspaceState> & { role: UserRole }>(res);
  return {
    role: raw.role,
    boqItems: Array.isArray(raw.boqItems) ? raw.boqItems : [],
    priceMemory: Array.isArray(raw.priceMemory) ? raw.priceMemory : [],
    tenderEvaluations: Array.isArray(raw.tenderEvaluations) ? raw.tenderEvaluations : [],
    dailyReports: Array.isArray(raw.dailyReports) ? raw.dailyReports : [],
    changeOrders: Array.isArray(raw.changeOrders) ? raw.changeOrders : [],
    handoverRequests: Array.isArray(raw.handoverRequests) ? raw.handoverRequests : [],
    inventoryItems: Array.isArray(raw.inventoryItems) ? raw.inventoryItems : [],
    purchaseRequests: Array.isArray(raw.purchaseRequests) ? raw.purchaseRequests : [],
    purchaseOrders: Array.isArray(raw.purchaseOrders) ? raw.purchaseOrders : [],
    parties: Array.isArray(raw.parties) ? raw.parties : [],
    ownerTargets: raw.ownerTargets ?? {
      annualNetProfitTarget: 18500000,
      monthlyOverheadTarget: 420000,
      minAcceptableMarginPct: 14,
      updatedAt: new Date().toISOString(),
    },
    sectorAssignments:
      raw.sectorAssignments && typeof raw.sectorAssignments === 'object'
        ? raw.sectorAssignments
        : {},
    authorityChecklists: Array.isArray(raw.authorityChecklists) ? raw.authorityChecklists : [],
    rateLibrary: Array.isArray(raw.rateLibrary) ? raw.rateLibrary : [],
    tenderProfiles:
      raw.tenderProfiles && typeof raw.tenderProfiles === 'object' ? raw.tenderProfiles : {},
  };
}

export interface UpsertBoqLineInput {
  id?: string;
  tenderId?: string;
  projectId?: string;
  code?: string;
  description: string;
  category: BoqCategory;
  unit: string;
  estimatedQty: number;
  actualQty?: number;
  wastePct: number;
  materialUnitCost: number;
  laborUnitCost: number;
  equipmentUnitCost: number;
  subcontractUnitCost: number;
  indirectPct: number;
  profitMarginPct: number;
  pricingMode?: BoqPricingMode;
  rateTemplateId?: string;
  specSupplyRate?: number;
  specSupplyWastePct?: number;
  handlingPct?: number;
  applyMarkupOnSpecSupply?: boolean;
  lumpSumValue?: number;
  siteLogisticsUnitCost?: number;
  riskPct?: number;
  analysisSnapshot?: BoqAnalysisSnapshot;
  notes?: string;
  saveToMemory?: boolean;
}

export async function upsertBoqItem(
  token: string,
  input: UpsertBoqLineInput
): Promise<{ item: BoqItem; priceMemory: PriceMemoryItem[] }> {
  const res = await fetch('/api/ops/boq', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson<{ item: BoqItem; priceMemory: PriceMemoryItem[] }>(res);
}

export async function deleteBoqItem(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/ops/boq/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseOpsJson<{ deleted: boolean }>(res);
}

export async function upsertBoqBatch(
  token: string,
  input: {
    tenderId?: string;
    projectId?: string;
    sector?: BuildingSector;
    replaceExisting?: boolean;
    saveToMemory?: boolean;
    items: Omit<UpsertBoqLineInput, 'id' | 'tenderId' | 'projectId' | 'saveToMemory'>[];
  }
): Promise<{
  insertedCount: number;
  items: BoqItem[];
  priceMemory: PriceMemoryItem[];
  sectorAssignments: Record<string, BuildingSector>;
}> {
  const res = await fetch('/api/ops/boq/batch', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson(res);
}

export async function upsertRateTemplate(
  token: string,
  template: Omit<RateAnalysisTemplate, 'updatedAt'> & { updatedAt?: string }
): Promise<{ template: RateAnalysisTemplate; rateLibrary: RateAnalysisTemplate[] }> {
  const res = await fetch('/api/ops/rate-library', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(template),
  });
  return parseOpsJson(res);
}

export async function deleteRateTemplate(
  token: string,
  id: string
): Promise<{ deleted: boolean; rateLibrary: RateAnalysisTemplate[] }> {
  const res = await fetch(`/api/ops/rate-library/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  return parseOpsJson(res);
}

export async function seedRateLibrarySkeleton(
  token: string,
  templates: RateAnalysisTemplate[],
  overwriteSample = false
): Promise<{ added: number; updated: number; rateLibrary: RateAnalysisTemplate[] }> {
  const res = await fetch('/api/ops/rate-library/seed-skeleton', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ templates, overwriteSample }),
  });
  return parseOpsJson(res);
}

export async function saveTenderProfile(
  token: string,
  input: {
    targetId: string;
    workNature: WorkNature;
    propertyType: BuildingSector;
    location?: string;
    durationDays?: number;
    finishGrade?: 'economy' | 'standard' | 'luxury';
  }
): Promise<{
  targetId: string;
  profile: TenderProfile;
  tenderProfiles: Record<string, TenderProfile>;
  sectorAssignments: Record<string, BuildingSector>;
}> {
  const res = await fetch('/api/ops/tender-profile', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson(res);
}

export async function initAuthorityChecklist(
  token: string,
  input: {
    tenderId?: string;
    projectId?: string;
    sector: BuildingSector;
    items: Array<{
      authorityName: string;
      requirementTitle: string;
      stage: AuthorityRequirementStage;
      mandatory: boolean;
      estimatedFee: number;
      notes?: string;
      includedInBoq?: boolean;
    }>;
  }
): Promise<{
  sectorAssignments: Record<string, BuildingSector>;
  items: AuthorityComplianceItem[];
}> {
  const res = await fetch('/api/ops/authority/init', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson(res);
}

export async function upsertAuthorityItem(
  token: string,
  input: {
    id?: string;
    tenderId?: string;
    projectId?: string;
    sector?: BuildingSector;
    authorityName?: string;
    requirementTitle?: string;
    stage?: AuthorityRequirementStage;
    mandatory?: boolean;
    estimatedFee?: number;
    status?: AuthorityRequirementStatus;
    referenceNo?: string;
    includedInBoq?: boolean;
    notes?: string;
  }
): Promise<AuthorityComplianceItem> {
  const res = await fetch('/api/ops/authority/item', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ item: AuthorityComplianceItem }>(res);
  return data.item;
}

export async function copyTenderBoqToProject(
  token: string,
  tenderId: string,
  projectId: string
): Promise<{ copiedCount: number; copiedAuthorityCount?: number; items: BoqItem[] }> {
  const res = await fetch('/api/ops/boq/copy-tender-to-project', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ tenderId, projectId }),
  });
  return parseOpsJson<{ copiedCount: number; copiedAuthorityCount?: number; items: BoqItem[] }>(res);
}

export async function saveTenderEvaluation(
  token: string,
  input: {
    tenderId: string;
    estimatedMarginPct: number;
    liquidityRequired: number;
    capacityScore: number;
    clientRatingScore: number;
    notes: string;
  }
): Promise<TenderEvaluation> {
  const res = await fetch('/api/ops/tender-eval', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ evaluation: TenderEvaluation }>(res);
  return data.evaluation;
}

export async function submitDailySiteReport(
  token: string,
  input: {
    projectId: string;
    projectName: string;
    reportDate: string;
    weather: string;
    workersCount: number;
    equipmentSummary: string;
    workCompleted: string;
    challenges: string;
  }
): Promise<DailySiteReport> {
  const res = await fetch('/api/ops/daily-reports', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ report: DailySiteReport }>(res);
  return data.report;
}

export async function amendDailySiteReport(
  token: string,
  reportId: string,
  note: string
): Promise<DailySiteReport> {
  const res = await fetch(`/api/ops/daily-reports/${encodeURIComponent(reportId)}/amend`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ note }),
  });
  const data = await parseOpsJson<{ report: DailySiteReport }>(res);
  return data.report;
}

export async function createChangeOrder(
  token: string,
  input: {
    projectId: string;
    projectName: string;
    code?: string;
    title: string;
    reason: string;
    costDelta: number;
    scheduleDeltaDays: number;
  }
): Promise<{ changeOrder: ChangeOrder; pendingApproval: boolean }> {
  const res = await fetch('/api/ops/change-orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson<{ changeOrder: ChangeOrder; pendingApproval: boolean }>(res);
}

export async function createHandoverRequest(
  token: string,
  input: {
    projectId: string;
    projectName: string;
    kind: HandoverKind;
    title: string;
    scopeSummary: string;
    consultantName?: string;
    warrantyMonths?: number;
  }
): Promise<HandoverRequest> {
  const res = await fetch('/api/ops/handover', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ handoverRequest: HandoverRequest }>(res);
  return data.handoverRequest;
}

export async function decideHandoverRequest(
  token: string,
  handoverId: string,
  input: {
    decision: 'approved' | 'modifications_required' | 'rejected';
    consultantNotes?: string;
    warrantyMonths?: number;
  }
): Promise<HandoverRequest> {
  const res = await fetch(`/api/ops/handover/${encodeURIComponent(handoverId)}/decide`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ handoverRequest: HandoverRequest }>(res);
  return data.handoverRequest;
}

export async function upsertInventoryItem(
  token: string,
  input: {
    id?: string;
    sku?: string;
    qrTag?: string;
    name: string;
    category: string;
    unit: string;
    quantity: number;
    minThreshold: number;
    unitCost: number;
    location: string;
  }
): Promise<InventoryItem> {
  const res = await fetch('/api/ops/inventory', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ item: InventoryItem }>(res);
  return data.item;
}

export async function issueInventoryStock(
  token: string,
  itemId: string,
  quantity: number,
  projectName: string
): Promise<InventoryItem> {
  const res = await fetch(`/api/ops/inventory/${encodeURIComponent(itemId)}/issue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ quantity, projectName }),
  });
  const data = await parseOpsJson<{ item: InventoryItem }>(res);
  return data.item;
}

export async function submitPurchaseRequest(
  token: string,
  input: {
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
  }
): Promise<{
  purchaseRequest: PurchaseRequest;
  purchaseOrder?: PurchaseOrder;
  pendingApproval: boolean;
  inventoryItems: InventoryItem[];
}> {
  const res = await fetch('/api/ops/purchase-requests', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson<{
    purchaseRequest: PurchaseRequest;
    purchaseOrder?: PurchaseOrder;
    pendingApproval: boolean;
    inventoryItems: InventoryItem[];
  }>(res);
}

export async function actOnPurchaseOrder(
  token: string,
  poId: string,
  input: {
    action: 'quote' | 'dispatch' | 'approve_quote' | 'receive';
    quotedAmount?: number;
    deliveryDate?: string;
    notes?: string;
  }
): Promise<{
  purchaseOrder: PurchaseOrder;
  inventoryItems?: InventoryItem[];
  receivedAmount?: number;
}> {
  const res = await fetch(`/api/ops/purchase-orders/${encodeURIComponent(poId)}/action`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseOpsJson<{
    purchaseOrder: PurchaseOrder;
    inventoryItems?: InventoryItem[];
    receivedAmount?: number;
  }>(res);
}

export async function createExternalParty(
  token: string,
  input: {
    kind: ExternalPartyKind;
    name: string;
    organization: string;
    phone: string;
    email: string;
    commercialReg?: string;
    specialty?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }
): Promise<ExternalParty> {
  const res = await fetch('/api/ops/parties', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ party: ExternalParty }>(res);
  return data.party;
}

export async function saveOwnerTargets(
  token: string,
  input: {
    annualNetProfitTarget: number;
    monthlyOverheadTarget: number;
    minAcceptableMarginPct: number;
  }
): Promise<OwnerTargets> {
  const res = await fetch('/api/ops/targets', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseOpsJson<{ ownerTargets: OwnerTargets }>(res);
  return data.ownerTargets;
}

export async function submitClientObservation(
  token: string,
  projectName: string,
  note: string
): Promise<void> {
  const res = await fetch('/api/ops/client-note', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ projectName, note }),
  });
  await parseOpsJson<{ recorded: boolean }>(res);
}
