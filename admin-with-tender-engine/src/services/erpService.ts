import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { COUNTRY_PROFILES, type CountryCode } from '../data/countries';
import {
  FIELD_LIMITS,
  sanitizeStr,
  type AttendanceStatus,
  type AuthorizedUser,
  type Claim,
  type ClaimStatus,
  type CompanyIdentity,
  type Contract,
  type ContractStatus,
  type Employee,
  type Equipment,
  type EquipmentStatus,
  type HseLog,
  type HseStatus,
  type Project,
  type ProjectStatus,
  type Tender,
  type TenderStage,
  type Transaction,
  type WorkspaceDoc,
} from '../types/erp';

function requireUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('يجب تسجيل الدخول أولاً لإجراء هذه العملية.');
  }
  return uid;
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export async function ensureWorkspaceDoc(
  uid: string,
  defaultCountry: CountryCode = 'SA'
): Promise<WorkspaceDoc> {
  const path = `workspaces/${uid}`;
  try {
    const ref = doc(db, 'workspaces', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<WorkspaceDoc, 'id'>) };
    }
    const payload = {
      ownerId: uid,
      companyName: 'مجموعة كورفيكس للمقاولات',
      countryCode: defaultCountry,
      seeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: uid,
      ownerId: uid,
      companyName: payload.companyName,
      countryCode: defaultCountry,
      seeded: false,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateWorkspaceCountry(uid: string, countryCode: CountryCode): Promise<void> {
  const path = `workspaces/${uid}`;
  try {
    await updateDoc(doc(db, 'workspaces', uid), {
      countryCode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWorkspaceName(uid: string, companyName: string): Promise<void> {
  const path = `workspaces/${uid}`;
  try {
    await updateDoc(doc(db, 'workspaces', uid), {
      companyName: sanitizeStr(companyName, FIELD_LIMITS.NAME_MAX) || 'مجموعة كورفيكس للمقاولات',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeOwnerCollection<T extends { id: string }>(
  collectionName: string,
  uid: string,
  onData: (items: T[]) => void
): Unsubscribe {
  const q = query(
    collection(db, collectionName),
    where('ownerId', '==', uid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<T, 'id'>),
      })) as T[];
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, collectionName);
    }
  );
}

// ---------------------------------------------------------------------------
// Seed Starter Portfolio (Runs at most once, <= 10 docs in one atomic batch)
// ---------------------------------------------------------------------------
export async function seedStarterWorkspace(
  uid: string,
  countryCode: CountryCode = 'SA'
): Promise<void> {
  const wsRef = doc(db, 'workspaces', uid);
  const wsSnap = await getDoc(wsRef);
  if (wsSnap.exists() && wsSnap.data()?.seeded === true) {
    return;
  }

  const c = COUNTRY_PROFILES[countryCode];
  const r = (sar: number) => Math.round(sar * c.rateFromSar);

  const batch = writeBatch(db);
  const proj1Id = makeDocId('prj');
  const proj2Id = makeDocId('prj');

  batch.set(doc(db, 'projects', proj1Id), {
    ownerId: uid,
    code: 'PRJ-01',
    name: c.sampleProjects[2],
    client: c.sampleClients[2],
    managerName: 'م. طارق المنصور',
    location: c.cities[0],
    contractValue: r(96000000),
    spentValue: r(68400000),
    progress: 74,
    scheduleDeltaDays: 0,
    status: 'active',
    hseDays: 142,
    workersCount: 164,
    milestoneNote: `تنفيذ مطابق لمواصفات ${c.buildingCode}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'projects', proj2Id), {
    ownerId: uid,
    code: 'PRJ-02',
    name: c.sampleProjects[1],
    client: c.sampleClients[1],
    managerName: 'م. سلمان الدوسري',
    location: c.cities[1],
    contractValue: r(88500000),
    spentValue: r(49200000),
    progress: 58,
    scheduleDeltaDays: 4,
    status: 'delayed',
    hseDays: 98,
    workersCount: 134,
    milestoneNote: `تأخر توريد الحديد في ${c.sampleProjects[1]} (+4 أيام)`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'tenders', makeDocId('tnd')), {
    ownerId: uid,
    code: 'TND-041',
    title: c.sampleTenders[1],
    client: c.sampleClients[0],
    stage: 'pricing',
    value: r(42500000),
    bidBond: Math.round((r(42500000) * c.defaultBidBondPct) / 100),
    deadline: '2026-12-12',
    urgent: true,
    notes: `تسعير وفق ${c.tenderAuthority} عبر ${c.tenderPlatform}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'tenders', makeDocId('tnd')), {
    ownerId: uid,
    code: 'TND-038',
    title: c.sampleTenders[2],
    client: c.sampleClients[2],
    stage: 'submitted',
    value: r(88000000),
    bidBond: Math.round((r(88000000) * c.defaultBidBondPct) / 100),
    deadline: '2026-12-28',
    urgent: false,
    notes: `تم تسليم العرض عبر ${c.tenderPlatform}`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'claims', makeDocId('clm')), {
    ownerId: uid,
    projectId: proj1Id,
    projectName: c.sampleProjects[2],
    claimNumber: '#14',
    amount: r(3400000),
    status: 'pending',
    dueDate: '2026-12-18',
    notes: `مستخلص #14 بانتظار الاعتماد (ضريبة القيمة المضافة ${c.vatRate}%)`,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'employees', makeDocId('emp')), {
    ownerId: uid,
    code: 'HR-101',
    name: 'م. طارق المنصور',
    role: 'مدير مشروع تنفيذي',
    department: 'engineering',
    projectName: c.sampleProjects[2],
    attendance: 'present',
    salary: r(28500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'equipment', makeDocId('eqp')), {
    ownerId: uid,
    code: 'FLT-01',
    name: 'رافعة برجية ليبهر 45 طن',
    category: 'معدات رفع ثقيلة',
    status: 'operational',
    projectName: c.sampleProjects[2],
    dailyRate: r(4800),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'contracts', makeDocId('cnt')), {
    ownerId: uid,
    code: 'LGL-201',
    title: `عقد تنفيذ ${c.sampleProjects[2]}`,
    party: c.sampleClients[2],
    type: 'client',
    value: r(96000000),
    status: 'active',
    endDate: '2027-09-30',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'transactions', makeDocId('trx')), {
    ownerId: uid,
    title: `تحصيل مستخلص #13 — ${c.sampleProjects[2]}`,
    kind: 'inflow',
    category: 'تحصيل مستخلصات',
    amount: r(14800000),
    date: '2026-12-04',
    projectName: c.sampleProjects[2],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'hseLogs', makeDocId('hse')), {
    ownerId: uid,
    projectId: proj1Id,
    projectName: c.sampleProjects[2],
    inspector: 'م. عبد الله الحربي',
    status: 'pass',
    summary: `مطابقة كاملة لاشتراطات ${c.buildingCode} دون مخالفات سلامة.`,
    date: '2026-12-09',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (wsSnap.exists()) {
    batch.update(wsRef, { seeded: true, countryCode, updatedAt: serverTimestamp() });
  } else {
    batch.set(wsRef, {
      ownerId: uid,
      companyName: 'مجموعة كورفيكس للمقاولات',
      countryCode,
      seeded: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed');
  }
}

// ---------------------------------------------------------------------------
// Tenders CRUD
// ---------------------------------------------------------------------------
export async function createTender(input: Omit<Tender, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('tnd');
  const path = `tenders/${id}`;
  try {
    await setDoc(doc(db, 'tenders', id), {
      ownerId: uid,
      code: sanitizeStr(input.code, FIELD_LIMITS.CODE_MAX),
      title: sanitizeStr(input.title, FIELD_LIMITS.TITLE_MAX),
      client: sanitizeStr(input.client, FIELD_LIMITS.NAME_MAX),
      stage: input.stage,
      value: Math.max(0, Number(input.value) || 0),
      bidBond: Math.max(0, Number(input.bidBond) || 0),
      deadline: sanitizeStr(input.deadline, FIELD_LIMITS.DATE_MAX),
      urgent: Boolean(input.urgent),
      notes: sanitizeStr(input.notes ?? '', FIELD_LIMITS.NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTenderStage(id: string, stage: TenderStage): Promise<void> {
  const path = `tenders/${id}`;
  try {
    await updateDoc(doc(db, 'tenders', id), {
      stage,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTender(
  id: string,
  input: Pick<Tender, 'title' | 'client' | 'stage' | 'value' | 'bidBond' | 'deadline' | 'urgent' | 'notes'>
): Promise<void> {
  const path = `tenders/${id}`;
  try {
    await updateDoc(doc(db, 'tenders', id), {
      title: sanitizeStr(input.title, FIELD_LIMITS.TITLE_MAX),
      client: sanitizeStr(input.client, FIELD_LIMITS.NAME_MAX),
      stage: input.stage,
      value: Math.max(0, Number(input.value) || 0),
      bidBond: Math.max(0, Number(input.bidBond) || 0),
      deadline: sanitizeStr(input.deadline, FIELD_LIMITS.DATE_MAX),
      urgent: Boolean(input.urgent),
      notes: sanitizeStr(input.notes ?? '', FIELD_LIMITS.NOTES_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTender(id: string): Promise<void> {
  const path = `tenders/${id}`;
  try {
    await deleteDoc(doc(db, 'tenders', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Projects CRUD
// ---------------------------------------------------------------------------
export async function createProject(input: Omit<Project, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('prj');
  const path = `projects/${id}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      ownerId: uid,
      code: sanitizeStr(input.code, FIELD_LIMITS.CODE_MAX),
      name: sanitizeStr(input.name, FIELD_LIMITS.TITLE_MAX),
      client: sanitizeStr(input.client, FIELD_LIMITS.NAME_MAX),
      managerName: sanitizeStr(input.managerName, 100),
      location: sanitizeStr(input.location, FIELD_LIMITS.LOCATION_MAX),
      contractValue: Math.max(0, Number(input.contractValue) || 0),
      spentValue: Math.max(0, Number(input.spentValue) || 0),
      progress: Math.min(100, Math.max(0, Number(input.progress) || 0)),
      scheduleDeltaDays: Math.min(3650, Math.max(-365, Number(input.scheduleDeltaDays) || 0)),
      status: input.status,
      hseDays: Math.max(0, Number(input.hseDays) || 0),
      workersCount: Math.max(0, Number(input.workersCount) || 0),
      milestoneNote: sanitizeStr(input.milestoneNote ?? '', FIELD_LIMITS.MILESTONE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProjectProgress(
  id: string,
  patch: { progress: number; status: ProjectStatus; scheduleDeltaDays: number; milestoneNote: string }
): Promise<void> {
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      progress: Math.min(100, Math.max(0, Number(patch.progress) || 0)),
      status: patch.status,
      scheduleDeltaDays: Math.min(3650, Math.max(-365, Number(patch.scheduleDeltaDays) || 0)),
      milestoneNote: sanitizeStr(patch.milestoneNote, FIELD_LIMITS.MILESTONE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateProjectChangeOrderImpact(
  project: Project,
  costDelta: number,
  scheduleDeltaDays: number
): Promise<void> {
  const path = `projects/${project.id}`;
  try {
    await updateDoc(doc(db, 'projects', project.id), {
      name: sanitizeStr(project.name, FIELD_LIMITS.TITLE_MAX),
      client: sanitizeStr(project.client, FIELD_LIMITS.NAME_MAX),
      managerName: sanitizeStr(project.managerName, 100),
      location: sanitizeStr(project.location, FIELD_LIMITS.LOCATION_MAX),
      contractValue: Math.max(0, Number(project.contractValue) + Number(costDelta || 0)),
      spentValue: Math.max(0, Number(project.spentValue) || 0),
      progress: Math.min(100, Math.max(0, Number(project.progress) || 0)),
      scheduleDeltaDays: Math.min(
        3650,
        Math.max(-365, Number(project.scheduleDeltaDays) + Number(scheduleDeltaDays || 0))
      ),
      status: project.status,
      hseDays: Math.max(0, Number(project.hseDays) || 0),
      workersCount: Math.max(0, Number(project.workersCount) || 0),
      milestoneNote: sanitizeStr(project.milestoneNote ?? '', FIELD_LIMITS.MILESTONE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProject(id: string): Promise<void> {
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Claims (Progress Payments) CRUD
// ---------------------------------------------------------------------------
export async function createClaim(input: Omit<Claim, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('clm');
  const path = `claims/${id}`;
  try {
    await setDoc(doc(db, 'claims', id), {
      ownerId: uid,
      projectId: input.projectId,
      projectName: sanitizeStr(input.projectName, FIELD_LIMITS.TITLE_MAX),
      claimNumber: sanitizeStr(input.claimNumber, FIELD_LIMITS.CODE_MAX),
      amount: Math.max(0, Number(input.amount) || 0),
      status: input.status,
      dueDate: sanitizeStr(input.dueDate, FIELD_LIMITS.DATE_MAX),
      notes: sanitizeStr(input.notes ?? '', FIELD_LIMITS.CLAIM_NOTES_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateClaimStatus(id: string, status: ClaimStatus, claimForLedger?: Claim): Promise<void> {
  const path = `claims/${id}`;
  try {
    await updateDoc(doc(db, 'claims', id), {
      status,
      updatedAt: serverTimestamp(),
    });
    if (status === 'collected' && claimForLedger) {
      const uid = requireUid();
      const trxId = makeDocId('trx');
      await setDoc(doc(db, 'transactions', trxId), {
        ownerId: uid,
        title: sanitizeStr(`تحصيل مستخلص ${claimForLedger.claimNumber} — ${claimForLedger.projectName}`, FIELD_LIMITS.TITLE_MAX),
        kind: 'inflow',
        category: 'تحصيل مستخلصات',
        amount: Math.max(0, Number(claimForLedger.amount) || 0),
        date: new Date().toISOString().slice(0, 10),
        projectName: sanitizeStr(claimForLedger.projectName, FIELD_LIMITS.TITLE_MAX),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClaim(id: string): Promise<void> {
  const path = `claims/${id}`;
  try {
    await deleteDoc(doc(db, 'claims', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Employees CRUD
// ---------------------------------------------------------------------------
export async function createEmployee(input: Omit<Employee, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('emp');
  const path = `employees/${id}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      code: sanitizeStr(input.code, FIELD_LIMITS.CODE_MAX),
      name: sanitizeStr(input.name, FIELD_LIMITS.NAME_MAX),
      role: sanitizeStr(input.role, 100),
      department: input.department,
      projectName: sanitizeStr(input.projectName, FIELD_LIMITS.TITLE_MAX),
      attendance: input.attendance,
      salary: Math.max(0, Number(input.salary) || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.authUserId) payload.authUserId = sanitizeStr(input.authUserId, 128);
    if (input.systemUsername) payload.systemUsername = sanitizeStr(input.systemUsername, FIELD_LIMITS.USERNAME_MAX);
    if (input.systemRole) payload.systemRole = input.systemRole;
    if (typeof input.systemAccessActive === 'boolean') payload.systemAccessActive = input.systemAccessActive;

    await setDoc(doc(db, 'employees', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEmployeeSystemAccess(
  id: string,
  patch: {
    authUserId: string;
    systemUsername: string;
    systemRole: Exclude<Employee['systemRole'], undefined>;
    systemAccessActive: boolean;
  }
): Promise<void> {
  const path = `employees/${id}`;
  try {
    await updateDoc(doc(db, 'employees', id), {
      authUserId: sanitizeStr(patch.authUserId, 128),
      systemUsername: sanitizeStr(patch.systemUsername, FIELD_LIMITS.USERNAME_MAX),
      systemRole: patch.systemRole,
      systemAccessActive: Boolean(patch.systemAccessActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateEmployeeAttendance(id: string, attendance: AttendanceStatus): Promise<void> {
  const path = `employees/${id}`;
  try {
    await updateDoc(doc(db, 'employees', id), {
      attendance,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployee(id: string): Promise<void> {
  const path = `employees/${id}`;
  try {
    await deleteDoc(doc(db, 'employees', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Equipment CRUD
// ---------------------------------------------------------------------------
export async function createEquipment(input: Omit<Equipment, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('eqp');
  const path = `equipment/${id}`;
  try {
    await setDoc(doc(db, 'equipment', id), {
      ownerId: uid,
      code: sanitizeStr(input.code, FIELD_LIMITS.CODE_MAX),
      name: sanitizeStr(input.name, 140),
      category: sanitizeStr(input.category, FIELD_LIMITS.CATEGORY_MAX),
      status: input.status,
      projectName: sanitizeStr(input.projectName, FIELD_LIMITS.TITLE_MAX),
      dailyRate: Math.max(0, Number(input.dailyRate) || 0),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateEquipmentStatus(id: string, status: EquipmentStatus, projectName: string): Promise<void> {
  const path = `equipment/${id}`;
  try {
    await updateDoc(doc(db, 'equipment', id), {
      status,
      projectName: sanitizeStr(projectName, FIELD_LIMITS.TITLE_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEquipment(id: string): Promise<void> {
  const path = `equipment/${id}`;
  try {
    await deleteDoc(doc(db, 'equipment', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Contracts CRUD
// ---------------------------------------------------------------------------
export async function createContract(input: Omit<Contract, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('cnt');
  const path = `contracts/${id}`;
  try {
    await setDoc(doc(db, 'contracts', id), {
      ownerId: uid,
      code: sanitizeStr(input.code, FIELD_LIMITS.CODE_MAX),
      title: sanitizeStr(input.title, FIELD_LIMITS.TITLE_MAX),
      party: sanitizeStr(input.party, FIELD_LIMITS.NAME_MAX),
      type: input.type,
      value: Math.max(0, Number(input.value) || 0),
      status: input.status,
      endDate: sanitizeStr(input.endDate, FIELD_LIMITS.DATE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContractStatus(id: string, status: ContractStatus): Promise<void> {
  const path = `contracts/${id}`;
  try {
    await updateDoc(doc(db, 'contracts', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteContract(id: string): Promise<void> {
  const path = `contracts/${id}`;
  try {
    await deleteDoc(doc(db, 'contracts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Financial Transactions CRUD
// ---------------------------------------------------------------------------
export async function createTransaction(input: Omit<Transaction, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('trx');
  const path = `transactions/${id}`;
  try {
    await setDoc(doc(db, 'transactions', id), {
      ownerId: uid,
      title: sanitizeStr(input.title, FIELD_LIMITS.TITLE_MAX),
      kind: input.kind,
      category: sanitizeStr(input.category, FIELD_LIMITS.CATEGORY_MAX),
      amount: Math.max(0, Number(input.amount) || 0),
      date: sanitizeStr(input.date, FIELD_LIMITS.DATE_MAX),
      projectName: sanitizeStr(input.projectName, FIELD_LIMITS.TITLE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTransaction(id: string): Promise<void> {
  const path = `transactions/${id}`;
  try {
    await deleteDoc(doc(db, 'transactions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// HSE Logs CRUD
// ---------------------------------------------------------------------------
export async function createHseLog(input: Omit<HseLog, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const uid = requireUid();
  const id = makeDocId('hse');
  const path = `hseLogs/${id}`;
  try {
    await setDoc(doc(db, 'hseLogs', id), {
      ownerId: uid,
      projectId: input.projectId,
      projectName: sanitizeStr(input.projectName, FIELD_LIMITS.TITLE_MAX),
      inspector: sanitizeStr(input.inspector, 100),
      status: input.status,
      summary: sanitizeStr(input.summary, FIELD_LIMITS.HSE_SUMMARY_MAX),
      date: sanitizeStr(input.date, FIELD_LIMITS.DATE_MAX),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHseLogStatus(id: string, status: HseStatus, summary: string): Promise<void> {
  const path = `hseLogs/${id}`;
  try {
    await updateDoc(doc(db, 'hseLogs', id), {
      status,
      summary: sanitizeStr(summary, FIELD_LIMITS.HSE_SUMMARY_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHseLog(id: string): Promise<void> {
  const path = `hseLogs/${id}`;
  try {
    await deleteDoc(doc(db, 'hseLogs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Company Identity & Letterhead Settings
// ---------------------------------------------------------------------------
export function subscribeCompanyIdentity(
  uid: string,
  onData: (identity: CompanyIdentity | null) => void
): Unsubscribe {
  const ref = doc(db, 'companyIdentity', uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData({ id: snap.id, ...(snap.data() as Omit<CompanyIdentity, 'id'>) });
      } else {
        onData(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `companyIdentity/${uid}`);
    }
  );
}

export async function saveCompanyIdentity(
  uid: string,
  input: Omit<CompanyIdentity, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `companyIdentity/${uid}`;
  try {
    const ref = doc(db, 'companyIdentity', uid);
    const snap = await getDoc(ref);
    const sanitized = {
      companyName: sanitizeStr(input.companyName, FIELD_LIMITS.NAME_MAX) || 'مجموعة كورفيكس للمقاولات',
      companyNameEn: sanitizeStr(input.companyNameEn, FIELD_LIMITS.COMPANY_EN_MAX) || 'CORVEX CONTRACTING GROUP',
      commercialReg: sanitizeStr(input.commercialReg, FIELD_LIMITS.REG_MAX) || '1010482910',
      taxNumber: sanitizeStr(input.taxNumber, FIELD_LIMITS.REG_MAX) || '310482910000003',
      phone: sanitizeStr(input.phone, FIELD_LIMITS.PHONE_MAX) || '+966 11 480 2200',
      email: sanitizeStr(input.email, FIELD_LIMITS.NAME_MAX) || 'official@corvex.example',
      website: sanitizeStr(input.website ?? '', FIELD_LIMITS.NAME_MAX),
      address: sanitizeStr(input.address, FIELD_LIMITS.ADDRESS_MAX) || 'المقر الرئيسي',
      watermarkText: sanitizeStr(input.watermarkText, FIELD_LIMITS.WATERMARK_MAX),
      watermarkEnabled: Boolean(input.watermarkEnabled),
      stampShape: input.stampShape,
      letterheadAccent: input.letterheadAccent,
    };

    if (snap.exists()) {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Authorized Users & RBAC Signatures CRUD
// ---------------------------------------------------------------------------
export async function createAuthorizedUser(
  input: Omit<AuthorizedUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  explicitId?: string
): Promise<string> {
  const uid = requireUid();
  const id = explicitId && /^[a-zA-Z0-9_\-]{3,64}$/.test(explicitId) ? explicitId : makeDocId('usr');
  const path = `authorizedUsers/${id}`;
  const cleanUsername = sanitizeStr(input.username ?? '', FIELD_LIMITS.USERNAME_MAX)
    .toLowerCase()
    .replace(/[^a-z0-9_.\-]/g, '');
  try {
    await setDoc(doc(db, 'authorizedUsers', id), {
      ownerId: uid,
      username: cleanUsername,
      name: sanitizeStr(input.name, FIELD_LIMITS.NAME_MAX),
      jobTitle: sanitizeStr(input.jobTitle, FIELD_LIMITS.JOB_TITLE_MAX),
      role: input.role,
      approvalLimit: Math.max(0, Number(input.approvalLimit) || 0),
      canStampOfficial: Boolean(input.canStampOfficial),
      signatureStyle: input.signatureStyle,
      signatureData: sanitizeStr(input.signatureData, FIELD_LIMITS.SIGNATURE_MAX),
      active: Boolean(input.active),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAuthorizedUser(
  id: string,
  input: Omit<AuthorizedUser, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `authorizedUsers/${id}`;
  const cleanUsername = sanitizeStr(input.username ?? '', FIELD_LIMITS.USERNAME_MAX)
    .toLowerCase()
    .replace(/[^a-z0-9_.\-]/g, '');
  try {
    await updateDoc(doc(db, 'authorizedUsers', id), {
      username: cleanUsername,
      name: sanitizeStr(input.name, FIELD_LIMITS.NAME_MAX),
      jobTitle: sanitizeStr(input.jobTitle, FIELD_LIMITS.JOB_TITLE_MAX),
      role: input.role,
      approvalLimit: Math.max(0, Number(input.approvalLimit) || 0),
      canStampOfficial: Boolean(input.canStampOfficial),
      signatureStyle: input.signatureStyle,
      signatureData: sanitizeStr(input.signatureData, FIELD_LIMITS.SIGNATURE_MAX),
      active: Boolean(input.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAuthorizedUser(id: string): Promise<void> {
  const path = `authorizedUsers/${id}`;
  try {
    await deleteDoc(doc(db, 'authorizedUsers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
