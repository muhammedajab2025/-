import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEM_REGISTRY,
  getItemById,
  getItemsForSubsection,
  getNextItemInSubsection,
  isItemVisibleForProject,
  recalculateAffectedItems,
} from './registry';
import { formatMissingDataNote, stripAutoNote } from './missingDataNotes';
import { ItemDefinition } from './types';
import { buildPreviewProjects } from '../previewProjects';
import { resolveItemNotes, splitFormulaParts } from '../progress';
import { BoqItem } from '../../types/domain';

function makeMockItem(overrides: Partial<ItemDefinition> = {}): ItemDefinition {
  return {
    id: overrides.id ?? 'mock_item_1',
    code: overrides.code ?? 'TST-01',
    title: overrides.title ?? 'بند اختباري',
    sectionIds: overrides.sectionIds ?? ['earthworks'],
    subsectionId: overrides.subsectionId ?? 'stripping_prep',
    scopes: overrides.scopes ?? ['new_build'],
    projectTypes: overrides.projectTypes ?? ['villas', 'residential', 'commercial', 'industrial'],
    measurementType: overrides.measurementType ?? 'volume',
    unit: overrides.unit ?? 'm3',
    sharedInputs: overrides.sharedInputs ?? [
      { key: 'landAreaSqm', label: 'مساحة الأرض', unitLabel: 'م²' },
    ],
    itemInputs: overrides.itemInputs ?? [
      { key: 'thicknessM', label: 'السماكة', unitLabel: 'م' },
    ],
    dependsOnDocumentIds: overrides.dependsOnDocumentIds ?? [],
    dependsOnDecisionIds: overrides.dependsOnDecisionIds ?? [],
    visibilityDecisionId: overrides.visibilityDecisionId,
    autoNotes:
      overrides.autoNotes ??
      (({ status, assumptionNote }) =>
        status === 'assumed' && assumptionNote?.trim()
          ? `محصور بافتراض: ${assumptionNote.trim()}`
          : ''),
    compute:
      overrides.compute ??
      ((shared, inputs) => {
        const area = Number(shared.landAreaSqm);
        const th = Number(inputs.thicknessM);
        if (!Number.isFinite(area) || area <= 0 || !Number.isFinite(th) || th <= 0) {
          return {
            valid: false,
            quantity: null,
            formulaText: '',
            explanation: 'قيمة غير صالحة',
          };
        }
        const qty = Math.round(area * th * 100) / 100;
        return {
          valid: true,
          quantity: qty,
          formulaText: `${area} × ${th} = ${qty} م³`,
          explanation: `${area} × ${th} = ${qty} م³`,
        };
      }),
  };
}

describe('Item registry (only 01.01.01 calculator registered)', () => {
  it('registers only the reference calculator nbv_01_01_01', () => {
    assert.deepEqual(
      ITEM_REGISTRY.map((i) => i.id),
      ['nbv_01_01_01']
    );
    assert.equal(getItemById('nbv_01_01_02'), undefined);
    assert.equal(getItemById('nbv_01_01_03'), undefined);
    assert.equal(getItemById('nbv_01_01_04'), undefined);
    assert.equal(getItemById('topsoil_stripping'), undefined);
  });

  it('supports plugging in items via custom registry without modifying screens', () => {
    const project = buildPreviewProjects(2026)[0]; // villas, new_build
    const mockA = makeMockItem({ id: 'mock_a', code: 'EW-01' });
    const mockB = makeMockItem({
      id: 'mock_b',
      code: 'EW-02',
      projectTypes: ['villas', 'residential', 'commercial'],
      visibilityDecisionId: 'pool',
    });
    const customRegistry = [mockA, mockB];

    assert.equal(isItemVisibleForProject(mockA, project, 'new_build'), true);
    assert.equal(isItemVisibleForProject(mockA, project, 'fitout'), false);

    // unanswered => visible
    const unanswered = {
      ...project,
      questionAnswers: { ...project.questionAnswers, pool: 'unanswered' as const },
    };
    assert.equal(
      getItemsForSubsection('earthworks', 'stripping_prep', unanswered, 'new_build', customRegistry).length,
      2
    );

    // unknown => visible
    const unknown = {
      ...project,
      questionAnswers: { ...project.questionAnswers, pool: 'unknown' as const },
    };
    assert.equal(
      getItemsForSubsection('earthworks', 'stripping_prep', unknown, 'new_build', customRegistry).length,
      2
    );

    // no => hidden
    const declined = {
      ...project,
      questionAnswers: { ...project.questionAnswers, pool: 'no' as const },
    };
    assert.equal(
      getItemsForSubsection('earthworks', 'stripping_prep', declined, 'new_build', customRegistry).length,
      1
    );

    // industrial => excluded by projectTypes
    const industrial = {
      ...project,
      projectType: 'industrial' as const,
      questionAnswers: { ...project.questionAnswers, pool: 'yes' as const },
    };
    assert.equal(isItemVisibleForProject(mockB, industrial, 'new_build'), false);

    // Next item navigation works seamlessly
    const next = getNextItemInSubsection(
      'mock_a',
      'earthworks',
      'stripping_prep',
      unanswered,
      'new_build',
      customRegistry
    );
    assert.equal(next?.id, 'mock_b');
    assert.equal(
      getNextItemInSubsection(
        'mock_b',
        'earthworks',
        'stripping_prep',
        unanswered,
        'new_build',
        customRegistry
      ),
      null
    );

    // Shared input recalculation works cleanly
    const item: BoqItem = {
      id: 'i1',
      scopeId: 'new_build',
      sectionId: 'earthworks',
      code: 'EW-01',
      location: 'الموقع العام',
      description: 'بند اختباري',
      measurementType: 'volume',
      unit: 'm3',
      status: 'measured',
      quantity: 330,
      formulaText: '1100 × 0.3 = 330 م³',
      unitRate: null,
      rateBreakdown: null,
      notes: '',
      assumptionNote: '',
      manualOverride: false,
      calculatorId: 'mock_a',
      calculatorInputs: { thicknessM: '0.3' },
      updatedAt: '',
    };
    const nextItems = recalculateAffectedItems([item], 'landAreaSqm', '2000', customRegistry);
    assert.equal(nextItems[0].quantity, 600);
    assert.equal(nextItems[0].formulaText, '2000 × 0.3 = 600 م³');
  });

  it('formats and strips missing-data auto-notes cleanly', () => {
    const note = formatMissingDataNote(['soil_report', 'other'], 'مخطط المنسوب');
    assert.equal(note, 'غير مشمول بالسعر – يلزم: تقرير التربة، مخطط المنسوب.');
    assert.equal(stripAutoNote(`${note}\nملاحظة إضافية`, note), 'ملاحظة إضافية');
    assert.equal(stripAutoNote(note, note), '');
  });

  it('splits formula units cleanly for RTL display and resolves assumed auto-notes without overwriting manual edits', () => {
    const parts = splitFormulaParts('7200 × 0.3 = 2160 م³');
    assert.deepEqual(parts, { expr: '7200 × 0.3 = 2160', unit: 'م³' });

    const autoAssumed = resolveItemNotes({
      status: 'assumed',
      notes: '',
      assumptionNote: 'سماكة افتراضية 0.3 م',
      noteEditedByUser: false,
    });
    assert.equal(autoAssumed, 'محصور بافتراض: سماكة افتراضية 0.3 م');

    const manualAssumed = resolveItemNotes({
      status: 'assumed',
      notes: 'ملاحظة المهندس الخاصة',
      assumptionNote: 'سماكة افتراضية 0.3 م',
      noteEditedByUser: true,
    });
    assert.equal(manualAssumed, 'ملاحظة المهندس الخاصة');
  });
});
