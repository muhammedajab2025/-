import type {
  CompanySubTab,
  InternalStaffRole,
  PillarKey,
  ProjectSubTab,
  UserRole,
} from '../types/erp';

export interface PublicAuthUser {
  id: string;
  username: string;
  name: string;
  jobTitle: string;
  role: UserRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  active: boolean;
  employeeId?: string;
  subcontractorId?: string;
  partyId?: string;
  customAllowedPillars?: PillarKey[];
  customAllowedCompanyTabs?: CompanySubTab[];
  customAllowedProjectTabs?: ProjectSubTab[];
  expiresAt?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
}

export interface AuthStatusResponse {
  gmConfigured: boolean;
  envAdminConfigured: boolean;
  usersCount: number;
}

export interface AuthSessionResponse {
  token: string;
  user: PublicAuthUser;
}

export interface UpsertServerAuthUserInput {
  id?: string;
  username: string;
  passcode?: string;
  name: string;
  jobTitle: string;
  role: UserRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  active: boolean;
  customAllowedPillars?: PillarKey[];
  customAllowedCompanyTabs?: CompanySubTab[];
  customAllowedProjectTabs?: ProjectSubTab[];
  expiresAt?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
}

export interface SubcontractorApplicationInput {
  companyName: string;
  contactName: string;
  commercialReg: string;
  specialty: string;
  phone: string;
  email: string;
  username: string;
  passcode: string;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'تعذر إتمام الطلب مع الخادم.');
  }
  return data;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  const res = await fetch('/api/auth/status');
  return parseJsonResponse<AuthStatusResponse>(res);
}

export async function bootstrapGeneralManager(input: {
  username: string;
  passcode: string;
  name: string;
  jobTitle?: string;
}): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/bootstrap-gm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<AuthSessionResponse>(res);
}

export async function applySubcontractorQualification(
  input: SubcontractorApplicationInput
): Promise<{ submitted: boolean; message: string; subcontractorId: string }> {
  const res = await fetch('/api/subcontractors/apply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<{ submitted: boolean; message: string; subcontractorId: string }>(res);
}

export async function loginEmployee(
  username: string,
  passcode: string
): Promise<AuthSessionResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, passcode }),
  });
  return parseJsonResponse<AuthSessionResponse>(res);
}

export async function fetchCurrentAuthUser(token: string): Promise<PublicAuthUser> {
  const res = await fetch('/api/auth/me', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ user: PublicAuthUser }>(res);
  return data.user;
}

export async function fetchServerAuthUsers(token: string): Promise<PublicAuthUser[]> {
  const res = await fetch('/api/auth/users', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await parseJsonResponse<{ users: PublicAuthUser[] }>(res);
  return data.users;
}

export async function grantEmployeeAccess(
  token: string,
  input: {
    employeeId?: string;
    username: string;
    passcode?: string;
    name: string;
    jobTitle: string;
    role: InternalStaffRole;
    expiresAt?: string;
    customAllowedPillars?: PillarKey[];
    customAllowedCompanyTabs?: CompanySubTab[];
  }
): Promise<{ user: PublicAuthUser; pendingApproval: boolean }> {
  const res = await fetch('/api/auth/employee-access', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<{ user: PublicAuthUser; pendingApproval: boolean }>(res);
}

export async function revokeEmployeeAccess(
  token: string,
  input: {
    authUserId?: string;
    employeeId?: string;
    username?: string;
    name?: string;
  }
): Promise<{ revoked: boolean; revokedIds: string[] }> {
  const res = await fetch('/api/auth/revoke-employee', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  return parseJsonResponse<{ revoked: boolean; revokedIds: string[] }>(res);
}

export async function toggleEmployeeAccess(
  token: string,
  authUserId: string,
  active: boolean
): Promise<PublicAuthUser> {
  const res = await fetch('/api/auth/toggle-employee-access', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ authUserId, active }),
  });
  const data = await parseJsonResponse<{ user: PublicAuthUser }>(res);
  return data.user;
}

export async function upsertServerAuthUser(
  token: string,
  input: UpsertServerAuthUserInput
): Promise<PublicAuthUser> {
  const res = await fetch('/api/auth/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponse<{ user: PublicAuthUser }>(res);
  return data.user;
}

export async function deleteServerAuthUser(token: string, id: string): Promise<void> {
  const res = await fetch(`/api/auth/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  await parseJsonResponse<{ deleted: boolean }>(res);
}

export async function changeOwnPasscode(
  token: string,
  currentPasscode: string,
  newPasscode: string
): Promise<void> {
  const res = await fetch('/api/auth/change-passcode', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ currentPasscode, newPasscode }),
  });
  await parseJsonResponse<{ updated: boolean }>(res);
}
