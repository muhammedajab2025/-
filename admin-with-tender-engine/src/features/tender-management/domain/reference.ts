import {
  BackupMeta,
  BoqItem,
  DuplicateItemWarning,
  ScopeId,
  SequenceCounters,
  SubmissionAlert,
  TenderProject,
} from '../types/domain';
import { SCOPE_LABELS } from './catalog';
import { getApplicableQuestions, getEffectiveDecisionAnswer } from './visibilityRules';

export const BACKUP_REMINDER_DAYS = 7;
export const SUBMISSION_WARNING_DAYS = 7;
export const SUBMISSION_URGENT_DAYS = 3;

export function sanitizeCompanyCode(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return cleaned.slice(0, 8);
}

export function formatReferenceNumber(
  companyCode: string,
  year: number,
  seq: number
): string {
  const code = sanitizeCompanyCode(companyCode) || 'PRJ';
  return `${code}-${year}-${String(seq).padStart(3, '0')}`;
}

export function parseReferenceSequence(reference: string): { year: number; seq: number } | null {
  const match = /^([A-Z0-9]+)-(\d{4})-(\d+)$/i.exec(reference.trim());
  if (!match) return null;
  const year = Number(match[2]);
  const seq = Number(match[3]);
  if (!Number.isInteger(year) || !Number.isInteger(seq) || seq <= 0) return null;
  return { year, seq };
}

/**
 * Ensures monotonic sequence counters per year so reference numbers never repeat
 * even after deleting projects or importing older backups.
 */
export function mergeSequenceCounters(
  current: SequenceCounters,
  incoming: SequenceCounters,
  projects: ReadonlyArray<
    Pick<TenderProject, 'reference' | 'referenceYear' | 'referenceSeq'> & {
      isPreview?: boolean;
    }
  > = []
): SequenceCounters {
  const result: SequenceCounters = {};

  for (const [year, val] of Object.entries(current)) {
    if (Number.isInteger(val) && val > 0) {
      result[year] = Math.max(result[year] ?? 0, val);
    }
  }

  for (const [year, val] of Object.entries(incoming)) {
    if (Number.isInteger(val) && val > 0) {
      result[year] = Math.max(result[year] ?? 0, val);
    }
  }

  for (const p of projects) {
    // Preview projects use a separate prefix (PRV-...) and MUST NOT consume user sequence counters
    if (p.isPreview || /^PRV-/i.test((p.reference ?? '').trim())) {
      continue;
    }
    if (Number.isInteger(p.referenceYear) && p.referenceYear > 0 && Number.isInteger(p.referenceSeq) && p.referenceSeq > 0) {
      const key = String(p.referenceYear);
      result[key] = Math.max(result[key] ?? 0, p.referenceSeq);
    }
    const parsed = parseReferenceSequence(p.reference ?? '');
    if (parsed) {
      const key = String(parsed.year);
      result[key] = Math.max(result[key] ?? 0, parsed.seq);
    }
  }

  return result;
}

export function getNextSequenceForYear(
  counters: SequenceCounters,
  year: number
): { seq: number; updatedCounters: SequenceCounters } {
  const key = String(year);
  const seq = (counters[key] ?? 0) + 1;
  return {
    seq,
    updatedCounters: {
      ...counters,
      [key]: seq,
    },
  };
}

function startOfDayUtc(dateInput: Date): number {
  return Date.UTC(dateInput.getUTCFullYear(), dateInput.getUTCMonth(), dateInput.getUTCDate());
}

/**
 * Submission deadline alert:
 * - <= 7 days: warning
 * - <= 3 days (including today): urgent
 * - < 0 days: overdue
 */
export function getSubmissionAlert(
  submissionDateIso: string,
  now: Date = new Date()
): SubmissionAlert {
  const trimmed = (submissionDateIso ?? '').trim();
  if (!trimmed) {
    return { level: 'none', daysRemaining: null, label: '' };
  }

  const parsed = new Date(`${trimmed}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { level: 'none', daysRemaining: null, label: '' };
  }

  const diffMs = startOfDayUtc(parsed) - startOfDayUtc(now);
  const days = Math.round(diffMs / (24 * 60 * 60 * 1000));

  if (days < 0) {
    return {
      level: 'overdue',
      daysRemaining: days,
      label: `تجاوز موعد التقديم (${Math.abs(days)} يوم)`,
    };
  }
  if (days === 0) {
    return {
      level: 'urgent',
      daysRemaining: 0,
      label: 'موعد التقديم اليوم (عاجل)',
    };
  }
  if (days <= SUBMISSION_URGENT_DAYS) {
    return {
      level: 'urgent',
      daysRemaining: days,
      label: `عاجل: متبقي ${days} أيام على التقديم`,
    };
  }
  if (days <= SUBMISSION_WARNING_DAYS) {
    return {
      level: 'warning',
      daysRemaining: days,
      label: `تنبيه: متبقي ${days} أيام على التقديم`,
    };
  }

  return {
    level: 'none',
    daysRemaining: days,
    label: `موعد التقديم: ${trimmed}`,
  };
}

/**
 * Periodic backup reminder rule:
 * Remind every 7 days ONLY if changes exist after last backup (or never backed up with data).
 */
export function shouldRemindBackup(
  meta: BackupMeta,
  hasData: boolean,
  now: Date = new Date()
): { remind: boolean; reason: string } {
  if (!hasData) {
    return { remind: false, reason: '' };
  }

  if (meta.snoozedUntil) {
    const snoozeMs = Date.parse(meta.snoozedUntil);
    if (!Number.isNaN(snoozeMs) && snoozeMs > now.getTime()) {
      return { remind: false, reason: '' };
    }
  }

  const lastBackupMs = meta.lastBackupAt ? Date.parse(meta.lastBackupAt) : null;
  const lastChangeMs = meta.lastDataChangeAt ? Date.parse(meta.lastDataChangeAt) : null;

  // If backup exists and no changes occurred since backup -> do NOT remind
  if (lastBackupMs !== null && !Number.isNaN(lastBackupMs)) {
    if (lastChangeMs === null || Number.isNaN(lastChangeMs) || lastChangeMs <= lastBackupMs) {
      return { remind: false, reason: '' };
    }
    const elapsedDays = (now.getTime() - lastBackupMs) / (24 * 60 * 60 * 1000);
    if (elapsedDays >= BACKUP_REMINDER_DAYS) {
      return {
        remind: true,
        reason: `مرّ ${Math.floor(elapsedDays)} أيام منذ آخر نسخة احتياطية وتوجد تعديلات غير مصدَّرة.`,
      };
    }
    return { remind: false, reason: '' };
  }

  // Never backed up yet, and changes exist
  if (lastChangeMs !== null && !Number.isNaN(lastChangeMs)) {
    const elapsedDays = (now.getTime() - lastChangeMs) / (24 * 60 * 60 * 1000);
    if (elapsedDays >= BACKUP_REMINDER_DAYS) {
      return {
        remind: true,
        reason: 'لم يتم تصدير أي نسخة احتياطية بعد وتوجد بيانات محفوظة منذ أكثر من 7 أيام.',
      };
    }
  }

  return { remind: false, reason: '' };
}

/**
 * Duplicate detection strictly by item code AND location across active scopes.
 * Never guesses duplicates by description meaning!
 */
export function detectDuplicateItemByCodeAndLocation(
  items: ReadonlyArray<BoqItem>,
  candidate: {
    id?: string;
    scopeId: ScopeId;
    code: string;
    location: string;
  },
  activeScopeIds?: ReadonlySet<ScopeId>
): DuplicateItemWarning | null {
  const normCode = candidate.code.trim().toLowerCase();
  const normLoc = candidate.location.trim().toLowerCase();

  // Strictly requires both code and location to be provided
  if (!normCode || !normLoc) {
    return null;
  }

  for (const existing of items) {
    if (candidate.id && existing.id === candidate.id) continue;
    if (activeScopeIds && !activeScopeIds.has(existing.scopeId)) continue;
    if (existing.status === 'not_applicable') continue;

    const exCode = (existing.code ?? '').trim().toLowerCase();
    const exLoc = (existing.location ?? '').trim().toLowerCase();
    if (!exCode || !exLoc) continue;

    if (exCode === normCode && exLoc === normLoc) {
      const sameScope = existing.scopeId === candidate.scopeId;
      const scopeName = SCOPE_LABELS[existing.scopeId];
      return {
        existingItem: existing,
        reason: sameScope
          ? `توجد مطابقة بنفس رمز البند (${existing.code}) والمكان (${existing.location}) داخل نفس النطاق (${scopeName}).`
          : `تنبيه تكرار بين نطاقين: يوجد بند بنفس الرمز (${existing.code}) والمكان (${existing.location}) في نطاق «${scopeName}».`,
      };
    }
  }

  return null;
}

/**
 * Computes missing optional/follow-up fields for a tender without blocking creation.
 */
export function computeProjectMissingItems(project: TenderProject): string[] {
  const missing: string[] = [];

  if (!project.client.trim()) missing.push('اسم المالك');
  if (!project.consultant.trim()) missing.push('الاستشاري');
  if (!project.submissionDate.trim()) missing.push('تاريخ التقديم');
  if (!project.contractType) missing.push('نوع العقد');

  const loc = project.locationFields;
  if (!loc.emirate.trim() || !loc.area.trim() || !loc.basinOrSector.trim() || !loc.plotNumber.trim()) {
    missing.push('تفاصيل الموقع (4 خانات)');
  }

  const activeScopes = (Object.keys(project.scopes) as ScopeId[]).filter(
    (s) => project.scopes[s]?.active
  );
  const questions = getApplicableQuestions(activeScopes, project.projectType);
  const unansweredCount = questions.filter(
    (q) => getEffectiveDecisionAnswer(project, q.id) === 'unanswered'
  ).length;
  if (unansweredCount > 0) {
    missing.push(`قرارات غير مجاب عليها (${unansweredCount})`);
  }

  const missingDocsCount = project.documents.filter((d) => d.state === 'unavailable').length;
  if (missingDocsCount > 0) {
    missing.push(`مستندات غير متوفرة (${missingDocsCount})`);
  }

  return missing;
}
