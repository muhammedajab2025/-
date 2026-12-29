import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PROJECT_TYPES,
  ALL_SCOPES,
  QUESTION_VISIBILITY_RULES,
  SECTION_VISIBILITY_RULES,
  computeSoilReportRequired,
  getApplicableFieldsForScope,
  getApplicableQuestions,
  getEffectiveDecisionAnswer,
  getVisibleSectionsByRules,
  parseCoveredSystemsSelection,
  serializeCoveredSystemsSelection,
} from './visibilityRules';
import {
  buildDefaultDocuments,
  buildDefaultScopeDescriptions,
  buildDefaultScopes,
} from './catalog';
import { getAllDistinctSectionIdsForScope, getSectionsForProject } from './trees';
import { buildPreviewProjects } from './previewProjects';
import { mergeSequenceCounters } from './reference';
import { applyActiveScopesPreservingData } from '../components/TenderWizardModal';
import { BoqItem, ProjectType, ScopeId, TenderProject } from '../types/domain';

function makeBaseProject(
  activeScopes: ScopeId[],
  projectType: ProjectType,
  overrides: Partial<TenderProject> = {}
): TenderProject {
  return {
    id: overrides.id ?? 'test-prj',
    schemaVersion: 2,
    name: overrides.name ?? 'اختبار',
    reference: overrides.reference ?? 'KRV-2026-010',
    referenceYear: 2026,
    referenceSeq: 10,
    referenceCompanyCode: 'KRV',
    client: '',
    consultant: '',
    submissionDate: '',
    inquiryDeadline: '',
    siteVisitDate: '',
    offerValidityDays: '',
    duration: '',
    contractType: '',
    measurementMethod: '',
    locationFields: { emirate: '', area: '', basinOrSector: '', plotNumber: '' },
    scopes: buildDefaultScopes(activeScopes, projectType),
    projectType,
    generalAreaSqm: '',
    scopeDescriptions: overrides.scopeDescriptions ?? buildDefaultScopeDescriptions(),
    questionAnswers: overrides.questionAnswers ?? {},
    questionDetails: overrides.questionDetails ?? {},
    documents: buildDefaultDocuments(),
    currency: 'AED',
    vatEnabled: false,
    vatRate: 5,
    items: overrides.items ?? [],
    createdAt: '2026-12-25T00:00:00.000Z',
    updatedAt: '2026-12-25T00:00:00.000Z',
  };
}

function getAllNonEmptyScopeSubsets(): ScopeId[][] {
  const subsets: ScopeId[][] = [];
  const total = 1 << ALL_SCOPES.length; // 32
  for (let mask = 1; mask < total; mask++) {
    const subset: ScopeId[] = [];
    for (let bit = 0; bit < ALL_SCOPES.length; bit++) {
      if ((mask & (1 << bit)) !== 0) {
        subset.push(ALL_SCOPES[bit]);
      }
    }
    subsets.push(subset);
  }
  return subsets;
}

describe('Exhaustive visibility rules test: ALL 124 combinations (31 scope subsets × 4 project types)', () => {
  it('covers every distinct section across all 20 independent tree files with 1:1 rule mapping', () => {
    const catalogKeys = ALL_SCOPES.flatMap((scopeId) =>
      getAllDistinctSectionIdsForScope(scopeId).map((secId) => `${scopeId}:${secId}`)
    );
    const ruleKeys = SECTION_VISIBILITY_RULES.map((r) => `${r.scopeId}:${r.sectionId}`);

    assert.equal(getSectionsForProject('new_build', 'villas').length, 11);
    assert.equal(getSectionsForProject('new_build', 'residential').length, 10);
    assert.equal(catalogKeys.length, 53);
    assert.equal(ruleKeys.length, 53);
    assert.deepEqual(new Set(ruleKeys), new Set(catalogKeys));
  });

  it('passes all 124 combinations: no empty scope/section, no duplicate question, nothing inapplicable shown', () => {
    const subsets = getAllNonEmptyScopeSubsets();
    assert.equal(subsets.length, 31);
    assert.equal(subsets.length * ALL_PROJECT_TYPES.length, 124);

    let verifiedCount = 0;

    for (const scopeSubset of subsets) {
      for (const projectType of ALL_PROJECT_TYPES) {
        const project = makeBaseProject(scopeSubset, projectType);
        const questions = getApplicableQuestions(scopeSubset, projectType);
        const questionIds = questions.map((q) => q.id);

        // 1. No duplicate shared question
        assert.equal(
          new Set(questionIds).size,
          questionIds.length,
          `Duplicate question in [${scopeSubset.join(',')}] / ${projectType}`
        );

        // 2. Nothing inapplicable shown in questions
        for (const q of questions) {
          assert.ok(
            q.scopes.some((s) => scopeSubset.includes(s)),
            `Question ${q.id} inapplicable for scopes [${scopeSubset.join(',')}]`
          );
          if (q.projectTypes) {
            assert.ok(
              q.projectTypes.includes(projectType),
              `Question ${q.id} inapplicable for projectType ${projectType}`
            );
          }
          // Pool MUST be excluded for industrial/warehouse (Decision #1)
          if (projectType === 'industrial') {
            assert.notEqual(q.id, 'pool', 'Pool must never appear for industrial');
          }
        }

        // 3. Decision #2: Elevator appears for ALL types when scope supports it
        const expectsElevator = scopeSubset.some((s) =>
          ['new_build', 'extension', 'completion', 'maintenance'].includes(s)
        );
        assert.equal(questionIds.includes('elevator'), expectsElevator);

        // 4. Basement moved to per-building "الأدوار" step — MUST NEVER appear duplicated in general Decisions
        assert.equal(questionIds.includes('basement'), false);

        // 5. Decision #4: isOccupied asked once when extension/maintenance/fitout active
        const expectsOccupied = scopeSubset.some((s) =>
          ['extension', 'maintenance', 'fitout'].includes(s)
        );
        assert.equal(questionIds.includes('isOccupied'), expectsOccupied);

        // 6. Decision #5: demolition appears for ALL 5 scopes including fitout
        assert.equal(questionIds.includes('demolition'), true);

        // 7. Decision #6: soil_report appears iff earthworks/foundations/strengthening apply
        assert.equal(
          questionIds.includes('soil_report'),
          computeSoilReportRequired(scopeSubset, projectType)
        );

        // 8. Decision #9: has_earthworks appears iff extension or completion active
        const expectsEarthworksQ = scopeSubset.some((s) =>
          ['extension', 'completion'].includes(s)
        );
        assert.equal(questionIds.includes('has_earthworks'), expectsEarthworksQ);

        // 8b. loading_dock appears ONLY for industrial AND non-fitout scope active
        const expectsLoadingDock =
          projectType === 'industrial' && scopeSubset.some((s) => s !== 'fitout');
        assert.equal(questionIds.includes('loading_dock'), expectsLoadingDock);

        // 9. No empty scope (every active scope has visible sections) + no empty Step D field groups
        for (const scopeId of scopeSubset) {
          const { visible } = getVisibleSectionsByRules(project, scopeId);
          assert.ok(
            visible.length > 0,
            `Empty sections for scope ${scopeId} in [${scopeSubset.join(',')}] / ${projectType}`
          );
          const fields = getApplicableFieldsForScope(scopeId, projectType);
          assert.ok(fields.length > 0, `Empty fields for scope ${scopeId}`);
          // Ensure NO textarea note boxes and NO removed roofDetails/floorsCount exist in Step D rules
          for (const f of fields) {
            assert.notEqual(f.type as string, 'textarea', `Unexpected textarea field ${f.key}`);
            assert.notEqual(f.key, 'roofDetails', 'roofDetails must be removed from Step D');
            assert.notEqual(f.key, 'floorsCount', 'floorsCount must be removed from Step D');
          }
        }

        // 10. ALL decisions in Step E are strictly yes/no/unknown with ZERO dependent fields
        for (const q of QUESTION_VISIBILITY_RULES) {
          assert.equal(q.yesFields.length, 0, `Decision ${q.id} must have zero yesFields`);
        }

        verifiedCount++;
      }
    }

    assert.equal(verifiedCount, 124);
  });
});

describe('Approved decision hide/show invariants (hide ONLY on "no")', () => {
  it('hides external_works and mnt_external ONLY when BOTH boundary_wall and external_works are no', () => {
    const pBothNo = makeBaseProject(['new_build', 'maintenance'], 'villas', {
      questionAnswers: { boundary_wall: 'no', external_works: 'no' },
    });
    assert.equal(
      getVisibleSectionsByRules(pBothNo, 'new_build').hidden.some((s) => s.id === 'external_works'),
      true
    );
    assert.equal(
      getVisibleSectionsByRules(pBothNo, 'maintenance').hidden.some((s) => s.id === 'mnt_external'),
      true
    );

    // One 'unknown', one 'no' => MUST stay visible with status
    const pMixed = makeBaseProject(['new_build', 'maintenance'], 'villas', {
      questionAnswers: { boundary_wall: 'no', external_works: 'unknown' },
    });
    const nb = getVisibleSectionsByRules(pMixed, 'new_build');
    assert.equal(nb.visible.some((s) => s.id === 'external_works'), true);
    assert.equal(nb.metaById.external_works.decisionStatusLabel, 'قرار غير معروف');

    // Unanswered => MUST stay visible with status
    const pUnanswered = makeBaseProject(['new_build'], 'villas');
    const nb2 = getVisibleSectionsByRules(pUnanswered, 'new_build');
    assert.equal(nb2.visible.some((s) => s.id === 'external_works'), true);
    assert.equal(nb2.metaById.external_works.decisionStatusLabel, 'قرار غير مجاب');
  });

  it('controls ext_earthworks and cmp_earthworks via has_earthworks (hides only on "no")', () => {
    const pNo = makeBaseProject(['extension', 'completion'], 'residential', {
      questionAnswers: { has_earthworks: 'no' },
    });
    assert.equal(
      getVisibleSectionsByRules(pNo, 'extension').hidden.some((s) => s.id === 'ext_earthworks'),
      true
    );
    assert.equal(
      getVisibleSectionsByRules(pNo, 'completion').hidden.some((s) => s.id === 'cmp_earthworks'),
      true
    );

    const pUnknown = makeBaseProject(['extension', 'completion'], 'residential', {
      questionAnswers: { has_earthworks: 'unknown' },
    });
    assert.equal(
      getVisibleSectionsByRules(pUnknown, 'extension').visible.some((s) => s.id === 'ext_earthworks'),
      true
    );
    assert.equal(
      getVisibleSectionsByRules(pUnknown, 'completion').visible.some((s) => s.id === 'cmp_earthworks'),
      true
    );
  });

  it('controls demolition/stripout sections across fitout, extension, and maintenance', () => {
    const pNo = makeBaseProject(['fitout', 'extension', 'maintenance'], 'commercial', {
      questionAnswers: { demolition: 'no' },
    });
    assert.equal(getVisibleSectionsByRules(pNo, 'fitout').hidden.some((s) => s.id === 'fit_stripout'), true);
    assert.equal(getVisibleSectionsByRules(pNo, 'extension').hidden.some((s) => s.id === 'ext_demolition_tiein'), true);
    assert.equal(getVisibleSectionsByRules(pNo, 'maintenance').hidden.some((s) => s.id === 'mnt_stripout'), true);

    const pUnanswered = makeBaseProject(['fitout'], 'commercial');
    assert.equal(getVisibleSectionsByRules(pUnanswered, 'fitout').visible.some((s) => s.id === 'fit_stripout'), true);
  });

  it('applies uniform special_equipment rule across all scopes & types (keeps fit_joinery_special visible)', () => {
    // Non-industrial: needs pool=no AND elevator=no AND ground_tank=no
    const pVillaNo = makeBaseProject(['new_build', 'extension', 'completion', 'maintenance', 'fitout'], 'villas', {
      questionAnswers: { pool: 'no', elevator: 'no', ground_tank: 'no' },
    });
    assert.equal(getVisibleSectionsByRules(pVillaNo, 'new_build').hidden.some((s) => s.id === 'special_equipment'), true);
    assert.equal(getVisibleSectionsByRules(pVillaNo, 'extension').hidden.some((s) => s.id === 'ext_special_equipment'), true);
    assert.equal(getVisibleSectionsByRules(pVillaNo, 'completion').hidden.some((s) => s.id === 'cmp_special_equipment'), true);
    assert.equal(getVisibleSectionsByRules(pVillaNo, 'maintenance').hidden.some((s) => s.id === 'mnt_special_equipment'), true);
    // Fitout joinery stays visible (no applicable decision in fitout)
    assert.equal(getVisibleSectionsByRules(pVillaNo, 'fitout').visible.some((s) => s.id === 'fit_joinery_special'), true);

    // Industrial: pool is inapplicable, so ONLY elevator=no AND ground_tank=no hides it
    const pIndNo = makeBaseProject(['new_build', 'completion'], 'industrial', {
      questionAnswers: { elevator: 'no', ground_tank: 'no' },
    });
    assert.equal(getVisibleSectionsByRules(pIndNo, 'new_build').hidden.some((s) => s.id === 'special_equipment'), true);
    assert.equal(getVisibleSectionsByRules(pIndNo, 'completion').hidden.some((s) => s.id === 'cmp_special_equipment'), true);

    // Industrial with ground_tank='yes' keeps it visible
    const pIndTank = makeBaseProject(['new_build'], 'industrial', {
      questionAnswers: { elevator: 'no', ground_tank: 'yes' },
    });
    assert.equal(getVisibleSectionsByRules(pIndTank, 'new_build').visible.some((s) => s.id === 'special_equipment'), true);
  });

  it('never loses saved data or items when toggling scope, project type, or decisions', () => {
    const savedItem: BoqItem = {
      id: 'saved-1',
      scopeId: 'new_build',
      sectionId: 'external_works',
      code: 'EXT-01',
      location: 'الموقع العام',
      description: 'سور خارجي',
      measurementType: 'length',
      unit: 'm',
      status: 'measured',
      quantity: 120,
      formulaText: '120',
      unitRate: 250,
      rateBreakdown: null,
      notes: '',
      assumptionNote: '',
      manualOverride: false,
      updatedAt: '2026-12-25T00:00:00.000Z',
    };
    const project = makeBaseProject(['new_build', 'maintenance'], 'villas', {
      questionAnswers: { boundary_wall: 'no', external_works: 'no', pool: 'yes' },
      questionDetails: { pool: { pool_dimensions: '8×4' } },
      items: [savedItem],
    });

    // Even with boundary_wall='no' & external_works='no', saved item keeps section visible
    assert.equal(
      getVisibleSectionsByRules(project, 'new_build').visible.some((s) => s.id === 'external_works'),
      true
    );

    // Deactivating new_build preserves sectionConfigs and items
    const updatedScopes = applyActiveScopesPreservingData(project.scopes, ['maintenance'], 'industrial');
    assert.equal(updatedScopes.new_build.active, false);
    assert.ok(updatedScopes.new_build.sectionConfigs.external_works);
    assert.equal(project.items.length, 1);
    assert.equal(project.questionDetails.pool.pool_dimensions, '8×4');
  });

  it('reads legacy hasBasement and isOccupied answers seamlessly without deleting storage', () => {
    const descs = buildDefaultScopeDescriptions();
    descs.new_build.hasBasement = 'yes';
    descs.extension.isOccupied = 'no';
    const legacyProject = makeBaseProject(['new_build', 'extension'], 'villas', {
      scopeDescriptions: descs,
      questionAnswers: {},
    });
    assert.equal(getEffectiveDecisionAnswer(legacyProject, 'basement'), 'yes');
    assert.equal(getEffectiveDecisionAnswer(legacyProject, 'isOccupied'), 'no');
  });

  it('round-trips maintenance coveredSystems multi-select labels cleanly', () => {
    const serialized = serializeCoveredSystemsSelection(['electrical', 'hvac', 'waterproofing']);
    const parsed = parseCoveredSystemsSelection(serialized);
    assert.deepEqual(new Set(parsed), new Set(['electrical', 'hvac', 'waterproofing']));
  });
});

describe('8 preview projects (clean names without visible preview tag, zero items, isolated sequences)', () => {
  it('builds the exact 8 preview projects with no visible preview/trial label, clean buildings, and PRV references', () => {
    const previews = buildPreviewProjects(2026);
    assert.equal(previews.length, 8);

    const refs = new Set(previews.map((p) => p.reference));
    assert.equal(refs.size, 8);

    for (const p of previews) {
      assert.equal(p.isPreview, true);
      assert.match(p.reference, /^PRV-2026-\d{3}$/);
      assert.equal(p.referenceSeq, 0);
      assert.equal(p.items.length, 0);
      assert.equal(p.name.includes('معاينة'), false, `Preview name must not expose 'معاينة': ${p.name}`);
      assert.equal(p.name.includes('تجرب'), false, `Preview name must not expose 'تجرب': ${p.name}`);
      assert.ok(p.locationFields.emirate);
      assert.ok(p.locationFields.area);
      assert.ok(p.locationFields.basinOrSector);
      assert.ok(p.locationFields.plotNumber);
      if (p.scopes.new_build?.active) {
        assert.ok(Array.isArray(p.buildings) && p.buildings.length > 0);
      }
    }

    // Verify all 4 answer states appear across preview decisions (yes, no, unknown, unanswered)
    const allStates = new Set<string>();
    for (const p of previews) {
      Object.values(p.questionAnswers).forEach((s) => allStates.add(s));
      p.buildings?.forEach((b) => {
        allStates.add(b.basement);
        allStates.add(b.roof.parapet);
        allStates.add(b.roof.roofWaterproofingTiling);
        allStates.add(b.roof.roofCanopy);
      });
    }
    assert.ok(allStates.has('yes'));
    assert.ok(allStates.has('no'));
    assert.ok(allStates.has('unknown'));
    assert.ok(allStates.has('unanswered'));

    // Verify preview projects NEVER consume real sequence counters
    const merged = mergeSequenceCounters({}, {}, previews);
    assert.equal(merged['2026'], undefined);
  });
});
