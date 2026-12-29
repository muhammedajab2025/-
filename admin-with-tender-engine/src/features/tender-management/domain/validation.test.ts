import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportEnvelopeV2,
  validateBoqItemInput,
  validateCompanyProfileInput,
  validateImportPayload,
  validateProjectInput,
} from './validation';
import {
  APP_ID,
  CURRENCY_CODE,
  CompanyProfile,
  ConditionPhoto,
  SCHEMA_VERSION,
  TenderProject,
} from '../types/domain';
import {
  buildDefaultDocuments,
  buildDefaultScopeDescriptions,
  buildDefaultScopes,
} from './catalog';

const SAMPLE_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

describe('validation rules (Phase A v2)', () => {
  it('requires only project name, type, and at least one scope to start a tender', () => {
    assert.equal(
      validateProjectInput({
        name: 'فيلا تجريبية',
        projectType: 'villas',
        activeScopes: ['new_build'],
        vatEnabled: false,
        vatRate: 5,
      }).valid,
      true
    );

    assert.equal(
      validateProjectInput({
        name: 'فيلا بدون نطاق',
        projectType: 'villas',
        activeScopes: [],
        vatEnabled: false,
        vatRate: 5,
      }).valid,
      false
    );
  });

  it('validates company profile name and alphanumeric code', () => {
    assert.equal(
      validateCompanyProfileInput({
        companyName: 'شركة المدار الهندسية',
        companyCode: 'krv',
        email: 'info@almadar.ae',
      }).valid,
      true
    );
    assert.equal(
      validateCompanyProfileInput({
        companyName: 'شركة',
        companyCode: '!',
        email: '',
      }).valid,
      false
    );
  });

  it('enforces assumptionNote when status is assumed and rejects mismatched unit', () => {
    const missingAssumption = validateBoqItemInput({
      scopeId: 'new_build',
      sectionId: 'earthworks',
      description: 'حفر أساسات',
      measurementType: 'volume',
      unit: 'm3',
      status: 'assumed',
      quantity: 50,
      unitRate: 25,
      assumptionNote: '   ',
    });
    assert.equal(missingAssumption.valid, false);

    const wrongUnit = validateBoqItemInput({
      scopeId: 'new_build',
      sectionId: 'earthworks',
      description: 'حفر أساسات',
      measurementType: 'volume',
      unit: 'm2',
      status: 'measured',
      quantity: 50,
      unitRate: 25,
      assumptionNote: '',
    });
    assert.equal(wrongUnit.valid, false);
  });
});

describe('v2 backup export/import round-trip & v1 migration', () => {
  it('round-trips projects, photos, company profile, logo, and sequence counters intact', () => {
    const profile: CompanyProfile = {
      companyName: 'شركة المدار الهندسية',
      companyCode: 'KRV',
      logoDataUrl: SAMPLE_PNG,
      phone: '+971500000000',
      email: 'info@krv.ae',
      address: 'دبي',
      trn: '100200300',
      updatedAt: '2026-12-25T00:00:00Z',
    };

    const project: TenderProject = {
      id: 'p-1',
      schemaVersion: SCHEMA_VERSION,
      name: 'استكمال وإضافة مبنى',
      reference: 'KRV-2026-003',
      referenceYear: 2026,
      referenceSeq: 3,
      referenceCompanyCode: 'KRV',
      client: 'المالك',
      consultant: 'الاستشاري',
      submissionDate: '2026-12-28',
      inquiryDeadline: '2026-12-26',
      siteVisitDate: '2026-12-25',
      offerValidityDays: '60',
      duration: '12 شهر',
      contractType: 'lump_sum',
      measurementMethod: 'POMI',
      locationFields: {
        emirate: 'دبي',
        area: 'البرشاء',
        basinOrSector: 'Sector 2',
        plotNumber: '412',
      },
      scopes: buildDefaultScopes(['extension', 'completion'], 'commercial'),
      projectType: 'commercial',
      generalAreaSqm: '1200',
      scopeDescriptions: buildDefaultScopeDescriptions(),
      questionAnswers: { utility_capacity_upgrade: 'yes' },
      questionDetails: { utility_capacity_upgrade: { upgrade_electricity: '200 kVA' } },
      documents: buildDefaultDocuments(),
      currency: CURRENCY_CODE,
      vatEnabled: false,
      vatRate: 5,
      items: [],
      createdAt: '2026-12-25T00:00:00Z',
      updatedAt: '2026-12-25T00:00:00Z',
    };

    const photos: ConditionPhoto[] = [
      {
        id: 'ph-1',
        projectId: 'p-1',
        scopeId: 'completion',
        fileName: 'rebar.png',
        caption: 'حديد مكشوف بالسطح',
        dataUrl: SAMPLE_PNG,
        createdAt: '2026-12-25T00:00:00Z',
      },
    ];

    const envelope = buildExportEnvelopeV2({
      companyProfile: profile,
      sequenceCounters: { '2026': 3 },
      projects: [project],
      photos,
    });

    const result = validateImportPayload(JSON.stringify(envelope));
    assert.equal(result.valid, true);
    assert.equal(result.format, 'v2');
    assert.equal(result.projectCount, 1);
    assert.equal(result.photoCount, 1);
    assert.equal(result.hasCompanyProfile, true);
    assert.equal(result.hasLogo, true);
    assert.equal(result.sequenceCounters['2026'], 3);
    assert.equal(result.companyProfile?.logoDataUrl, SAMPLE_PNG);
    assert.equal(result.projects[0].inquiryDeadline, '2026-12-26');
    assert.equal(result.projects[0].siteVisitDate, '2026-12-25');
    assert.equal(result.photos[0].caption, 'حديد مكشوف بالسطح');
  });

  it('migrates v1 export envelopes cleanly into v2 new_build scope', () => {
    const v1Payload = {
      appId: APP_ID,
      schemaVersion: 1,
      exportedAt: '2026-12-20T00:00:00Z',
      projects: [
        {
          id: 'old-1',
          schemaVersion: 1,
          name: 'فيلا قديمة',
          reference: 'ABC-2026-004',
          location: 'دبي',
          projectType: 'villas',
          currency: CURRENCY_CODE,
          vatEnabled: false,
          vatRate: 5,
          sectionConfigs: { earthworks: { sectionId: 'earthworks', applicable: true } },
          questionAnswers: {},
          items: [
            {
              id: 'i1',
              sectionId: 'earthworks',
              code: 'EW-01',
              description: 'حفر',
              measurementType: 'volume',
              unit: 'm3',
              status: 'measured',
              quantity: 100,
              formulaText: '10*10*1',
              unitRate: 20,
              notes: '',
              assumptionNote: '',
              manualOverride: false,
            },
          ],
        },
      ],
    };

    const res = validateImportPayload(JSON.stringify(v1Payload));
    assert.equal(res.valid, true);
    assert.equal(res.format, 'v1_migrated');
    assert.equal(res.projects[0].scopes.new_build.active, true);
    assert.equal(res.projects[0].locationFields.area, 'دبي');
    assert.equal(res.projects[0].items[0].scopeId, 'new_build');
    assert.equal(res.sequenceCounters['2026'], 4);
  });

  it('detects legacy candidate safely without corrupting state', () => {
    const res = validateImportPayload(JSON.stringify({ tenders: [{ title: 'Old' }] }));
    assert.equal(res.valid, false);
    assert.equal(res.format, 'legacy_candidate');
    assert.equal(res.projects.length, 0);
  });
});
