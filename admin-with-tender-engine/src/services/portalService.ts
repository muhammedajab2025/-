import type {
  ApprovalRequest,
  AuditCategory,
  AuditEvent,
  AuditSeverity,
  ChangeOrder,
  ExternalParty,
  InternalStaffRole,
  NoticeSeverity,
  StaffMonitorEntry,
  Subcontractor,
  SubcontractorBid,
  SubcontractorClaim,
  SubcontractorEvaluation,
  SubcontractorNotice,
  SubcontractorTender,
  SubcontractorTenderVisibility,
  TenderInquiry,
} from '../types/erp';
import type { PublicAuthUser } from './authService';

export interface CompanyPortalSummary {
  role: InternalStaffRole;
  subcontractors: Subcontractor[];
  openTenders: SubcontractorTender[];
  bids: SubcontractorBid[];
  claims: SubcontractorClaim[];
  notices: SubcontractorNotice[];
  approvals: ApprovalRequest[];
  inquiries: TenderInquiry[];
  evaluations: SubcontractorEvaluation[];
  auditEvents?: AuditEvent[];
  staffAccounts?: StaffMonitorEntry[];
}

export interface SubcontractorPortalSummary {
  role: 'subcontractor';
  myProfile: Subcontractor | null;
  openTenders: SubcontractorTender[];
  myBids: SubcontractorBid[];
  myClaims: SubcontractorClaim[];
  myNotices: SubcontractorNotice[];
  inquiries: TenderInquiry[];
  evaluations: SubcontractorEvaluation[];
}

export interface ExternalPartyPortalSummary {
  role: 'client' | 'consultant' | 'supplier';
  assignedProjectIds: string[];
  assignedProjectNames: string[];
  partyId?: string;
}

export type PortalSummary =
  | CompanyPortalSummary
  | SubcontractorPortalSummary
  | ExternalPartyPortalSummary;

async function parsePortalJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر تنفيذ الطلب في بوابة مقاولي الباطن.');
  }
  return data;
}

export async function fetchPortalSummary(token: string): Promise<PortalSummary> {
  const res = await fetch('/api/portal/summary', {
    headers: { Authorization: `Bearer ${token}` },
  });
  return parsePortalJson<PortalSummary>(res);
}

export async function createSubcontractorByStaff(
  token: string,
  input: {
    companyName: string;
    contactName: string;
    commercialReg: string;
    specialty: string;
    phone: string;
    email: string;
    username: string;
    passcode: string;
  }
): Promise<{ subcontractor: Subcontractor; pendingApproval: boolean }> {
  const res = await fetch('/api/portal/subcontractors', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parsePortalJson<{ subcontractor: Subcontractor; pendingApproval: boolean }>(res);
}

export async function updateSubcontractorStatusByGm(
  token: string,
  subcontractorId: string,
  status: 'approved' | 'suspended'
): Promise<Subcontractor> {
  const res = await fetch(`/api/portal/subcontractors/${encodeURIComponent(subcontractorId)}/status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  const data = await parsePortalJson<{ subcontractor: Subcontractor }>(res);
  return data.subcontractor;
}

export async function deleteSubcontractorByGm(
  token: string,
  subcontractorId: string
): Promise<void> {
  const res = await fetch(`/api/portal/subcontractors/${encodeURIComponent(subcontractorId)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parsePortalJson<{ deleted: boolean }>(res);
}

export async function createSubcontractorTender(
  token: string,
  input: {
    code?: string;
    title: string;
    specialty: string;
    projectName: string;
    deadline: string;
    scopeSummary: string;
    estimatedBudget?: number;
    visibility?: SubcontractorTenderVisibility;
    invitedSubcontractorIds?: string[];
  }
): Promise<SubcontractorTender> {
  const res = await fetch('/api/portal/tenders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parsePortalJson<{ tender: SubcontractorTender }>(res);
  return data.tender;
}

export async function submitOrAnswerInquiry(
  token: string,
  input:
    | { tenderId: string; question: string }
    | { inquiryId: string; answer: string }
): Promise<TenderInquiry> {
  const res = await fetch('/api/portal/inquiries', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parsePortalJson<{ inquiry: TenderInquiry }>(res);
  return data.inquiry;
}

export async function evaluateSubcontractor(
  token: string,
  input: {
    subcontractorId: string;
    projectName: string;
    qualityScore: number;
    scheduleScore: number;
    safetyScore: number;
    notes: string;
  }
): Promise<{ evaluation: SubcontractorEvaluation; subcontractor: Subcontractor }> {
  const res = await fetch('/api/portal/evaluations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parsePortalJson<{ evaluation: SubcontractorEvaluation; subcontractor: Subcontractor }>(res);
}

export async function createExternalPortalAccount(
  token: string,
  input: {
    partyId?: string;
    role: 'client' | 'consultant' | 'supplier';
    username: string;
    passcode: string;
    name: string;
    organization?: string;
    assignedProjectIds?: string[];
    assignedProjectNames?: string[];
  }
): Promise<{ user: PublicAuthUser; parties: ExternalParty[] }> {
  const res = await fetch('/api/portal/external-account', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parsePortalJson<{ user: PublicAuthUser; parties: ExternalParty[] }>(res);
}

export async function submitSubcontractorBid(
  token: string,
  input: {
    tenderId: string;
    amount: number;
    durationDays: number;
    notes: string;
  }
): Promise<SubcontractorBid> {
  const res = await fetch('/api/portal/bids', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parsePortalJson<{ bid: SubcontractorBid }>(res);
  return data.bid;
}

export async function recommendSubcontractorBid(
  token: string,
  bidId: string
): Promise<SubcontractorBid> {
  const res = await fetch(`/api/portal/bids/${encodeURIComponent(bidId)}/recommend`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parsePortalJson<{ bid: SubcontractorBid }>(res);
  return data.bid;
}

export async function submitSubcontractorClaim(
  token: string,
  input: {
    projectName: string;
    contractTitle: string;
    claimNumber: string;
    amount: number;
    notes: string;
  }
): Promise<SubcontractorClaim> {
  const res = await fetch('/api/portal/claims', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parsePortalJson<{ claim: SubcontractorClaim }>(res);
  return data.claim;
}

export async function reviewOrPaySubcontractorClaim(
  token: string,
  claimId: string,
  action: 'review' | 'paid'
): Promise<{ claim: SubcontractorClaim; paidOutflow?: boolean }> {
  const res = await fetch(`/api/portal/claims/${encodeURIComponent(claimId)}/review`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ action }),
  });
  return parsePortalJson<{ claim: SubcontractorClaim; paidOutflow?: boolean }>(res);
}

export async function issueSubcontractorNotice(
  token: string,
  input: {
    subcontractorId: string;
    projectName: string;
    severity: NoticeSeverity;
    title: string;
    details: string;
  }
): Promise<SubcontractorNotice> {
  const res = await fetch('/api/portal/notices', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parsePortalJson<{ notice: SubcontractorNotice }>(res);
  return data.notice;
}

export async function respondSubcontractorNotice(
  token: string,
  noticeId: string,
  responseNote: string
): Promise<SubcontractorNotice> {
  const res = await fetch(`/api/portal/notices/${encodeURIComponent(noticeId)}/respond`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ responseNote }),
  });
  const data = await parsePortalJson<{ notice: SubcontractorNotice }>(res);
  return data.notice;
}

export async function resolveSubcontractorNotice(
  token: string,
  noticeId: string
): Promise<SubcontractorNotice> {
  const res = await fetch(`/api/portal/notices/${encodeURIComponent(noticeId)}/resolve`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parsePortalJson<{ notice: SubcontractorNotice }>(res);
  return data.notice;
}

export async function decideApprovalRequest(
  token: string,
  approvalId: string,
  decision: 'approved' | 'rejected',
  decisionNote?: string
): Promise<{
  approval: ApprovalRequest;
  employeeId?: string;
  awardedBid?: SubcontractorBid;
  approvedChangeOrder?: ChangeOrder;
  decision: 'approved' | 'rejected';
}> {
  const res = await fetch(`/api/portal/approvals/${encodeURIComponent(approvalId)}/decision`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ decision, decisionNote }),
  });
  return parsePortalJson<{
    approval: ApprovalRequest;
    employeeId?: string;
    awardedBid?: SubcontractorBid;
    approvedChangeOrder?: ChangeOrder;
    decision: 'approved' | 'rejected';
  }>(res);
}

export async function recordOperationalAudit(
  token: string,
  input: {
    category: AuditCategory;
    severity?: AuditSeverity;
    action: string;
    details: string;
  }
): Promise<void> {
  try {
    await fetch('/api/portal/audit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
    });
  } catch {
    // Non-blocking audit telemetry
  }
}
