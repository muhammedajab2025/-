import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';

dotenv.config();

import {
  readOpsStore,
  registerOpsRoutes,
  writeOpsStore,
  type OpsAuthRole,
} from './serverOps.ts';

type AuthRole = OpsAuthRole;

type EmployeeRole = Exclude<AuthRole, 'subcontractor' | 'client' | 'consultant' | 'supplier'>;
type SubcontractorStatus = 'pending' | 'approved' | 'suspended';
type SubcontractorBidStatus = 'pending' | 'recommended' | 'awarded' | 'rejected';
type SubcontractorClaimStatus = 'submitted' | 'reviewed' | 'approved' | 'paid' | 'rejected';
type NoticeSeverity = 'warning' | 'hse' | 'delay';
type NoticeStatus = 'open' | 'responded' | 'resolved';
type ApprovalKind =
  | 'subcontractor_qualification'
  | 'subcontractor_bid'
  | 'subcontractor_claim'
  | 'employee_access'
  | 'purchase_request'
  | 'change_order';
type ApprovalStatus = 'pending' | 'approved' | 'rejected';

type AuditCategory =
  | 'auth'
  | 'hr_access'
  | 'subcontractors'
  | 'approvals'
  | 'operations'
  | 'procurement'
  | 'projects_exec'
  | 'external_portal';
type AuditSeverity = 'info' | 'warning' | 'critical';

interface StoredAuthRecord {
  id: string;
  username: string;
  passcodeHash: string;
  name: string;
  jobTitle: string;
  role: AuthRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  active: boolean;
  employeeId?: string;
  subcontractorId?: string;
  partyId?: string;
  customAllowedPillars?: string[];
  customAllowedCompanyTabs?: string[];
  customAllowedProjectTabs?: string[];
  expiresAt?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
  lastLoginAt?: string;
  lastLoginIp?: string;
  failedAttempts?: number;
  lastFailedAt?: string;
  createdAt: string;
  updatedAt: string;
}

interface StaffMonitorEntry {
  id: string;
  username: string;
  name: string;
  jobTitle: string;
  role: AuthRole;
  active: boolean;
  employeeId?: string;
  subcontractorId?: string;
  expiresAt?: string;
  customAllowedPillars?: string[];
  customAllowedCompanyTabs?: string[];
  assignedProjectNames?: string[];
  lastLoginAt?: string;
  lastLoginIp?: string;
  failedAttempts?: number;
  lastFailedAt?: string;
}

interface AuditEventRecord {
  id: string;
  category: AuditCategory;
  severity: AuditSeverity;
  actorName: string;
  actorUsername: string;
  actorRole: AuthRole | 'system';
  action: string;
  details: string;
  ip?: string;
  createdAt: string;
}

interface PublicAuthUser {
  id: string;
  username: string;
  name: string;
  jobTitle: string;
  role: AuthRole;
  approvalLimit: number;
  canStampOfficial: boolean;
  active: boolean;
  employeeId?: string;
  subcontractorId?: string;
  partyId?: string;
  customAllowedPillars?: string[];
  customAllowedCompanyTabs?: string[];
  customAllowedProjectTabs?: string[];
  expiresAt?: string;
  assignedProjectIds?: string[];
  assignedProjectNames?: string[];
}

interface SubcontractorRecord {
  id: string;
  companyName: string;
  contactName: string;
  commercialReg: string;
  specialty: string;
  phone: string;
  email: string;
  username: string;
  status: SubcontractorStatus;
  ratingNote?: string;
  avgRating?: number;
  evaluationsCount?: number;
  createdAt: string;
  updatedAt: string;
}

interface SubcontractorTenderRecord {
  id: string;
  code: string;
  title: string;
  specialty: string;
  projectName: string;
  deadline: string;
  scopeSummary: string;
  estimatedBudget?: number;
  visibility?: 'public' | 'limited' | 'direct';
  invitedSubcontractorIds?: string[];
  status: 'open' | 'closed' | 'awarded';
  createdAt: string;
}

interface SubcontractorBidRecord {
  id: string;
  tenderId: string;
  tenderCode: string;
  tenderTitle: string;
  subcontractorId: string;
  subcontractorName: string;
  amount: number;
  durationDays: number;
  notes: string;
  status: SubcontractorBidStatus;
  createdAt: string;
  updatedAt: string;
}

interface SubcontractorClaimRecord {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  contractTitle: string;
  claimNumber: string;
  amount: number;
  notes: string;
  status: SubcontractorClaimStatus;
  createdAt: string;
  updatedAt: string;
}

interface SubcontractorNoticeRecord {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  severity: NoticeSeverity;
  title: string;
  details: string;
  issuedBy: string;
  status: NoticeStatus;
  responseNote?: string;
  respondedAt?: string;
  createdAt: string;
}

interface TenderInquiryRecord {
  id: string;
  tenderId: string;
  tenderTitle: string;
  authorName: string;
  authorRole: AuthRole;
  question: string;
  answer?: string;
  answeredBy?: string;
  createdAt: string;
  answeredAt?: string;
}

interface SubcontractorEvaluationRecord {
  id: string;
  subcontractorId: string;
  subcontractorName: string;
  projectName: string;
  qualityScore: number;
  scheduleScore: number;
  safetyScore: number;
  overallScore: number;
  notes: string;
  evaluatedBy: string;
  createdAt: string;
}

interface ApprovalRequestRecord {
  id: string;
  kind: ApprovalKind;
  targetId: string;
  title: string;
  summary: string;
  requestedBy: string;
  amount?: number;
  status: ApprovalStatus;
  decisionNote?: string;
  createdAt: string;
  decidedAt?: string;
}

interface PortalStore {
  subcontractors: SubcontractorRecord[];
  openTenders: SubcontractorTenderRecord[];
  bids: SubcontractorBidRecord[];
  claims: SubcontractorClaimRecord[];
  notices: SubcontractorNoticeRecord[];
  approvals: ApprovalRequestRecord[];
  inquiries: TenderInquiryRecord[];
  evaluations: SubcontractorEvaluationRecord[];
}

interface AuthenticatedRequest extends Request {
  authUser?: PublicAuthUser;
}

const VALID_ROLES: AuthRole[] = [
  'general_manager',
  'finance_manager',
  'tenders_director',
  'project_manager',
  'hse_officer',
  'temp_specialist',
  'subcontractor',
  'client',
  'consultant',
  'supplier',
];

const EMPLOYEE_ROLES: EmployeeRole[] = [
  'general_manager',
  'finance_manager',
  'tenders_director',
  'project_manager',
  'hse_officer',
  'temp_specialist',
];

const VALID_PILLARS = new Set(['dashboard', 'company', 'tenders', 'projects']);
const VALID_COMPANY_TABS = new Set([
  'hr',
  'fleet',
  'finance',
  'procurement',
  'contracts',
  'parties',
  'subcontractors',
  'identity',
]);
const VALID_PROJECT_TABS = new Set(['active', 'schedule', 'claims', 'hse']);

const DATA_DIR = path.resolve(process.cwd(), '.data');
const AUTH_STORE_PATH = path.resolve(DATA_DIR, 'auth-store.json');
const PORTAL_STORE_PATH = path.resolve(DATA_DIR, 'subcontractor-portal.json');
const AUDIT_STORE_PATH = path.resolve(DATA_DIR, 'audit-log.json');
const MAX_AUDIT_EVENTS = 200;
const VALID_AUDIT_CATEGORIES: AuditCategory[] = [
  'auth',
  'hr_access',
  'subcontractors',
  'approvals',
  'operations',
  'procurement',
  'projects_exec',
  'external_portal',
];
const VALID_AUDIT_SEVERITIES: AuditSeverity[] = ['info', 'warning', 'critical'];
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const USERNAME_RE = /^[a-zA-Z0-9_.\-]{3,40}$/;

const ROLE_DEFAULTS: Record<
  AuthRole,
  { jobTitle: string; approvalLimit: number; canStampOfficial: boolean }
> = {
  general_manager: {
    jobTitle: 'صاحب العمل / المدير العام',
    approvalLimit: 100_000_000,
    canStampOfficial: true,
  },
  finance_manager: {
    jobTitle: 'المدير المالي / المحاسب',
    approvalLimit: 5_000_000,
    canStampOfficial: false,
  },
  tenders_director: {
    jobTitle: 'مهندس التسعير / مدير المناقصات',
    approvalLimit: 15_000_000,
    canStampOfficial: false,
  },
  project_manager: {
    jobTitle: 'مهندس / مدير مشاريع',
    approvalLimit: 1_500_000,
    canStampOfficial: false,
  },
  hse_officer: {
    jobTitle: 'مشرف الجودة والسلامة HSE',
    approvalLimit: 250_000,
    canStampOfficial: false,
  },
  temp_specialist: {
    jobTitle: 'موظف مؤقت / متخصص',
    approvalLimit: 50_000,
    canStampOfficial: false,
  },
  subcontractor: {
    jobTitle: 'مقاول باطن معتمد',
    approvalLimit: 0,
    canStampOfficial: false,
  },
  client: {
    jobTitle: 'عميل / مالك مشروع',
    approvalLimit: 0,
    canStampOfficial: false,
  },
  consultant: {
    jobTitle: 'استشاري هندسي مشرف',
    approvalLimit: 0,
    canStampOfficial: false,
  },
  supplier: {
    jobTitle: 'مورّد مواد ومعدات',
    approvalLimit: 0,
    canStampOfficial: false,
  },
};

// In-memory login & public application throttle (IP + username/route)
const failedLogins = new Map<string, { count: number; resetAt: number }>();

function assertSafePath(targetPath: string): string {
  const resolved = path.resolve(targetPath);
  if (!resolved.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid data store path.');
  }
  return resolved;
}

function readAuthStore(): StoredAuthRecord[] {
  const safePath = assertSafePath(AUTH_STORE_PATH);
  if (!fs.existsSync(safePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as StoredAuthRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAuthStore(records: StoredAuthRecord[]): void {
  const safePath = assertSafePath(AUTH_STORE_PATH);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(safePath, JSON.stringify(records, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function createInitialPortalStore(): PortalStore {
  const now = new Date().toISOString();
  return {
    subcontractors: [],
    openTenders: [
      {
        id: 'stnd_seed_01',
        code: 'SUB-TND-01',
        title: 'حزمة أعمال التكييف المركزي والتهوية (HVAC)',
        specialty: 'أعمال إلكتروميكانيك وتكييف',
        projectName: 'مجمع المقر الإداري الرئيسي',
        deadline: '2026-12-28',
        scopeSummary: 'توريد وتركيب وفحص أنظمة التبريد المركزي ومجاري الهواء حسب المخططات المعتمدة.',
        estimatedBudget: 1850000,
        visibility: 'public',
        status: 'open',
        createdAt: now,
      },
      {
        id: 'stnd_seed_02',
        code: 'SUB-TND-02',
        title: 'تنفيذ واجهات الألمنيوم والزجاج المعماري',
        specialty: 'أعمال واجهات وتشطيبات',
        projectName: 'المرحلة الثانية — المباني المساندة',
        deadline: '2027-01-10',
        scopeSummary: 'تصنيع وتركيب كيرتن وول مزدوج معزول حرارياً مع اختبارات تسرب المياه والهواء.',
        estimatedBudget: 1200000,
        visibility: 'public',
        status: 'open',
        createdAt: now,
      },
    ],
    bids: [],
    claims: [],
    notices: [],
    approvals: [],
    inquiries: [
      {
        id: 'inq_seed_01',
        tenderId: 'stnd_seed_01',
        tenderTitle: 'حزمة أعمال التكييف المركزي والتهوية (HVAC)',
        authorName: 'مقاول باطن استفسار تمهيدي',
        authorRole: 'subcontractor',
        question: 'هل يشمل نطاق العقد اختبارات الموازنة الهوائية TAB والضمان سنتين؟',
        answer: 'نعم، اختبارات TAB وضمان التشغيل لمدة 24 شهراً مشمولة في العقد.',
        answeredBy: 'م. ريم الراشد',
        createdAt: now,
        answeredAt: now,
      },
    ],
    evaluations: [],
  };
}

function readPortalStore(): PortalStore {
  const safePath = assertSafePath(PORTAL_STORE_PATH);
  if (!fs.existsSync(safePath)) {
    const initial = createInitialPortalStore();
    writePortalStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalStore>;
    return {
      subcontractors: Array.isArray(parsed.subcontractors) ? parsed.subcontractors : [],
      openTenders: Array.isArray(parsed.openTenders) ? parsed.openTenders : [],
      bids: Array.isArray(parsed.bids) ? parsed.bids : [],
      claims: Array.isArray(parsed.claims) ? parsed.claims : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
      approvals: Array.isArray(parsed.approvals) ? parsed.approvals : [],
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : [],
      evaluations: Array.isArray(parsed.evaluations) ? parsed.evaluations : [],
    };
  } catch {
    return createInitialPortalStore();
  }
}

function writePortalStore(store: PortalStore): void {
  const safePath = assertSafePath(PORTAL_STORE_PATH);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(safePath, JSON.stringify(store, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function readAuditStore(): AuditEventRecord[] {
  const safePath = assertSafePath(AUDIT_STORE_PATH);
  if (!fs.existsSync(safePath)) {
    return [];
  }
  try {
    const raw = fs.readFileSync(safePath, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AuditEventRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAuditStore(events: AuditEventRecord[]): void {
  const safePath = assertSafePath(AUDIT_STORE_PATH);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(safePath, JSON.stringify(events.slice(0, MAX_AUDIT_EVENTS), null, 2), {
    encoding: 'utf8',
    mode: 0o600,
  });
}

function getClientIp(req: Request): string {
  const ip = typeof req.ip === 'string' && req.ip.trim().length > 0 ? req.ip.trim() : 'local';
  return ip.slice(0, 64);
}

function recordAuditEvent(input: {
  category: AuditCategory;
  severity?: AuditSeverity;
  actorName: string;
  actorUsername: string;
  actorRole: AuthRole | 'system';
  action: string;
  details: string;
  ip?: string;
}): void {
  const event: AuditEventRecord = {
    id: makeServerId('aud'),
    category: input.category,
    severity: input.severity ?? 'info',
    actorName: input.actorName.trim().slice(0, 120),
    actorUsername: input.actorUsername.trim().toLowerCase().slice(0, 40),
    actorRole: input.actorRole,
    action: input.action.trim().slice(0, 160),
    details: input.details.trim().slice(0, 400),
    ip: input.ip ? input.ip.slice(0, 64) : undefined,
    createdAt: new Date().toISOString(),
  };
  const existing = readAuditStore();
  writeAuditStore([event, ...existing]);
}

function makeServerId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscode(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(passcode, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function isAuthExpired(rec: StoredAuthRecord): boolean {
  if (!rec.expiresAt || typeof rec.expiresAt !== 'string') return false;
  const trimmed = rec.expiresAt.trim();
  if (!trimmed) return false;
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? Date.parse(`${trimmed}T23:59:59Z`)
    : Date.parse(trimmed);
  if (!Number.isFinite(ms)) return false;
  return Date.now() > ms;
}

function sanitizeAccessArray(raw: unknown, allowedSet: Set<string>): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter((v): v is string => typeof v === 'string' && allowedSet.has(v));
}

function toPublicUser(rec: StoredAuthRecord): PublicAuthUser {
  return {
    id: rec.id,
    username: rec.username,
    name: rec.name,
    jobTitle: rec.jobTitle,
    role: rec.role,
    approvalLimit: rec.approvalLimit,
    canStampOfficial: rec.canStampOfficial,
    active: rec.active,
    employeeId: rec.employeeId,
    subcontractorId: rec.subcontractorId,
    partyId: rec.partyId,
    customAllowedPillars: rec.customAllowedPillars,
    customAllowedCompanyTabs: rec.customAllowedCompanyTabs,
    customAllowedProjectTabs: rec.customAllowedProjectTabs,
    expiresAt: rec.expiresAt,
    assignedProjectIds: rec.assignedProjectIds,
    assignedProjectNames: rec.assignedProjectNames,
  };
}

function toStaffMonitorEntry(rec: StoredAuthRecord): StaffMonitorEntry {
  return {
    id: rec.id,
    username: rec.username,
    name: rec.name,
    jobTitle: rec.jobTitle,
    role: rec.role,
    active: rec.active,
    employeeId: rec.employeeId,
    subcontractorId: rec.subcontractorId,
    expiresAt: rec.expiresAt,
    customAllowedPillars: rec.customAllowedPillars,
    customAllowedCompanyTabs: rec.customAllowedCompanyTabs,
    assignedProjectNames: rec.assignedProjectNames,
    lastLoginAt: rec.lastLoginAt,
    lastLoginIp: rec.lastLoginIp,
    failedAttempts: rec.failedAttempts ?? 0,
    lastFailedAt: rec.lastFailedAt,
  };
}

function signSessionToken(user: PublicAuthUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      username: user.username,
      role: user.role,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string
): { uid: string; username: string; role: AuthRole; exp: number } | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid?: string;
      username?: string;
      role?: AuthRole;
      exp?: number;
    };
    if (
      !decoded ||
      typeof decoded.uid !== 'string' ||
      typeof decoded.username !== 'string' ||
      typeof decoded.role !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return {
      uid: decoded.uid,
      username: decoded.username,
      role: decoded.role,
      exp: decoded.exp,
    };
  } catch {
    return null;
  }
}

function getEnvAdminUser(): PublicAuthUser | null {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  if (!envPass) return null;
  const envUsername = (process.env.ADMIN_USERNAME?.trim() || 'admin').toLowerCase();
  return {
    id: 'usr_env_gm',
    username: envUsername,
    name: 'المدير العام',
    jobTitle: 'صاحب العمل / المدير العام',
    role: 'general_manager',
    approvalLimit: 100_000_000,
    canStampOfficial: true,
    active: true,
  };
}

function getSubcontractorStatusForAuthUser(rec: StoredAuthRecord): SubcontractorStatus | null {
  if (rec.role !== 'subcontractor') return null;
  const portal = readPortalStore();
  const matched = portal.subcontractors.find(
    (s) => s.id === rec.subcontractorId || s.username === rec.username
  );
  return matched ? matched.status : 'suspended';
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول أولاً.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const claims = verifySessionToken(token);
  if (!claims) {
    res.status(401).json({ error: 'انتهت جلسة الدخول، يرجى إعادة تسجيل الدخول.' });
    return;
  }

  const envAdmin = getEnvAdminUser();
  if (envAdmin && claims.uid === envAdmin.id) {
    req.authUser = envAdmin;
    next();
    return;
  }

  const users = readAuthStore();
  const found = users.find((u) => u.id === claims.uid && u.active);
  if (!found) {
    res.status(401).json({ error: 'تم إلغاء أو إيقاف تصريح الدخول لهذا الحساب.' });
    return;
  }

  if (isAuthExpired(found)) {
    res.status(401).json({ error: 'انتهت صلاحية هذا الحساب المؤقت تلقائياً — يرجى مراجعة الإدارة العليا.' });
    return;
  }

  if (found.role === 'subcontractor') {
    const subStatus = getSubcontractorStatusForAuthUser(found);
    if (subStatus !== 'approved') {
      res.status(401).json({ error: 'تصريح مقاول الباطن غير مفعل أو بانتظار اعتماد الإدارة.' });
      return;
    }
  }

  req.authUser = toPublicUser(found);
  next();
}

function isNonEmptyStr(val: unknown, min: number, max: number): val is string {
  return typeof val === 'string' && val.trim().length >= min && val.trim().length <= max;
}

function checkRateLimit(key: string, maxAttempts = 10): boolean {
  const now = Date.now();
  const entry = failedLogins.get(key);
  if (!entry || entry.resetAt < now) {
    return true;
  }
  return entry.count < maxAttempts;
}

function recordRateAttempt(key: string): void {
  const now = Date.now();
  const entry = failedLogins.get(key);
  if (!entry || entry.resetAt < now) {
    failedLogins.set(key, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envPass = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const users = readAuthStore();
    const hasGm = users.some((u) => u.role === 'general_manager' && u.active);
    res.json({
      gmConfigured: hasGm,
      envAdminConfigured: envPass,
      usersCount: users.length,
    });
  });

  // One-time Owner / GM setup only when no active GM exists in auth-store
  app.post('/api/auth/bootstrap-gm', (req: Request, res: Response) => {
    const users = readAuthStore();
    if (users.some((u) => u.role === 'general_manager' && u.active)) {
      res.status(409).json({ error: 'تم إعداد حساب صاحب العمل / المدير العام مسبقاً.' });
      return;
    }

    const { username, passcode, name, jobTitle } = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(passcode, 6, 64) ||
      !isNonEmptyStr(name, 2, 120)
    ) {
      res.status(400).json({
        error:
          'يرجى إدخال الاسم الكامل، اسم مستخدم إنجليزي (3 أحرف فأكثر)، ورمز مرور لا يقل عن 6 خانات.',
      });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const envAdmin = getEnvAdminUser();
    if ((envAdmin && cleanUsername === envAdmin.username) || users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً.' });
      return;
    }

    const now = new Date().toISOString();
    const gmRecord: StoredAuthRecord = {
      id: 'usr_seed_gm',
      username: cleanUsername,
      passcodeHash: hashPasscode(passcode),
      name: name.trim(),
      jobTitle: isNonEmptyStr(jobTitle, 2, 100) ? jobTitle.trim() : 'صاحب العمل / المدير العام',
      role: 'general_manager',
      approvalLimit: 100_000_000,
      canStampOfficial: true,
      active: true,
      lastLoginAt: now,
      lastLoginIp: getClientIp(req),
      failedAttempts: 0,
      createdAt: now,
      updatedAt: now,
    };

    writeAuthStore([gmRecord, ...users]);
    recordAuditEvent({
      category: 'auth',
      severity: 'info',
      actorName: gmRecord.name,
      actorUsername: gmRecord.username,
      actorRole: 'general_manager',
      action: 'تأسيس حساب صاحب العمل / المدير العام',
      details: `تم تفعيل الإدارة العليا للحساب (@${gmRecord.username}) وتسجيل الدخول الأول.`,
      ip: getClientIp(req),
    });
    const publicUser = toPublicUser(gmRecord);
    const token = signSessionToken(publicUser);
    res.status(201).json({ token, user: publicUser });
  });

  // Public Subcontractor Qualification Application (pending GM approval in Dashboard)
  app.post('/api/subcontractors/apply', (req: Request, res: Response) => {
    const rateKey = `sub_apply:${req.ip || 'local'}`;
    if (!checkRateLimit(rateKey, 8)) {
      res.status(429).json({ error: 'تم استلام عدة طلبات متتالية، يرجى المحاولة بعد دقائق.' });
      return;
    }
    recordRateAttempt(rateKey);

    const {
      companyName,
      contactName,
      commercialReg,
      specialty,
      phone,
      email,
      username,
      passcode,
    } = req.body as Record<string, unknown>;

    if (
      !isNonEmptyStr(companyName, 2, 140) ||
      !isNonEmptyStr(contactName, 2, 120) ||
      !isNonEmptyStr(commercialReg, 2, 64) ||
      !isNonEmptyStr(specialty, 2, 120) ||
      !isNonEmptyStr(phone, 5, 40) ||
      !isNonEmptyStr(email, 4, 120) ||
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(passcode, 6, 64)
    ) {
      res.status(400).json({
        error:
          'يرجى استكمال جميع بيانات المنشأة، التخصص، اسم مستخدم إنجليزي (3 أحرف+)، ورمز مرور (6 خانات+).',
      });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const envAdmin = getEnvAdminUser();
    const users = readAuthStore();
    if ((envAdmin && cleanUsername === envAdmin.username) || users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً، يرجى اختيار اسم مستخدم آخر.' });
      return;
    }

    const portal = readPortalStore();
    if (portal.subcontractors.some((s) => s.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً في سجل مقاولي الباطن.' });
      return;
    }

    const now = new Date().toISOString();
    const subId = makeServerId('sub');
    const authId = makeServerId('usr_sub');

    const newSub: SubcontractorRecord = {
      id: subId,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      commercialReg: commercialReg.trim(),
      specialty: specialty.trim(),
      phone: phone.trim(),
      email: email.trim(),
      username: cleanUsername,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const newAuth: StoredAuthRecord = {
      id: authId,
      username: cleanUsername,
      passcodeHash: hashPasscode(passcode),
      name: companyName.trim(),
      jobTitle: `مقاول باطن · ${specialty.trim()}`,
      role: 'subcontractor',
      approvalLimit: 0,
      canStampOfficial: false,
      active: false,
      subcontractorId: subId,
      createdAt: now,
      updatedAt: now,
    };

    const approval: ApprovalRequestRecord = {
      id: makeServerId('apr'),
      kind: 'subcontractor_qualification',
      targetId: subId,
      title: `طلب تأهيل مقاول باطن: ${newSub.companyName}`,
      summary: `التخصص: ${newSub.specialty} · السجل: ${newSub.commercialReg} · المسؤول: ${newSub.contactName} (@${cleanUsername})`,
      requestedBy: newSub.contactName,
      status: 'pending',
      createdAt: now,
    };

    portal.subcontractors.unshift(newSub);
    portal.approvals.unshift(approval);
    writePortalStore(portal);
    writeAuthStore([newAuth, ...users]);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: newSub.companyName,
      actorUsername: cleanUsername,
      actorRole: 'subcontractor',
      action: 'تقديم طلب تأهيل مقاول باطن',
      details: `تخصص ${newSub.specialty} · بانتظار اعتماد صاحب العمل / المدير العام.`,
      ip: getClientIp(req),
    });

    res.status(201).json({
      submitted: true,
      message:
        'تم إرسال طلب تأهيل مقاول الباطن إلى لوحة القيادة؛ سيتم تفعيل دخولك فور موافقة صاحب العمل / المدير العام.',
      subcontractorId: subId,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { username, passcode } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(username, 2, 40) || typeof passcode !== 'string' || passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({ error: 'يرجى إدخال اسم المستخدم ورمز المرور.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const clientIp = getClientIp(req);
    const rateKey = `${clientIp}:${cleanUsername}`;
    if (!checkRateLimit(rateKey)) {
      recordAuditEvent({
        category: 'auth',
        severity: 'critical',
        actorName: cleanUsername,
        actorUsername: cleanUsername,
        actorRole: 'system',
        action: 'حظر مؤقت بسبب محاولات دخول متكررة',
        details: `تم تفعيل قيد الحماية للحساب (@${cleanUsername}) بعد تجاوز عدد المحاولات المسموح به.`,
        ip: clientIp,
      });
      res.status(429).json({ error: 'محاولات دخول متكررة، يرجى الانتظار بضع دقائق.' });
      return;
    }

    const envPass = process.env.ADMIN_PASSCODE?.trim();
    const envAdmin = getEnvAdminUser();
    if (envPass && envAdmin && cleanUsername === envAdmin.username) {
      if (!timingSafeTextEqual(passcode, envPass)) {
        recordRateAttempt(rateKey);
        recordAuditEvent({
          category: 'auth',
          severity: 'warning',
          actorName: envAdmin.name,
          actorUsername: envAdmin.username,
          actorRole: 'general_manager',
          action: 'محاولة دخول برمز مرور خاطئ (حساب الإدارة)',
          details: `فشل التحقق من رمز المرور لحساب (@${envAdmin.username}).`,
          ip: clientIp,
        });
        res.status(401).json({ error: 'اسم المستخدم أو رمز المرور غير صحيح.' });
        return;
      }
      failedLogins.delete(rateKey);
      recordAuditEvent({
        category: 'auth',
        severity: 'info',
        actorName: envAdmin.name,
        actorUsername: envAdmin.username,
        actorRole: 'general_manager',
        action: 'تسجيل دخول ناجح للمنصة',
        details: `دخول حساب المدير العام (@${envAdmin.username}).`,
        ip: clientIp,
      });
      const token = signSessionToken(envAdmin);
      res.json({ token, user: envAdmin });
      return;
    }

    const users = readAuthStore();
    const foundIdx = users.findIndex((u) => u.username === cleanUsername);
    const found = foundIdx >= 0 ? users[foundIdx] : undefined;
    const now = new Date().toISOString();

    if (!found || !verifyPasscode(passcode, found.passcodeHash)) {
      recordRateAttempt(rateKey);
      if (found) {
        users[foundIdx] = {
          ...found,
          failedAttempts: (found.failedAttempts ?? 0) + 1,
          lastFailedAt: now,
        };
        writeAuthStore(users);
      }
      recordAuditEvent({
        category: 'auth',
        severity: 'warning',
        actorName: found ? found.name : cleanUsername,
        actorUsername: cleanUsername,
        actorRole: found ? found.role : 'system',
        action: found ? 'محاولة دخول برمز مرور خاطئ' : 'محاولة دخول باسم مستخدم غير مسجل',
        details: `محاولة مرفوضة للحساب (@${cleanUsername}).`,
        ip: clientIp,
      });
      res.status(401).json({ error: 'اسم المستخدم أو رمز المرور غير صحيح.' });
      return;
    }

    if (found.role === 'subcontractor') {
      const subStatus = getSubcontractorStatusForAuthUser(found);
      if (subStatus === 'pending' || !found.active) {
        if (subStatus === 'suspended') {
          recordAuditEvent({
            category: 'auth',
            severity: 'warning',
            actorName: found.name,
            actorUsername: found.username,
            actorRole: found.role,
            action: 'محاولة دخول لحساب مقاول موقوف',
            details: `تم منع دخول (@${found.username}) لكون الحساب موقوفاً.`,
            ip: clientIp,
          });
          res.status(403).json({ error: 'تم إيقاف حساب مقاول الباطن من قبل الإدارة.' });
          return;
        }
        recordAuditEvent({
          category: 'auth',
          severity: 'info',
          actorName: found.name,
          actorUsername: found.username,
          actorRole: found.role,
          action: 'محاولة دخول مقاول قبل الاعتماد النهائي',
          details: `حساب (@${found.username}) بانتظار موافقة صاحب العمل.`,
          ip: clientIp,
        });
        res.status(403).json({
          error: 'طلب تأهيل مقاول الباطن بانتظار اعتماد صاحب العمل / المدير العام في لوحة القيادة.',
        });
        return;
      }
      if (subStatus === 'suspended') {
        recordAuditEvent({
          category: 'auth',
          severity: 'warning',
          actorName: found.name,
          actorUsername: found.username,
          actorRole: found.role,
          action: 'محاولة دخول لحساب مقاول موقوف',
          details: `تم منع دخول (@${found.username}) لكون الحساب موقوفاً.`,
          ip: clientIp,
        });
        res.status(403).json({ error: 'تم إيقاف حساب مقاول الباطن من قبل الإدارة.' });
        return;
      }
    } else if (!found.active) {
      recordAuditEvent({
        category: 'auth',
        severity: 'warning',
        actorName: found.name,
        actorUsername: found.username,
        actorRole: found.role,
        action: 'محاولة دخول لحساب موظف موقوف / معلق',
        details: `تم منع دخول الموظف (@${found.username}) لعدم تفعيل تصريحه.`,
        ip: clientIp,
      });
      res.status(403).json({
        error: 'حساب الموظف غير مفعل أو بانتظار موافقة صاحب العمل / المدير العام.',
      });
      return;
    }

    if (isAuthExpired(found)) {
      recordAuditEvent({
        category: 'auth',
        severity: 'warning',
        actorName: found.name,
        actorUsername: found.username,
        actorRole: found.role,
        action: 'منع دخول حساب مؤقت منتهي الصلاحية',
        details: `انتهى التصريح بتاريخ (${found.expiresAt}) للحساب (@${found.username}).`,
        ip: clientIp,
      });
      res.status(403).json({
        error: `انتهت صلاحية هذا الحساب المؤقت بتاريخ ${found.expiresAt} — يرجى مراجعة الإدارة لتجديد التصريح.`,
      });
      return;
    }

    failedLogins.delete(rateKey);
    users[foundIdx] = {
      ...found,
      lastLoginAt: now,
      lastLoginIp: clientIp,
      failedAttempts: 0,
    };
    writeAuthStore(users);
    recordAuditEvent({
      category: 'auth',
      severity: 'info',
      actorName: found.name,
      actorUsername: found.username,
      actorRole: found.role,
      action: 'تسجيل دخول ناجح للمنصة',
      details: `${found.jobTitle} (@${found.username}).`,
      ip: clientIp,
    });
    const publicUser = toPublicUser(users[foundIdx]);
    const token = signSessionToken(publicUser);
    res.json({ token, user: publicUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.authUser });
  });

  app.get('/api/auth/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.json({ users: [current] });
      return;
    }
    const users = readAuthStore().map(toPublicUser);
    res.json({ users });
  });

  // Grant or update employee login access from HR list (قائمة الكوادر)
  app.post('/api/auth/employee-access', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager' && current.role !== 'project_manager') {
      res.status(403).json({ error: 'صلاحية منح دخول الكوادر مقتصرة على الإدارة أو مدير المشاريع.' });
      return;
    }

    const {
      employeeId,
      username,
      passcode,
      name,
      jobTitle,
      role,
      expiresAt,
      customAllowedPillars,
      customAllowedCompanyTabs,
    } = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(name, 2, 120) ||
      typeof role !== 'string' ||
      !EMPLOYEE_ROLES.includes(role as EmployeeRole)
    ) {
      res.status(400).json({ error: 'بيانات تصريح الدخول للموظف غير مكتملة أو اسم المستخدم غير صالح.' });
      return;
    }

    const targetRole = role as EmployeeRole;
    if (targetRole === 'general_manager' && current.role !== 'general_manager') {
      res.status(403).json({ error: 'لا يمكن لغير المدير العام منح صلاحية المدير العام.' });
      return;
    }

    const cleanExpiresAt = isNonEmptyStr(expiresAt, 8, 32) ? expiresAt.trim() : undefined;
    if (targetRole === 'temp_specialist' && !cleanExpiresAt) {
      res.status(400).json({ error: 'يرجى تحديد تاريخ انتهاء الصلاحية للحساب المؤقت.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmployeeId = isNonEmptyStr(employeeId, 2, 80) ? employeeId.trim() : undefined;
    const envAdmin = getEnvAdminUser();
    if (envAdmin && cleanUsername === envAdmin.username) {
      res.status(409).json({ error: 'اسم المستخدم محجوز.' });
      return;
    }

    const users = readAuthStore();
    const existingIdx = users.findIndex(
      (u) =>
        (cleanEmployeeId && u.employeeId === cleanEmployeeId) ||
        u.username === cleanUsername
    );

    const conflict = users.find((u, idx) => u.username === cleanUsername && idx !== existingIdx);
    if (conflict) {
      res.status(409).json({ error: 'اسم المستخدم مسجل لموظف آخر.' });
      return;
    }

    const isGmCaller = current.role === 'general_manager';
    const defaults = ROLE_DEFAULTS[targetRole];
    const now = new Date().toISOString();
    const cleanPillars = isGmCaller ? sanitizeAccessArray(customAllowedPillars, VALID_PILLARS) : undefined;
    const cleanCompanyTabs = isGmCaller ? sanitizeAccessArray(customAllowedCompanyTabs, VALID_COMPANY_TABS) : undefined;

    let savedRecord: StoredAuthRecord;
    if (existingIdx >= 0) {
      const prev = users[existingIdx];
      let nextHash = prev.passcodeHash;
      if (typeof passcode === 'string' && passcode.trim().length > 0) {
        if (!isNonEmptyStr(passcode, 6, 64)) {
          res.status(400).json({ error: 'رمز المرور يجب أن لا يقل عن 6 خانات.' });
          return;
        }
        nextHash = hashPasscode(passcode);
      }
      savedRecord = {
        ...prev,
        username: cleanUsername,
        passcodeHash: nextHash,
        name: name.trim(),
        jobTitle: isNonEmptyStr(jobTitle, 2, 100) ? jobTitle.trim() : prev.jobTitle,
        role: targetRole,
        approvalLimit: defaults.approvalLimit,
        canStampOfficial: defaults.canStampOfficial,
        active: isGmCaller ? true : false,
        employeeId: cleanEmployeeId ?? prev.employeeId,
        expiresAt: cleanExpiresAt ?? prev.expiresAt,
        customAllowedPillars: cleanPillars ?? prev.customAllowedPillars,
        customAllowedCompanyTabs: cleanCompanyTabs ?? prev.customAllowedCompanyTabs,
        updatedAt: now,
      };
      users[existingIdx] = savedRecord;
      writeAuthStore(users);
    } else {
      if (!isNonEmptyStr(passcode, 6, 64)) {
        res.status(400).json({ error: 'يرجى تعيين رمز مرور لا يقل عن 6 خانات للموظف.' });
        return;
      }
      savedRecord = {
        id: makeServerId('usr_emp'),
        username: cleanUsername,
        passcodeHash: hashPasscode(passcode),
        name: name.trim(),
        jobTitle: isNonEmptyStr(jobTitle, 2, 100) ? jobTitle.trim() : defaults.jobTitle,
        role: targetRole,
        approvalLimit: defaults.approvalLimit,
        canStampOfficial: defaults.canStampOfficial,
        active: isGmCaller,
        employeeId: cleanEmployeeId,
        expiresAt: cleanExpiresAt,
        customAllowedPillars: cleanPillars,
        customAllowedCompanyTabs: cleanCompanyTabs,
        createdAt: now,
        updatedAt: now,
      };
      writeAuthStore([savedRecord, ...users]);
    }

    if (!isGmCaller) {
      const portal = readPortalStore();
      const existingPending = portal.approvals.find(
        (a) => a.kind === 'employee_access' && a.targetId === savedRecord.id && a.status === 'pending'
      );
      if (!existingPending) {
        portal.approvals.unshift({
          id: makeServerId('apr'),
          kind: 'employee_access',
          targetId: savedRecord.id,
          title: `طلب منح تصريح دخول موظف: ${savedRecord.name}`,
          summary: `الدور المطلوب: ${defaults.jobTitle} · المستخدم: @${savedRecord.username}`,
          requestedBy: current.name,
          status: 'pending',
          createdAt: now,
        });
        writePortalStore(portal);
      }
    }

    recordAuditEvent({
      category: 'hr_access',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: isGmCaller ? 'تفعيل تصريح دخول موظف من الكوادر' : 'طلب تصريح دخول موظف جديد',
      details: `${savedRecord.name} (@${savedRecord.username}) · الصلاحية: ${defaults.jobTitle}`,
      ip: getClientIp(req),
    });

    res.status(existingIdx >= 0 ? 200 : 201).json({
      user: toPublicUser(savedRecord),
      pendingApproval: !isGmCaller,
    });
  });

  // Automatic revocation when an employee is deleted from قائمة الكوادر
  app.post('/api/auth/revoke-employee', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager' && current.role !== 'project_manager') {
      res.status(403).json({ error: 'صلاحية إلغاء تصريح الدخول مقتصرة على الإدارة أو مدير المشاريع.' });
      return;
    }

    const { authUserId, employeeId, username, name } = req.body as Record<string, unknown>;
    const cleanAuthId = isNonEmptyStr(authUserId, 2, 80) ? authUserId.trim() : undefined;
    const cleanEmployeeId = isNonEmptyStr(employeeId, 2, 80) ? employeeId.trim() : undefined;
    const cleanUsername = isNonEmptyStr(username, 2, 40) ? username.trim().toLowerCase() : undefined;
    const cleanName = isNonEmptyStr(name, 2, 120) ? name.trim() : undefined;

    const users = readAuthStore();
    const removedIds: string[] = [];
    const remaining = users.filter((u) => {
      if (u.id === current.id || u.role === 'subcontractor') return true;
      if (u.role === 'general_manager' && current.role !== 'general_manager') return true;

      const matched =
        (cleanAuthId && u.id === cleanAuthId) ||
        (cleanEmployeeId && u.employeeId === cleanEmployeeId) ||
        (cleanUsername && u.username === cleanUsername) ||
        (!cleanAuthId && !cleanEmployeeId && !cleanUsername && cleanName && u.name.trim() === cleanName);

      if (matched) {
        removedIds.push(u.id);
        return false;
      }
      return true;
    });

    if (removedIds.length > 0) {
      writeAuthStore(remaining);
      const portal = readPortalStore();
      let changed = false;
      portal.approvals = portal.approvals.map((a) => {
        if (a.kind === 'employee_access' && removedIds.includes(a.targetId) && a.status === 'pending') {
          changed = true;
          return {
            ...a,
            status: 'rejected',
            decisionNote: 'أُلغي الطلب تلقائياً بعد حذف الموظف من قائمة الكوادر.',
            decidedAt: new Date().toISOString(),
          };
        }
        return a;
      });
      if (changed) writePortalStore(portal);
    }

    if (removedIds.length > 0) {
      recordAuditEvent({
        category: 'hr_access',
        severity: 'warning',
        actorName: current.name,
        actorUsername: current.username,
        actorRole: current.role,
        action: 'إلغاء تصريح دخول موظف تلقائياً بعد الحذف من الكوادر',
        details: `تم حذف ${cleanName ?? cleanUsername ?? removedIds.join(', ')} وإبطال جلسات دخوله فوراً.`,
        ip: getClientIp(req),
      });
    }

    res.json({ revoked: removedIds.length > 0, revokedIds: removedIds });
  });

  app.post('/api/auth/toggle-employee-access', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'صلاحية إيقاف أو تفعيل حسابات الدخول مقتصرة على المدير العام.' });
      return;
    }

    const { authUserId, active } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(authUserId, 2, 80) || typeof active !== 'boolean') {
      res.status(400).json({ error: 'بيانات تحديث حالة الدخول غير صالحة.' });
      return;
    }

    const targetId = authUserId.trim();
    if (targetId === current.id && !active) {
      res.status(400).json({ error: 'لا يمكن إيقاف الحساب النشط حالياً.' });
      return;
    }

    const users = readAuthStore();
    const idx = users.findIndex((u) => u.id === targetId);
    if (idx < 0) {
      res.status(404).json({ error: 'حساب الدخول غير موجود.' });
      return;
    }

    users[idx] = {
      ...users[idx],
      active,
      updatedAt: new Date().toISOString(),
    };
    writeAuthStore(users);
    recordAuditEvent({
      category: 'hr_access',
      severity: active ? 'info' : 'warning',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: active ? 'إعادة تفعيل تصريح دخول حساب' : 'إيقاف فوري لحساب دخول من لوحة القيادة',
      details: `${users[idx].name} (@${users[idx].username})`,
      ip: getClientIp(req),
    });
    res.json({ user: toPublicUser(users[idx]) });
  });

  app.post('/api/auth/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'صلاحية إدارة حسابات الدخول مقتصرة على المدير العام.' });
      return;
    }

    const {
      id,
      username,
      passcode,
      name,
      jobTitle,
      role,
      approvalLimit,
      canStampOfficial,
      active,
      customAllowedPillars,
      customAllowedCompanyTabs,
      customAllowedProjectTabs,
      expiresAt,
      assignedProjectIds,
      assignedProjectNames,
    } = req.body as Record<string, unknown>;

    if (
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(name, 2, 120) ||
      !isNonEmptyStr(jobTitle, 2, 100) ||
      typeof role !== 'string' ||
      !VALID_ROLES.includes(role as AuthRole)
    ) {
      res.status(400).json({ error: 'بيانات المستخدم أو اسم المستخدم غير صالحة.' });
      return;
    }

    const cleanExpiresAt = isNonEmptyStr(expiresAt, 8, 32) ? expiresAt.trim() : undefined;
    if (role === 'temp_specialist' && !cleanExpiresAt) {
      res.status(400).json({ error: 'الحساب المؤقت يتطلب تحديد تاريخ انتهاء صلاحية (YYYY-MM-DD).' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const users = readAuthStore();
    const existingIdx =
      typeof id === 'string' && id.trim().length > 0
        ? users.findIndex((u) => u.id === id.trim())
        : users.findIndex((u) => u.username === cleanUsername);

    const conflict = users.find((u, idx) => u.username === cleanUsername && idx !== existingIdx);
    if (conflict) {
      res.status(409).json({ error: 'اسم المستخدم محجوز لمستخدم آخر.' });
      return;
    }

    const now = new Date().toISOString();
    const cleanLimit = Math.max(0, Number(approvalLimit) || 0);
    const cleanStamp = Boolean(canStampOfficial);
    const cleanActive = active === undefined ? true : Boolean(active);
    const cleanPillars = sanitizeAccessArray(customAllowedPillars, VALID_PILLARS);
    const cleanCompanyTabs = sanitizeAccessArray(customAllowedCompanyTabs, VALID_COMPANY_TABS);
    const cleanProjectTabs = sanitizeAccessArray(customAllowedProjectTabs, VALID_PROJECT_TABS);
    const cleanProjectIds = Array.isArray(assignedProjectIds)
      ? assignedProjectIds.filter((v): v is string => typeof v === 'string')
      : undefined;
    const cleanProjectNames = Array.isArray(assignedProjectNames)
      ? assignedProjectNames.filter((v): v is string => typeof v === 'string')
      : undefined;

    if (existingIdx >= 0) {
      const prev = users[existingIdx];
      let nextHash = prev.passcodeHash;
      if (typeof passcode === 'string' && passcode.trim().length > 0) {
        if (!isNonEmptyStr(passcode, 6, 64)) {
          res.status(400).json({ error: 'يجب أن يكون رمز المرور الجديد 6 خانات على الأقل.' });
          return;
        }
        nextHash = hashPasscode(passcode);
      }
      const updated: StoredAuthRecord = {
        ...prev,
        username: cleanUsername,
        passcodeHash: nextHash,
        name: name.trim(),
        jobTitle: jobTitle.trim(),
        role: role as AuthRole,
        approvalLimit: cleanLimit,
        canStampOfficial: cleanStamp,
        active: cleanActive,
        customAllowedPillars: cleanPillars ?? prev.customAllowedPillars,
        customAllowedCompanyTabs: cleanCompanyTabs ?? prev.customAllowedCompanyTabs,
        customAllowedProjectTabs: cleanProjectTabs ?? prev.customAllowedProjectTabs,
        expiresAt: expiresAt === '' ? undefined : (cleanExpiresAt ?? prev.expiresAt),
        assignedProjectIds: cleanProjectIds ?? prev.assignedProjectIds,
        assignedProjectNames: cleanProjectNames ?? prev.assignedProjectNames,
        updatedAt: now,
      };
      users[existingIdx] = updated;
      writeAuthStore(users);
      recordAuditEvent({
        category: 'hr_access',
        severity: 'info',
        actorName: current.name,
        actorUsername: current.username,
        actorRole: current.role,
        action: 'تحديث صلاحيات وبيانات دخول مستخدم',
        details: `${updated.name} (@${updated.username}) · ${updated.jobTitle} · ${updated.active ? 'مفعل' : 'موقوف'}`,
        ip: getClientIp(req),
      });
      res.json({ user: toPublicUser(updated) });
      return;
    }

    if (!isNonEmptyStr(passcode, 6, 64)) {
      res.status(400).json({ error: 'يجب تعيين رمز مرور لا يقل عن 6 خانات عند إنشاء حساب دخول جديد.' });
      return;
    }

    const newId =
      typeof id === 'string' && /^[a-zA-Z0-9_\-]{3,64}$/.test(id.trim())
        ? id.trim()
        : makeServerId('usr');

    const created: StoredAuthRecord = {
      id: newId,
      username: cleanUsername,
      passcodeHash: hashPasscode(passcode),
      name: name.trim(),
      jobTitle: jobTitle.trim(),
      role: role as AuthRole,
      approvalLimit: cleanLimit,
      canStampOfficial: cleanStamp,
      active: cleanActive,
      customAllowedPillars: cleanPillars,
      customAllowedCompanyTabs: cleanCompanyTabs,
      customAllowedProjectTabs: cleanProjectTabs,
      expiresAt: cleanExpiresAt,
      assignedProjectIds: cleanProjectIds,
      assignedProjectNames: cleanProjectNames,
      createdAt: now,
      updatedAt: now,
    };

    writeAuthStore([created, ...users]);
    recordAuditEvent({
      category: 'hr_access',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'إنشاء حساب دخول جديد من الصلاحيات',
      details: `${created.name} (@${created.username}) · ${created.jobTitle}`,
      ip: getClientIp(req),
    });
    res.status(201).json({ user: toPublicUser(created) });
  });

  app.delete('/api/auth/users/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'صلاحية حذف الحسابات مقتصرة على المدير العام.' });
      return;
    }
    const targetId = String(req.params.id || '').trim();
    if (targetId === current.id) {
      res.status(400).json({ error: 'لا يمكن حذف الحساب النشط حالياً.' });
      return;
    }
    const users = readAuthStore();
    const removed = users.find((u) => u.id === targetId);
    const filtered = users.filter((u) => u.id !== targetId);
    writeAuthStore(filtered);
    if (removed) {
      recordAuditEvent({
        category: 'hr_access',
        severity: 'warning',
        actorName: current.name,
        actorUsername: current.username,
        actorRole: current.role,
        action: 'حذف حساب دخول من الصلاحيات',
        details: `${removed.name} (@${removed.username})`,
        ip: getClientIp(req),
      });
    }
    res.json({ deleted: true });
  });

  app.post('/api/auth/change-passcode', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    const { currentPasscode, newPasscode } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(currentPasscode, 4, 64) || !isNonEmptyStr(newPasscode, 6, 64)) {
      res.status(400).json({ error: 'يرجى إدخال الرمز الحالي والرمز الجديد (6 خانات فأكثر).' });
      return;
    }
    const users = readAuthStore();
    const idx = users.findIndex((u) => u.id === current.id);
    if (idx < 0 || !verifyPasscode(currentPasscode, users[idx].passcodeHash)) {
      res.status(401).json({ error: 'رمز المرور الحالي غير صحيح.' });
      return;
    }
    users[idx] = {
      ...users[idx],
      passcodeHash: hashPasscode(newPasscode),
      updatedAt: new Date().toISOString(),
    };
    writeAuthStore(users);
    recordAuditEvent({
      category: 'auth',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'تحديث رمز المرور الشخصي',
      details: `قام (@${current.username}) بتغيير رمز المرور الخاص به.`,
      ip: getClientIp(req),
    });
    res.json({ updated: true });
  });

  // -------------------------------------------------------------------------
  // Subcontractors Portal, Audit Feed & Owner/GM Approval Queue (/api/portal/*)
  // -------------------------------------------------------------------------
  app.get('/api/portal/summary', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    const portal = readPortalStore();

    if (current.role === 'subcontractor') {
      const subId = current.subcontractorId || '';
      const myProfile =
        portal.subcontractors.find((s) => s.id === subId || s.username === current.username) ?? null;
      const effectiveSubId = myProfile?.id ?? subId;
      const visibleTenders = portal.openTenders.filter((t) => {
        if (t.status !== 'open') return false;
        if (!t.visibility || t.visibility === 'public') return true;
        return Array.isArray(t.invitedSubcontractorIds) && t.invitedSubcontractorIds.includes(effectiveSubId);
      });
      const visibleIds = new Set(visibleTenders.map((t) => t.id));
      res.json({
        role: 'subcontractor',
        myProfile,
        openTenders: visibleTenders,
        myBids: portal.bids.filter((b) => b.subcontractorId === effectiveSubId),
        myClaims: portal.claims.filter((c) => c.subcontractorId === effectiveSubId),
        myNotices: portal.notices.filter((n) => n.subcontractorId === effectiveSubId),
        inquiries: portal.inquiries.filter((q) => visibleIds.has(q.tenderId)),
        evaluations: portal.evaluations.filter((e) => e.subcontractorId === effectiveSubId),
      });
      return;
    }

    if (current.role === 'client' || current.role === 'consultant' || current.role === 'supplier') {
      res.json({
        role: current.role,
        assignedProjectIds: current.assignedProjectIds ?? [],
        assignedProjectNames: current.assignedProjectNames ?? [],
        partyId: current.partyId,
      });
      return;
    }

    let auditEvents: AuditEventRecord[] | undefined;
    let staffAccounts: StaffMonitorEntry[] | undefined;
    if (current.role === 'general_manager') {
      auditEvents = readAuditStore();
      const storedStaff = readAuthStore().map(toStaffMonitorEntry);
      const envAdmin = getEnvAdminUser();
      if (envAdmin && !storedStaff.some((s) => s.id === envAdmin.id)) {
        staffAccounts = [
          {
            id: envAdmin.id,
            username: envAdmin.username,
            name: envAdmin.name,
            jobTitle: envAdmin.jobTitle,
            role: envAdmin.role,
            active: envAdmin.active,
          },
          ...storedStaff,
        ];
      } else {
        staffAccounts = storedStaff;
      }
    }

    res.json({
      role: current.role,
      subcontractors: portal.subcontractors,
      openTenders: portal.openTenders,
      bids: portal.bids,
      claims: portal.claims,
      notices: portal.notices,
      approvals: portal.approvals,
      inquiries: portal.inquiries,
      evaluations: portal.evaluations,
      auditEvents,
      staffAccounts,
    });
  });

  app.post('/api/portal/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (
      current.role === 'subcontractor' ||
      current.role === 'client' ||
      current.role === 'consultant' ||
      current.role === 'supplier'
    ) {
      res.status(403).json({ error: 'غير مصرح.' });
      return;
    }

    const { category, severity, action, details } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(action, 2, 160) || !isNonEmptyStr(details, 1, 400)) {
      res.status(400).json({ error: 'بيانات حركة التدقيق غير مكتملة.' });
      return;
    }

    const cleanCategory: AuditCategory =
      typeof category === 'string' && VALID_AUDIT_CATEGORIES.includes(category as AuditCategory)
        ? (category as AuditCategory)
        : 'operations';
    const cleanSeverity: AuditSeverity =
      typeof severity === 'string' && VALID_AUDIT_SEVERITIES.includes(severity as AuditSeverity)
        ? (severity as AuditSeverity)
        : 'info';

    recordAuditEvent({
      category: cleanCategory,
      severity: cleanSeverity,
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: action.trim(),
      details: details.trim(),
      ip: getClientIp(req),
    });

    res.status(201).json({ recorded: true });
  });

  app.post('/api/portal/subcontractors', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role === 'subcontractor') {
      res.status(403).json({ error: 'غير مصرح لمقاول الباطن بهذه العملية.' });
      return;
    }

    const {
      companyName,
      contactName,
      commercialReg,
      specialty,
      phone,
      email,
      username,
      passcode,
    } = req.body as Record<string, unknown>;

    if (
      !isNonEmptyStr(companyName, 2, 140) ||
      !isNonEmptyStr(contactName, 2, 120) ||
      !isNonEmptyStr(commercialReg, 2, 64) ||
      !isNonEmptyStr(specialty, 2, 120) ||
      !isNonEmptyStr(phone, 5, 40) ||
      !isNonEmptyStr(email, 4, 120) ||
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(passcode, 6, 64)
    ) {
      res.status(400).json({ error: 'يرجى استكمال كافة بيانات مقاول الباطن واسم المستخدم ورمز المرور.' });
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    const envAdmin = getEnvAdminUser();
    const users = readAuthStore();
    if ((envAdmin && cleanUsername === envAdmin.username) || users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً.' });
      return;
    }

    const portal = readPortalStore();
    if (portal.subcontractors.some((s) => s.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً في سجل مقاولي الباطن.' });
      return;
    }

    const isGm = current.role === 'general_manager';
    const now = new Date().toISOString();
    const subId = makeServerId('sub');
    const authId = makeServerId('usr_sub');

    const createdSub: SubcontractorRecord = {
      id: subId,
      companyName: companyName.trim(),
      contactName: contactName.trim(),
      commercialReg: commercialReg.trim(),
      specialty: specialty.trim(),
      phone: phone.trim(),
      email: email.trim(),
      username: cleanUsername,
      status: isGm ? 'approved' : 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const createdAuth: StoredAuthRecord = {
      id: authId,
      username: cleanUsername,
      passcodeHash: hashPasscode(passcode),
      name: companyName.trim(),
      jobTitle: `مقاول باطن · ${specialty.trim()}`,
      role: 'subcontractor',
      approvalLimit: 0,
      canStampOfficial: false,
      active: isGm,
      subcontractorId: subId,
      createdAt: now,
      updatedAt: now,
    };

    portal.subcontractors.unshift(createdSub);
    if (!isGm) {
      portal.approvals.unshift({
        id: makeServerId('apr'),
        kind: 'subcontractor_qualification',
        targetId: subId,
        title: `طلب اعتماد مقاول باطن: ${createdSub.companyName}`,
        summary: `التخصص: ${createdSub.specialty} · أضافه: ${current.name} (@${cleanUsername})`,
        requestedBy: current.name,
        status: 'pending',
        createdAt: now,
      });
    }

    writePortalStore(portal);
    writeAuthStore([createdAuth, ...users]);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: isGm ? 'تسجيل واعتماد مقاول باطن مباشر' : 'رفع ملف مقاول باطن للاعتماد',
      details: `${createdSub.companyName} (@${cleanUsername}) · ${createdSub.specialty}`,
      ip: getClientIp(req),
    });

    res.status(201).json({
      subcontractor: createdSub,
      pendingApproval: !isGm,
    });
  });

  app.post('/api/portal/subcontractors/:id/status', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'اعتماد أو إيقاف مقاولي الباطن مقتصر على صاحب العمل / المدير العام.' });
      return;
    }

    const subId = String(req.params.id || '').trim();
    const { status } = req.body as Record<string, unknown>;
    if (status !== 'approved' && status !== 'suspended') {
      res.status(400).json({ error: 'الحالة المطلوبة غير صالحة.' });
      return;
    }

    const portal = readPortalStore();
    const idx = portal.subcontractors.findIndex((s) => s.id === subId);
    if (idx < 0) {
      res.status(404).json({ error: 'مقاول الباطن غير موجود.' });
      return;
    }

    const now = new Date().toISOString();
    portal.subcontractors[idx] = {
      ...portal.subcontractors[idx],
      status,
      updatedAt: now,
    };

    portal.approvals = portal.approvals.map((a) =>
      a.kind === 'subcontractor_qualification' && a.targetId === subId && a.status === 'pending'
        ? {
            ...a,
            status: status === 'approved' ? 'approved' : 'rejected',
            decisionNote: status === 'approved' ? 'اعتماد مباشر من الإدارة.' : 'إيقاف الحساب.',
            decidedAt: now,
          }
        : a
    );
    writePortalStore(portal);

    const users = readAuthStore();
    const updatedUsers = users.map((u) =>
      u.role === 'subcontractor' && (u.subcontractorId === subId || u.username === portal.subcontractors[idx].username)
        ? { ...u, active: status === 'approved', updatedAt: now }
        : u
    );
    writeAuthStore(updatedUsers);
    recordAuditEvent({
      category: 'subcontractors',
      severity: status === 'approved' ? 'info' : 'warning',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: status === 'approved' ? 'اعتماد مقاول باطن وتفعيل بوابته' : 'إيقاف حساب مقاول باطن',
      details: `${portal.subcontractors[idx].companyName} (@${portal.subcontractors[idx].username})`,
      ip: getClientIp(req),
    });

    res.json({ subcontractor: portal.subcontractors[idx] });
  });

  app.delete('/api/portal/subcontractors/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'حذف مقاول الباطن وإلغاء حسابه مقتصر على صاحب العمل / المدير العام.' });
      return;
    }

    const subId = String(req.params.id || '').trim();
    const portal = readPortalStore();
    const target = portal.subcontractors.find((s) => s.id === subId);
    if (!target) {
      res.status(404).json({ error: 'سجل مقاول الباطن غير موجود.' });
      return;
    }

    portal.subcontractors = portal.subcontractors.filter((s) => s.id !== subId);
    portal.approvals = portal.approvals.map((a) =>
      a.kind === 'subcontractor_qualification' && a.targetId === subId && a.status === 'pending'
        ? {
            ...a,
            status: 'rejected',
            decisionNote: 'حُذف السجل من قائمة مقاولي الباطن.',
            decidedAt: new Date().toISOString(),
          }
        : a
    );
    writePortalStore(portal);

    const users = readAuthStore();
    writeAuthStore(
      users.filter(
        (u) => !(u.role === 'subcontractor' && (u.subcontractorId === subId || u.username === target.username))
      )
    );
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'warning',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'حذف مقاول باطن وإلغاء دخوله',
      details: `${target.companyName} (@${target.username})`,
      ip: getClientIp(req),
    });

    res.json({ deleted: true });
  });

  app.post('/api/portal/tenders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (
      current.role !== 'general_manager' &&
      current.role !== 'tenders_director' &&
      current.role !== 'project_manager'
    ) {
      res.status(403).json({ error: 'طرح مناقصات مقاولي الباطن مقتصر على الإدارة والمناقصات والمشاريع.' });
      return;
    }

    const {
      code,
      title,
      specialty,
      projectName,
      deadline,
      scopeSummary,
      estimatedBudget,
      visibility,
      invitedSubcontractorIds,
    } = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(title, 2, 160) ||
      !isNonEmptyStr(specialty, 2, 120) ||
      !isNonEmptyStr(projectName, 2, 160) ||
      !isNonEmptyStr(deadline, 4, 32)
    ) {
      res.status(400).json({ error: 'يرجى استكمال عنوان المناقصة والتخصص والمشروع وموعد الإغلاق.' });
      return;
    }

    const cleanVisibility: 'public' | 'limited' | 'direct' =
      visibility === 'limited' || visibility === 'direct' ? visibility : 'public';
    const cleanInvited = Array.isArray(invitedSubcontractorIds)
      ? invitedSubcontractorIds.filter((v): v is string => typeof v === 'string')
      : undefined;

    const portal = readPortalStore();
    const now = new Date().toISOString();
    const created: SubcontractorTenderRecord = {
      id: makeServerId('stnd'),
      code: isNonEmptyStr(code, 2, 32) ? code.trim() : `SUB-TND-${portal.openTenders.length + 1}`,
      title: title.trim(),
      specialty: specialty.trim(),
      projectName: projectName.trim(),
      deadline: deadline.trim(),
      scopeSummary: isNonEmptyStr(scopeSummary, 2, 500) ? scopeSummary.trim() : 'وفق المخططات والمواصفات الفنية المعتمدة.',
      estimatedBudget: estimatedBudget ? Math.max(0, Number(estimatedBudget) || 0) : undefined,
      visibility: cleanVisibility,
      invitedSubcontractorIds: cleanInvited,
      status: 'open',
      createdAt: now,
    };

    portal.openTenders.unshift(created);
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'طرح كراسة مناقصة لمقاولي الباطن',
      details: `${created.code} · ${created.title} (${created.projectName}) · نطاق: ${cleanVisibility}`,
      ip: getClientIp(req),
    });
    res.status(201).json({ tender: created });
  });

  app.post('/api/portal/inquiries', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    const { tenderId, question, inquiryId, answer } = req.body as Record<string, unknown>;
    const portal = readPortalStore();
    const now = new Date().toISOString();

    if (isNonEmptyStr(inquiryId, 2, 80) && isNonEmptyStr(answer, 2, 500)) {
      if (current.role === 'subcontractor') {
        res.status(403).json({ error: 'الرد الرسمي على الاستفسارات مقتصر على كوادر الشركة.' });
        return;
      }
      const idx = portal.inquiries.findIndex((i) => i.id === inquiryId.trim());
      if (idx < 0) {
        res.status(404).json({ error: 'الاستفسار غير موجود.' });
        return;
      }
      portal.inquiries[idx] = {
        ...portal.inquiries[idx],
        answer: answer.trim(),
        answeredBy: current.name,
        answeredAt: now,
      };
      writePortalStore(portal);
      res.json({ inquiry: portal.inquiries[idx] });
      return;
    }

    if (!isNonEmptyStr(tenderId, 2, 80) || !isNonEmptyStr(question, 3, 500)) {
      res.status(400).json({ error: 'يرجى تحديد المناقصة وكتابة الاستفسار.' });
      return;
    }
    const tender = portal.openTenders.find((t) => t.id === tenderId.trim());
    if (!tender) {
      res.status(404).json({ error: 'المناقصة غير موجودة.' });
      return;
    }
    const inquiry: TenderInquiryRecord = {
      id: makeServerId('inq'),
      tenderId: tender.id,
      tenderTitle: tender.title,
      authorName: current.name,
      authorRole: current.role,
      question: question.trim(),
      createdAt: now,
    };
    portal.inquiries.unshift(inquiry);
    writePortalStore(portal);
    res.status(201).json({ inquiry });
  });

  app.post('/api/portal/evaluations', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (
      current.role !== 'general_manager' &&
      current.role !== 'project_manager' &&
      current.role !== 'hse_officer' &&
      current.role !== 'tenders_director'
    ) {
      res.status(403).json({ error: 'تقييم أداء مقاولي الباطن مقتصر على الإدارة والمشاريع والسلامة.' });
      return;
    }
    const { subcontractorId, projectName, qualityScore, scheduleScore, safetyScore, notes } =
      req.body as Record<string, unknown>;
    if (!isNonEmptyStr(subcontractorId, 2, 80) || !isNonEmptyStr(projectName, 2, 160)) {
      res.status(400).json({ error: 'يرجى تحديد مقاول الباطن والمشروع.' });
      return;
    }
    const portal = readPortalStore();
    const subIdx = portal.subcontractors.findIndex((s) => s.id === subcontractorId.trim());
    if (subIdx < 0) {
      res.status(404).json({ error: 'مقاول الباطن غير موجود.' });
      return;
    }
    const q = Math.min(5, Math.max(1, Number(qualityScore) || 4));
    const s = Math.min(5, Math.max(1, Number(scheduleScore) || 4));
    const h = Math.min(5, Math.max(1, Number(safetyScore) || 4));
    const overall = Number(((q + s + h) / 3).toFixed(2));
    const evalRec: SubcontractorEvaluationRecord = {
      id: makeServerId('sev'),
      subcontractorId: portal.subcontractors[subIdx].id,
      subcontractorName: portal.subcontractors[subIdx].companyName,
      projectName: projectName.trim(),
      qualityScore: q,
      scheduleScore: s,
      safetyScore: h,
      overallScore: overall,
      notes: isNonEmptyStr(notes, 1, 400) ? notes.trim() : 'تقييم أداء دوري بعد التنفيذ.',
      evaluatedBy: current.name,
      createdAt: new Date().toISOString(),
    };
    portal.evaluations.unshift(evalRec);
    const subEvals = portal.evaluations.filter((e) => e.subcontractorId === evalRec.subcontractorId);
    const avg =
      subEvals.reduce((sum, e) => sum + e.overallScore, 0) / Math.max(1, subEvals.length);
    portal.subcontractors[subIdx] = {
      ...portal.subcontractors[subIdx],
      avgRating: Number(avg.toFixed(2)),
      evaluationsCount: subEvals.length,
      updatedAt: new Date().toISOString(),
    };
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'تقييم أداء مقاول باطن بعد التنفيذ',
      details: `${evalRec.subcontractorName} · التقييم ${overall}/5 (${evalRec.projectName})`,
      ip: getClientIp(req),
    });
    res.status(201).json({ evaluation: evalRec, subcontractor: portal.subcontractors[subIdx] });
  });

  app.post('/api/portal/external-account', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({ error: 'إنشاء حسابات بوابة العملاء والاستشاريين والموردين مقتصر على المالك.' });
      return;
    }
    const { partyId, role, username, passcode, name, organization, assignedProjectIds, assignedProjectNames } =
      req.body as Record<string, unknown>;
    if (
      (role !== 'client' && role !== 'consultant' && role !== 'supplier') ||
      !isNonEmptyStr(username, 3, 40) ||
      !USERNAME_RE.test(username.trim()) ||
      !isNonEmptyStr(passcode, 6, 64) ||
      !isNonEmptyStr(name, 2, 120)
    ) {
      res.status(400).json({ error: 'بيانات حساب البوابة الخارجية غير مكتملة.' });
      return;
    }
    const cleanUsername = username.trim().toLowerCase();
    const users = readAuthStore();
    if (users.some((u) => u.username === cleanUsername)) {
      res.status(409).json({ error: 'اسم المستخدم مسجل مسبقاً.' });
      return;
    }
    const now = new Date().toISOString();
    const ops = readOpsStore();
    const cleanPartyId = isNonEmptyStr(partyId, 2, 80) ? partyId.trim() : makeServerId('pty');
    const cleanProjIds = Array.isArray(assignedProjectIds)
      ? assignedProjectIds.filter((v): v is string => typeof v === 'string')
      : [];
    const cleanProjNames = Array.isArray(assignedProjectNames)
      ? assignedProjectNames.filter((v): v is string => typeof v === 'string')
      : [];

    const pIdx = ops.parties.findIndex((p) => p.id === cleanPartyId);
    if (pIdx >= 0) {
      ops.parties[pIdx] = {
        ...ops.parties[pIdx],
        portalUsername: cleanUsername,
        assignedProjectIds: cleanProjIds.length > 0 ? cleanProjIds : ops.parties[pIdx].assignedProjectIds,
        assignedProjectNames: cleanProjNames.length > 0 ? cleanProjNames : ops.parties[pIdx].assignedProjectNames,
      };
    } else {
      ops.parties.unshift({
        id: cleanPartyId,
        kind: role,
        name: name.trim(),
        organization: isNonEmptyStr(organization, 2, 160) ? organization.trim() : name.trim(),
        phone: '-',
        email: '-',
        assignedProjectIds: cleanProjIds,
        assignedProjectNames: cleanProjNames,
        portalUsername: cleanUsername,
        active: true,
        createdAt: now,
      });
    }
    writeOpsStore(ops);

    const defaults = ROLE_DEFAULTS[role];
    const authRec: StoredAuthRecord = {
      id: makeServerId(`usr_${role}`),
      username: cleanUsername,
      passcodeHash: hashPasscode(passcode),
      name: name.trim(),
      jobTitle: isNonEmptyStr(organization, 2, 100) ? `${defaults.jobTitle} · ${organization.trim()}` : defaults.jobTitle,
      role,
      approvalLimit: 0,
      canStampOfficial: false,
      active: true,
      partyId: cleanPartyId,
      assignedProjectIds: cleanProjIds,
      assignedProjectNames: cleanProjNames,
      createdAt: now,
      updatedAt: now,
    };
    writeAuthStore([authRec, ...users]);
    recordAuditEvent({
      category: 'external_portal',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: `تفعيل حساب بوابة خارجية (${role})`,
      details: `${authRec.name} (@${authRec.username}) · مشاريع: ${cleanProjNames.join(', ') || 'حسب التكليف'}`,
      ip: getClientIp(req),
    });
    res.status(201).json({ user: toPublicUser(authRec), parties: ops.parties });
  });

  app.post('/api/portal/bids', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'subcontractor' || !current.subcontractorId) {
      res.status(403).json({ error: 'تقديم عروض مقاولي الباطن مقتصر على حساب مقاول الباطن.' });
      return;
    }

    const { tenderId, amount, durationDays, notes } = req.body as Record<string, unknown>;
    const cleanAmount = Number(amount);
    const cleanDuration = Number(durationDays);
    if (
      !isNonEmptyStr(tenderId, 2, 80) ||
      !Number.isFinite(cleanAmount) ||
      cleanAmount <= 0 ||
      !Number.isFinite(cleanDuration) ||
      cleanDuration <= 0
    ) {
      res.status(400).json({ error: 'يرجى اختيار المناقصة وإدخال قيمة عرض ومدة تنفيذ صحيحتين.' });
      return;
    }

    const portal = readPortalStore();
    const tender = portal.openTenders.find((t) => t.id === tenderId.trim() && t.status === 'open');
    if (!tender) {
      res.status(404).json({ error: 'المناقصة غير متاحة أو مغلقة.' });
      return;
    }

    const sub = portal.subcontractors.find((s) => s.id === current.subcontractorId);
    if (!sub || sub.status !== 'approved') {
      res.status(403).json({ error: 'حساب مقاول الباطن غير معتمد لتقديم العروض.' });
      return;
    }

    const now = new Date().toISOString();
    const bid: SubcontractorBidRecord = {
      id: makeServerId('sbid'),
      tenderId: tender.id,
      tenderCode: tender.code,
      tenderTitle: tender.title,
      subcontractorId: sub.id,
      subcontractorName: sub.companyName,
      amount: Math.round(cleanAmount),
      durationDays: Math.round(cleanDuration),
      notes: isNonEmptyStr(notes, 1, 500) ? notes.trim() : 'التزام كامل بالمواصفات والجدول الزمني.',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const approval: ApprovalRequestRecord = {
      id: makeServerId('apr'),
      kind: 'subcontractor_bid',
      targetId: bid.id,
      title: `عرض مقاول باطن على ${tender.code}: ${sub.companyName}`,
      summary: `${tender.title} · المدة: ${bid.durationDays} يوم`,
      requestedBy: sub.companyName,
      amount: bid.amount,
      status: 'pending',
      createdAt: now,
    };

    portal.bids.unshift(bid);
    portal.approvals.unshift(approval);
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: sub.companyName,
      actorUsername: current.username,
      actorRole: 'subcontractor',
      action: 'تقديم عرض فني ومالي على مناقصة باطن',
      details: `${tender.code} · القيمة ${bid.amount} · المدة ${bid.durationDays} يوم`,
      ip: getClientIp(req),
    });
    res.status(201).json({ bid });
  });

  app.post('/api/portal/bids/:id/recommend', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (
      current.role !== 'general_manager' &&
      current.role !== 'tenders_director' &&
      current.role !== 'project_manager'
    ) {
      res.status(403).json({ error: 'رفع توصية الترسية مقتصر على المناقصات والمشاريع والمدير العام.' });
      return;
    }

    const bidId = String(req.params.id || '').trim();
    const portal = readPortalStore();
    const idx = portal.bids.findIndex((b) => b.id === bidId);
    if (idx < 0) {
      res.status(404).json({ error: 'العرض غير موجود.' });
      return;
    }
    if (portal.bids[idx].status === 'awarded' || portal.bids[idx].status === 'rejected') {
      res.status(400).json({ error: 'تم حسم هذا العرض مسبقاً.' });
      return;
    }

    const now = new Date().toISOString();
    portal.bids[idx] = {
      ...portal.bids[idx],
      status: 'recommended',
      updatedAt: now,
    };

    const aprIdx = portal.approvals.findIndex(
      (a) => a.kind === 'subcontractor_bid' && a.targetId === bidId && a.status === 'pending'
    );
    if (aprIdx >= 0) {
      portal.approvals[aprIdx] = {
        ...portal.approvals[aprIdx],
        title: `توصية ترسية ${portal.bids[idx].tenderCode}: ${portal.bids[idx].subcontractorName}`,
        summary: `موصى به من ${current.name} · ${portal.bids[idx].tenderTitle} (${portal.bids[idx].durationDays} يوم)`,
      };
    } else {
      portal.approvals.unshift({
        id: makeServerId('apr'),
        kind: 'subcontractor_bid',
        targetId: bidId,
        title: `توصية ترسية ${portal.bids[idx].tenderCode}: ${portal.bids[idx].subcontractorName}`,
        summary: `موصى به من ${current.name} · ${portal.bids[idx].tenderTitle} (${portal.bids[idx].durationDays} يوم)`,
        requestedBy: current.name,
        amount: portal.bids[idx].amount,
        status: 'pending',
        createdAt: now,
      });
    }

    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'رفع توصية ترسية عرض باطن للوحة القيادة',
      details: `${portal.bids[idx].tenderCode} · ${portal.bids[idx].subcontractorName} · ${portal.bids[idx].amount}`,
      ip: getClientIp(req),
    });
    res.json({ bid: portal.bids[idx] });
  });

  app.post('/api/portal/claims', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'subcontractor' || !current.subcontractorId) {
      res.status(403).json({ error: 'رفع مستخلص الباطن من بوابة المقاول مقتصر على مقاول الباطن.' });
      return;
    }

    const { projectName, contractTitle, claimNumber, amount, notes } = req.body as Record<string, unknown>;
    const cleanAmount = Number(amount);
    if (
      !isNonEmptyStr(projectName, 2, 160) ||
      !isNonEmptyStr(claimNumber, 1, 32) ||
      !Number.isFinite(cleanAmount) ||
      cleanAmount <= 0
    ) {
      res.status(400).json({ error: 'يرجى إدخال اسم المشروع ورقم المستخلص والمبلغ الصحيح.' });
      return;
    }

    const portal = readPortalStore();
    const sub = portal.subcontractors.find((s) => s.id === current.subcontractorId);
    if (!sub || sub.status !== 'approved') {
      res.status(403).json({ error: 'حساب مقاول الباطن غير معتمد.' });
      return;
    }

    const now = new Date().toISOString();
    const claim: SubcontractorClaimRecord = {
      id: makeServerId('sclm'),
      subcontractorId: sub.id,
      subcontractorName: sub.companyName,
      projectName: projectName.trim(),
      contractTitle: isNonEmptyStr(contractTitle, 2, 160) ? contractTitle.trim() : 'عقد أعمال باطن',
      claimNumber: claimNumber.trim(),
      amount: Math.round(cleanAmount),
      notes: isNonEmptyStr(notes, 1, 400) ? notes.trim() : 'أعمال منفذة حسب المستخلص المرفق.',
      status: 'submitted',
      createdAt: now,
      updatedAt: now,
    };

    const approval: ApprovalRequestRecord = {
      id: makeServerId('apr'),
      kind: 'subcontractor_claim',
      targetId: claim.id,
      title: `مستخلص مقاول باطن ${claim.claimNumber}: ${sub.companyName}`,
      summary: `المشروع: ${claim.projectName} · العقد: ${claim.contractTitle}`,
      requestedBy: sub.companyName,
      amount: claim.amount,
      status: 'pending',
      createdAt: now,
    };

    portal.claims.unshift(claim);
    portal.approvals.unshift(approval);
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: sub.companyName,
      actorUsername: current.username,
      actorRole: 'subcontractor',
      action: 'رفع مستخلص إلكتروني من مقاول باطن',
      details: `${claim.claimNumber} · ${claim.projectName} · المبلغ ${claim.amount}`,
      ip: getClientIp(req),
    });
    res.status(201).json({ claim });
  });

  app.post('/api/portal/claims/:id/review', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (
      current.role !== 'general_manager' &&
      current.role !== 'finance_manager' &&
      current.role !== 'project_manager'
    ) {
      res.status(403).json({ error: 'مراجعة مستخلصات مقاولي الباطن مقتصرة على المالية والمشاريع والإدارة.' });
      return;
    }

    const claimId = String(req.params.id || '').trim();
    const { action } = req.body as Record<string, unknown>;
    const portal = readPortalStore();
    const idx = portal.claims.findIndex((c) => c.id === claimId);
    if (idx < 0) {
      res.status(404).json({ error: 'المستخلص غير موجود.' });
      return;
    }

    const now = new Date().toISOString();
    const existingClaim = portal.claims[idx];

    if (action === 'paid') {
      if (existingClaim.status !== 'approved') {
        res.status(400).json({ error: 'لا يمكن صرف المستخلص قبل اعتماد صاحب العمل / المدير العام.' });
        return;
      }
      if (current.role !== 'general_manager' && current.role !== 'finance_manager') {
        res.status(403).json({ error: 'تسجيل الصرف المالي مقتصر على المالية أو المدير العام.' });
        return;
      }
      portal.claims[idx] = { ...existingClaim, status: 'paid', updatedAt: now };
      writePortalStore(portal);
      recordAuditEvent({
        category: 'subcontractors',
        severity: 'info',
        actorName: current.name,
        actorUsername: current.username,
        actorRole: current.role,
        action: 'صرف مستخلص مقاول باطن وقيده بالخزينة',
        details: `${existingClaim.claimNumber} · ${existingClaim.subcontractorName} · ${existingClaim.amount}`,
        ip: getClientIp(req),
      });
      res.json({ claim: portal.claims[idx], paidOutflow: true });
      return;
    }

    if (existingClaim.status !== 'submitted') {
      res.status(400).json({ error: 'تمت مراجعة هذا المستخلص مسبقاً.' });
      return;
    }

    portal.claims[idx] = { ...existingClaim, status: 'reviewed', updatedAt: now };
    const aprIdx = portal.approvals.findIndex(
      (a) => a.kind === 'subcontractor_claim' && a.targetId === claimId && a.status === 'pending'
    );
    if (aprIdx >= 0) {
      portal.approvals[aprIdx] = {
        ...portal.approvals[aprIdx],
        summary: `${portal.approvals[aprIdx].summary} · تمت المراجعة الفنية/المالية بواسطة ${current.name}`,
      };
    }
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'مراجعة مستخلص مقاول باطن ورفعه للاعتماد',
      details: `${existingClaim.claimNumber} · ${existingClaim.subcontractorName}`,
      ip: getClientIp(req),
    });
    res.json({ claim: portal.claims[idx], paidOutflow: false });
  });

  app.post('/api/portal/notices', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role === 'subcontractor') {
      res.status(403).json({ error: 'إصدار الإنذارات مقتصر على كوادر الشركة.' });
      return;
    }

    const { subcontractorId, projectName, severity, title, details } = req.body as Record<string, unknown>;
    if (
      !isNonEmptyStr(subcontractorId, 2, 80) ||
      !isNonEmptyStr(projectName, 2, 160) ||
      !isNonEmptyStr(title, 2, 160) ||
      !isNonEmptyStr(details, 2, 500) ||
      (severity !== 'warning' && severity !== 'hse' && severity !== 'delay')
    ) {
      res.status(400).json({ error: 'يرجى تحديد مقاول الباطن ونوع الإنذار وعنوانه وتفاصيله.' });
      return;
    }

    const portal = readPortalStore();
    const sub = portal.subcontractors.find((s) => s.id === subcontractorId.trim());
    if (!sub) {
      res.status(404).json({ error: 'مقاول الباطن غير موجود.' });
      return;
    }

    const notice: SubcontractorNoticeRecord = {
      id: makeServerId('sntc'),
      subcontractorId: sub.id,
      subcontractorName: sub.companyName,
      projectName: projectName.trim(),
      severity,
      title: title.trim(),
      details: details.trim(),
      issuedBy: current.name,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    portal.notices.unshift(notice);
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: severity === 'hse' ? 'critical' : 'warning',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'إصدار إنذار رسمي لمقاول باطن',
      details: `${sub.companyName} · ${notice.title} (${notice.projectName})`,
      ip: getClientIp(req),
    });
    res.status(201).json({ notice });
  });

  app.post('/api/portal/notices/:id/respond', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'subcontractor' || !current.subcontractorId) {
      res.status(403).json({ error: 'الرد على الإنذار مقتصر على حساب مقاول الباطن.' });
      return;
    }

    const noticeId = String(req.params.id || '').trim();
    const { responseNote } = req.body as Record<string, unknown>;
    if (!isNonEmptyStr(responseNote, 2, 500)) {
      res.status(400).json({ error: 'يرجى كتابة رد واضح ومفصل على الإنذار.' });
      return;
    }

    const portal = readPortalStore();
    const idx = portal.notices.findIndex(
      (n) => n.id === noticeId && n.subcontractorId === current.subcontractorId
    );
    if (idx < 0) {
      res.status(404).json({ error: 'الإنذار غير موجود أو غير موجه لمنشأتكم.' });
      return;
    }

    portal.notices[idx] = {
      ...portal.notices[idx],
      status: 'responded',
      responseNote: responseNote.trim(),
      respondedAt: new Date().toISOString(),
    };
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: portal.notices[idx].subcontractorName,
      actorUsername: current.username,
      actorRole: 'subcontractor',
      action: 'رد مقاول باطن على إنذار رسمي',
      details: `${portal.notices[idx].title} · ${portal.notices[idx].responseNote ?? ''}`,
      ip: getClientIp(req),
    });
    res.json({ notice: portal.notices[idx] });
  });

  app.post('/api/portal/notices/:id/resolve', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role === 'subcontractor') {
      res.status(403).json({ error: 'إغلاق الإنذار مقتصر على إدارة الشركة.' });
      return;
    }

    const noticeId = String(req.params.id || '').trim();
    const portal = readPortalStore();
    const idx = portal.notices.findIndex((n) => n.id === noticeId);
    if (idx < 0) {
      res.status(404).json({ error: 'الإنذار غير موجود.' });
      return;
    }

    portal.notices[idx] = {
      ...portal.notices[idx],
      status: 'resolved',
    };
    writePortalStore(portal);
    recordAuditEvent({
      category: 'subcontractors',
      severity: 'info',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: 'إغلاق إنذار مقاول باطن',
      details: `${portal.notices[idx].subcontractorName} · ${portal.notices[idx].title}`,
      ip: getClientIp(req),
    });
    res.json({ notice: portal.notices[idx] });
  });

  // Strictly Owner / GM final approval queue endpoint
  app.post('/api/portal/approvals/:id/decision', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const current = req.authUser!;
    if (current.role !== 'general_manager') {
      res.status(403).json({
        error: 'القرار النهائي والاعتماد في لوحة القيادة مقتصر حصرياً على صاحب العمل / المدير العام.',
      });
      return;
    }

    const approvalId = String(req.params.id || '').trim();
    const { decision, decisionNote } = req.body as Record<string, unknown>;
    if (decision !== 'approved' && decision !== 'rejected') {
      res.status(400).json({ error: 'القرار يجب أن يكون اعتماد (approved) أو رفض (rejected).' });
      return;
    }

    const portal = readPortalStore();
    const aprIdx = portal.approvals.findIndex((a) => a.id === approvalId);
    if (aprIdx < 0) {
      res.status(404).json({ error: 'طلب الموافقة غير موجود.' });
      return;
    }

    const targetApr = portal.approvals[aprIdx];
    if (targetApr.status !== 'pending') {
      res.status(409).json({ error: 'تم البت في هذا الطلب مسبقاً.' });
      return;
    }

    const now = new Date().toISOString();
    const cleanNote = isNonEmptyStr(decisionNote, 1, 240)
      ? decisionNote.trim()
      : decision === 'approved'
        ? `معتمد من ${current.name}`
        : `مرفوض من ${current.name}`;

    portal.approvals[aprIdx] = {
      ...targetApr,
      status: decision,
      decisionNote: cleanNote,
      decidedAt: now,
    };

    const users = readAuthStore();
    let usersChanged = false;
    let activatedEmployeeId: string | undefined;
    let awardedBid: SubcontractorBidRecord | undefined;

    let approvedChangeOrder: ReturnType<typeof readOpsStore>['changeOrders'][number] | undefined;

    if (targetApr.kind === 'subcontractor_qualification') {
      const nextSubStatus: SubcontractorStatus = decision === 'approved' ? 'approved' : 'suspended';
      const subIdx = portal.subcontractors.findIndex((s) => s.id === targetApr.targetId);
      if (subIdx >= 0) {
        const subUsername = portal.subcontractors[subIdx].username;
        portal.subcontractors[subIdx] = {
          ...portal.subcontractors[subIdx],
          status: nextSubStatus,
          updatedAt: now,
        };
        for (let i = 0; i < users.length; i++) {
          if (
            users[i].role === 'subcontractor' &&
            (users[i].subcontractorId === targetApr.targetId || users[i].username === subUsername)
          ) {
            users[i] = { ...users[i], active: decision === 'approved', updatedAt: now };
            usersChanged = true;
          }
        }
      }
    } else if (targetApr.kind === 'subcontractor_bid') {
      const bidIdx = portal.bids.findIndex((b) => b.id === targetApr.targetId);
      if (bidIdx >= 0) {
        const targetBid = portal.bids[bidIdx];
        if (decision === 'approved') {
          portal.bids = portal.bids.map((b) => {
            if (b.id === targetBid.id) {
              return { ...b, status: 'awarded', updatedAt: now };
            }
            if (b.tenderId === targetBid.tenderId && b.status !== 'rejected') {
              return { ...b, status: 'rejected', updatedAt: now };
            }
            return b;
          });
          awardedBid = portal.bids.find((b) => b.id === targetBid.id);
          portal.openTenders = portal.openTenders.map((t) =>
            t.id === targetBid.tenderId ? { ...t, status: 'awarded' } : t
          );
          portal.approvals = portal.approvals.map((a) => {
            if (
              a.id !== targetApr.id &&
              a.kind === 'subcontractor_bid' &&
              a.status === 'pending' &&
              portal.bids.some((b) => b.id === a.targetId && b.tenderId === targetBid.tenderId)
            ) {
              return {
                ...a,
                status: 'rejected',
                decisionNote: 'أُغلق الطلب تلقائياً بعد ترسية المناقصة على عرض آخر.',
                decidedAt: now,
              };
            }
            return a;
          });
        } else {
          portal.bids[bidIdx] = { ...targetBid, status: 'rejected', updatedAt: now };
        }
      }
    } else if (targetApr.kind === 'subcontractor_claim') {
      const claimIdx = portal.claims.findIndex((c) => c.id === targetApr.targetId);
      if (claimIdx >= 0) {
        portal.claims[claimIdx] = {
          ...portal.claims[claimIdx],
          status: decision === 'approved' ? 'approved' : 'rejected',
          updatedAt: now,
        };
      }
    } else if (targetApr.kind === 'employee_access') {
      for (let i = 0; i < users.length; i++) {
        if (users[i].id === targetApr.targetId) {
          users[i] = { ...users[i], active: decision === 'approved', updatedAt: now };
          activatedEmployeeId = users[i].employeeId;
          usersChanged = true;
          break;
        }
      }
    } else if (targetApr.kind === 'purchase_request') {
      const ops = readOpsStore();
      const prIdx = ops.purchaseRequests.findIndex((p) => p.id === targetApr.targetId);
      if (prIdx >= 0) {
        const nextStatus = decision === 'approved' ? 'ordered' : 'rejected';
        ops.purchaseRequests[prIdx] = {
          ...ops.purchaseRequests[prIdx],
          status: nextStatus,
          decidedAt: now,
        };
        if (decision === 'approved') {
          const supplier = ops.parties.find((p) => p.kind === 'supplier');
          ops.purchaseOrders.unshift({
            id: makeServerId('po'),
            poNumber: `PO-${new Date().getFullYear()}-${String(ops.purchaseOrders.length + 90).padStart(3, '0')}`,
            purchaseRequestId: ops.purchaseRequests[prIdx].id,
            supplierId: supplier?.id,
            supplierName: supplier?.organization || 'مورد معتمد',
            projectName: ops.purchaseRequests[prIdx].projectName,
            itemSummary: ops.purchaseRequests[prIdx].itemName,
            quantity: ops.purchaseRequests[prIdx].quantity,
            unit: ops.purchaseRequests[prIdx].unit,
            quotedAmount: ops.purchaseRequests[prIdx].estimatedCost,
            status: 'approved',
            createdAt: now,
            updatedAt: now,
          });
        }
        writeOpsStore(ops);
      }
    } else if (targetApr.kind === 'change_order') {
      const ops = readOpsStore();
      const coIdx = ops.changeOrders.findIndex((c) => c.id === targetApr.targetId);
      if (coIdx >= 0) {
        ops.changeOrders[coIdx] = {
          ...ops.changeOrders[coIdx],
          status: decision === 'approved' ? 'approved' : 'rejected',
          approvedBy: current.name,
          decidedAt: now,
        };
        if (decision === 'approved') {
          approvedChangeOrder = ops.changeOrders[coIdx];
        }
        writeOpsStore(ops);
      }
    }

    if (usersChanged) {
      writeAuthStore(users);
    }
    writePortalStore(portal);
    recordAuditEvent({
      category: 'approvals',
      severity: decision === 'approved' ? 'info' : 'warning',
      actorName: current.name,
      actorUsername: current.username,
      actorRole: current.role,
      action: decision === 'approved' ? 'اعتماد قرار في لوحة القيادة' : 'رفض طلب في لوحة القيادة',
      details: `${targetApr.title} · ${cleanNote}`,
      ip: getClientIp(req),
    });

    res.json({
      approval: portal.approvals[aprIdx],
      employeeId: activatedEmployeeId,
      awardedBid,
      approvedChangeOrder,
      decision,
    });
  });

  registerOpsRoutes(app, {
    requireAuth,
    recordAuditEvent,
    enqueueApproval: (input) => {
      const portal = readPortalStore();
      portal.approvals.unshift({
        id: makeServerId('apr'),
        kind: input.kind,
        targetId: input.targetId,
        title: input.title,
        summary: input.summary,
        requestedBy: input.requestedBy,
        amount: input.amount,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      writePortalStore(portal);
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Corvex server running on port ${port}`);
  });
}

void startServer();
