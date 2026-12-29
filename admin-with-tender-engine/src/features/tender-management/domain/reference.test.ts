import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectDuplicateItemByCodeAndLocation,
  formatReferenceNumber,
  getNextSequenceForYear,
  getSubmissionAlert,
  mergeSequenceCounters,
  parseReferenceSequence,
  sanitizeCompanyCode,
  shouldRemindBackup,
} from './reference';
import { getQuestionsForScopes } from './questions';
import { STANDARD_DOCUMENTS } from './catalog';
import { getSectionsForProject } from './trees';
import { BoqItem } from '../types/domain';

describe('reference numbering (monotonic & frozen)', () => {
  it('sanitizes company code and formats padded reference number', () => {
    assert.equal(sanitizeCompanyCode('krv - 1!'), 'KRV1');
    assert.equal(formatReferenceNumber('krv', 2026, 1), 'KRV-2026-001');
    assert.deepEqual(parseReferenceSequence('KRV-2026-014'), { year: 2026, seq: 14 });
  });

  it('never reuses sequence numbers after deletion or importing an older backup', () => {
    const current = { '2026': 5 };
    const olderBackup = { '2026': 2 };
    const olderProjects = [
      { reference: 'OLD-2026-002', referenceYear: 2026, referenceSeq: 2 },
    ];
    const merged = mergeSequenceCounters(current, olderBackup, olderProjects);
    assert.equal(merged['2026'], 5);
    const next = getNextSequenceForYear(merged, 2026);
    assert.equal(next.seq, 6);
    assert.equal(formatReferenceNumber('NEW', 2026, next.seq), 'NEW-2026-006');
  });
});

describe('submission deadline alerts (7d warning / 3d urgent / overdue)', () => {
  const now = new Date('2026-12-10T09:00:00Z');

  it('returns warning at 7 days, urgent at 3 days and today, overdue when past', () => {
    assert.equal(getSubmissionAlert('2026-12-20', now).level, 'none');
    assert.equal(getSubmissionAlert('2026-12-17', now).level, 'warning');
    assert.equal(getSubmissionAlert('2026-12-13', now).level, 'urgent');
    assert.equal(getSubmissionAlert('2026-12-10', now).level, 'urgent');
    assert.equal(getSubmissionAlert('2026-12-08', now).level, 'overdue');
  });
});

describe('backup reminder (7 days only when changes exist)', () => {
  const now = new Date('2026-12-20T00:00:00Z');

  it('does not remind if no data or no changes since last backup', () => {
    assert.equal(
      shouldRemindBackup({ lastBackupAt: null, lastDataChangeAt: '2026-12-01T00:00:00Z', snoozedUntil: null }, false, now).remind,
      false
    );
    assert.equal(
      shouldRemindBackup(
        { lastBackupAt: '2026-12-10T00:00:00Z', lastDataChangeAt: '2026-12-09T00:00:00Z', snoozedUntil: null },
        true,
        now
      ).remind,
      false
    );
  });

  it('reminds after 7 days when unsaved changes exist after backup', () => {
    const res = shouldRemindBackup(
      { lastBackupAt: '2026-12-10T00:00:00Z', lastDataChangeAt: '2026-12-12T00:00:00Z', snoozedUntil: null },
      true,
      now
    );
    assert.equal(res.remind, true);
  });

  it('respects active snooze', () => {
    const res = shouldRemindBackup(
      { lastBackupAt: '2026-12-10T00:00:00Z', lastDataChangeAt: '2026-12-12T00:00:00Z', snoozedUntil: '2026-12-25T00:00:00Z' },
      true,
      now
    );
    assert.equal(res.remind, false);
  });
});

describe('strict duplicate detection (code AND location only)', () => {
  const existing: BoqItem[] = [
    {
      id: 'i1',
      scopeId: 'new_build',
      sectionId: 'mep',
      code: 'MEP-EL-01',
      location: 'الطابق الأرضي',
      description: 'لوحة كهرباء رئيسية',
      measurementType: 'count',
      unit: 'nr',
      status: 'measured',
      quantity: 1,
      formulaText: '1',
      unitRate: 5000,
      rateBreakdown: null,
      notes: '',
      assumptionNote: '',
      manualOverride: false,
      updatedAt: '2026-12-01T00:00:00Z',
    },
  ];

  it('warns when code AND location match exactly across scopes', () => {
    const warning = detectDuplicateItemByCodeAndLocation(existing, {
      scopeId: 'extension',
      code: ' mep-el-01 ',
      location: 'الطابق الأرضي',
    });
    assert.ok(warning);
    assert.match(warning.reason, /تكرار بين نطاقين/);
  });

  it('does NOT warn when code or location differs or is missing', () => {
    assert.equal(
      detectDuplicateItemByCodeAndLocation(existing, {
        scopeId: 'extension',
        code: 'MEP-EL-01',
        location: 'الطابق الأول',
      }),
      null
    );
    assert.equal(
      detectDuplicateItemByCodeAndLocation(existing, {
        scopeId: 'extension',
        code: '',
        location: 'الطابق الأرضي',
      }),
      null
    );
  });
});

describe('approved catalogs & questions', () => {
  it('includes independent strengthening section + earthworks/foundations in extension tree', () => {
    const ext = getSectionsForProject('extension', 'villas');
    assert.equal(ext.length, 11);
    assert.ok(ext.some((s) => s.id === 'ext_inspection_strengthening' && s.title === 'فحص وتدعيم المبنى القائم'));
    assert.ok(ext.some((s) => s.id === 'ext_earthworks'));
    assert.ok(ext.some((s) => s.id === 'ext_foundations_structure'));
  });

  it('shows utility_capacity_upgrade for extension/maintenance/fitout only', () => {
    assert.ok(!getQuestionsForScopes(['new_build']).some((q) => q.id === 'utility_capacity_upgrade'));
    assert.ok(getQuestionsForScopes(['extension']).some((q) => q.id === 'utility_capacity_upgrade'));
    assert.ok(getQuestionsForScopes(['maintenance']).some((q) => q.id === 'utility_capacity_upgrade'));
    assert.ok(getQuestionsForScopes(['fitout']).some((q) => q.id === 'utility_capacity_upgrade'));
  });

  it('includes tender conditions and addenda/RFI in standard documents', () => {
    assert.ok(STANDARD_DOCUMENTS.some((d) => d.id === 'tender_conditions'));
    assert.ok(STANDARD_DOCUMENTS.some((d) => d.id === 'addenda_rfi'));
  });
});
