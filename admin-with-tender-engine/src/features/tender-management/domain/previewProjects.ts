import {
  AnswerState,
  BuildingFloor,
  CURRENCY_CODE,
  DEFAULT_VAT_RATE,
  ProjectBuilding,
  ProjectType,
  ReceivedDocument,
  SCHEMA_VERSION,
  ScopeDescriptions,
  ScopeId,
  TenderProject,
  UnitDecisions,
} from '../types/domain';
import {
  buildDefaultDocuments,
  buildDefaultScopeDescriptions,
  buildDefaultScopes,
} from './catalog';

export const PREVIEW_REFERENCE_PREFIX = 'PRV';

function makeDocs(availableIds: ReadonlyArray<string>): ReceivedDocument[] {
  const avail = new Set(availableIds);
  return buildDefaultDocuments().map((d) => ({
    ...d,
    state: avail.has(d.id) ? 'available' : 'unavailable',
  }));
}

function futureDateIso(daysFromNow: number): string {
  const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

function mkFloor(
  id: string,
  order: number,
  floorType: BuildingFloor['floorType'],
  name: string,
  areaSqm: string,
  repeatCount = 1,
  scopeStatus: BuildingFloor['scopeStatus'] = ''
): BuildingFloor {
  return {
    id,
    order,
    floorType,
    name,
    repeatCount,
    areaSqm,
    scopeStatus,
    isCustomName: false,
  };
}

interface PreviewSpec {
  id: string;
  refNumber: number;
  name: string;
  projectType: ProjectType;
  activeScopes: ScopeId[];
  client: string;
  consultant: string;
  submissionDays: number;
  inquiryDays?: number;
  siteVisitDays?: number;
  offerValidityDays: string;
  duration: string;
  contractType: 'lump_sum' | 'remeasurement';
  measurementMethod: string;
  emirate: string;
  area: string;
  basinOrSector: string;
  plotNumber: string;
  generalAreaSqm: string;
  scopeDescriptions: Partial<ScopeDescriptions>;
  buildings: ProjectBuilding[];
  separateUnits?: AnswerState;
  unitDecisions?: Record<string, UnitDecisions>;
  questionAnswers: Record<string, AnswerState>;
  availableDocs: string[];
  vatEnabled?: boolean;
}

/**
 * 8 structured preview tenders covering scopes, building types, multi-building,
 * industrial roof types, repeat floors, and separateUnits decisions.
 * ZERO items, ZERO quantities, ZERO prices.
 * `isPreview: true` and `referenceSeq: 0` remain strictly INTERNAL (never shown in UI).
 */
export function buildPreviewProjects(year: number = new Date().getFullYear()): TenderProject[] {
  const now = new Date().toISOString();

  const specs: PreviewSpec[] = [
    {
      id: 'preview-01-villas-new',
      refNumber: 1,
      name: 'إنشاء فيلا سكنية خاصة',
      projectType: 'villas',
      activeScopes: ['new_build'],
      client: 'شركة النور للتطوير',
      consultant: 'مكتب المدى للاستشارات الهندسية',
      submissionDays: 14,
      inquiryDays: 6,
      siteVisitDays: 4,
      offerValidityDays: '60',
      duration: '14 شهراً',
      contractType: 'lump_sum',
      measurementMethod: 'POMI',
      emirate: 'دبي',
      area: 'البرشاء جنوب',
      basinOrSector: 'القطاع 3',
      plotNumber: '412',
      generalAreaSqm: '780',
      scopeDescriptions: {
        new_build: {
          areaSqm: '780',
          landAreaSqm: '1100',
          buildingsCount: '1',
          floorsCount: '',
          hasBasement: 'yes',
          roofDetails: '',
        },
      },
      buildings: [
        {
          id: 'p1-b1',
          name: 'الفيلا الرئيسية',
          identicalCount: 1,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'yes',
          basementFloorsCount: 1,
          aboveGroundFloorsCount: 3,
          floors: [
            mkFloor('p1-f0', 0, 'basement', 'قبو 1', '180'),
            mkFloor('p1-f1', 1, 'ground', 'أرضي', '280'),
            mkFloor('p1-f2', 2, 'first', 'أول', '240'),
            mkFloor('p1-f3', 3, 'penthouse', 'ملحق سطح', '80'),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'yes',
            roofCanopy: 'no',
          },
        },
      ],
      questionAnswers: {
        demolition: 'no',
        pool: 'yes',
        elevator: 'yes',
        ground_tank: 'yes',
        boundary_wall: 'yes',
        external_works: 'yes',
        utility_connections: 'unknown',
        soil_report: 'yes',
      },
      availableDocs: ['tender_conditions', 'arch_drawings', 'struct_drawings', 'soil_report', 'specifications'],
    },
    {
      id: 'preview-02-res-vertical-ext',
      refNumber: 2,
      name: 'إضافة رأسية لمبنى سكني قائم',
      projectType: 'residential',
      activeScopes: ['extension'],
      client: 'مجموعة الواحة العقارية',
      consultant: 'دار البناء للاستشارات',
      submissionDays: 6,
      inquiryDays: 3,
      siteVisitDays: 2,
      offerValidityDays: '45',
      duration: '10 أشهر',
      contractType: 'remeasurement',
      measurementMethod: 'NRM2',
      emirate: 'أبوظبي',
      area: 'خليفة أ',
      basinOrSector: 'حوض 19',
      plotNumber: '88',
      generalAreaSqm: '1450',
      scopeDescriptions: {
        extension: {
          areaSqm: '1450',
          extensionKind: 'vertical',
          addedAreaSqm: '620',
          existingLoadCapacity: '',
          tieInDetails: '',
          isOccupied: 'yes',
        },
      },
      buildings: [
        {
          id: 'p2-b1',
          name: 'المبنى السكني',
          identicalCount: 1,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 3,
          floors: [
            mkFloor('p2-f1', 0, 'ground', 'أرضي', '480', 1, 'existing'),
            mkFloor('p2-f2', 1, 'typical', 'متكرر', '480', 2, 'existing'),
            mkFloor('p2-f3', 2, 'typical', 'دور الإضافة', '490', 1, 'new'),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'yes',
            roofCanopy: 'unanswered',
          },
        },
      ],
      questionAnswers: {
        demolition: 'yes',
        has_earthworks: 'unknown',
        pool: 'no',
        elevator: 'yes',
        ground_tank: 'no',
        boundary_wall: 'no',
        external_works: 'no',
        utility_connections: 'yes',
        utility_capacity_upgrade: 'yes',
        soil_report: 'unknown',
        isOccupied: 'yes',
      },
      availableDocs: ['tender_conditions', 'addenda_rfi', 'arch_drawings', 'permits_approvals'],
    },
    {
      id: 'preview-03-com-completion',
      refNumber: 3,
      name: 'استكمال مبنى تجاري وإداري متوقف',
      projectType: 'commercial',
      activeScopes: ['completion'],
      client: 'شركة المدار للأعمال',
      consultant: 'أفق الهندسة',
      submissionDays: 3,
      offerValidityDays: '90',
      duration: '9 أشهر',
      contractType: 'remeasurement',
      measurementMethod: 'POMI',
      emirate: 'الشارقة',
      area: 'المجاز',
      basinOrSector: 'قطاع 2',
      plotNumber: '205',
      generalAreaSqm: '3200',
      scopeDescriptions: {
        completion: {
          areaSqm: '3200',
          stopStage: 'structure',
          sectionCompletionNotes: '',
          defects: '',
          exposedMaterialsAndRebar: '',
          licenseStatus: 'تحتاج تجديد',
        },
      },
      buildings: [
        {
          id: 'p3-b1',
          name: 'المبنى التجاري',
          identicalCount: 1,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'yes',
          basementFloorsCount: 1,
          aboveGroundFloorsCount: 4,
          floors: [
            mkFloor('p3-f0', 0, 'basement', 'قبو 1', '700'),
            mkFloor('p3-f1', 1, 'ground', 'أرضي', '650'),
            mkFloor('p3-f2', 2, 'upper_parking', 'مواقف علوية 1', '650'),
            mkFloor('p3-f3', 3, 'mezzanine', 'ميزانين', '500'),
            mkFloor('p3-f4', 4, 'typical', 'متكرر', '350', 2),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'unknown',
            roofCanopy: 'no',
          },
        },
      ],
      questionAnswers: {
        demolition: 'no',
        has_earthworks: 'no',
        pool: 'no',
        elevator: 'yes',
        ground_tank: 'unknown',
        boundary_wall: 'yes',
        external_works: 'unanswered',
        utility_connections: 'unanswered',
        soil_report: 'no',
      },
      availableDocs: ['tender_conditions', 'arch_drawings', 'struct_drawings', 'site_photos'],
    },
    {
      id: 'preview-04-wh-maintenance',
      refNumber: 4,
      name: 'صيانة عامة لمستودع صناعي',
      projectType: 'industrial',
      activeScopes: ['maintenance'],
      client: 'اللوجستية المتحدة',
      consultant: 'مكتب الركن الفني',
      submissionDays: 21,
      inquiryDays: 10,
      offerValidityDays: '60',
      duration: '4 أشهر',
      contractType: 'lump_sum',
      measurementMethod: 'CESMM4',
      emirate: 'عجمان',
      area: 'الجرف الصناعية',
      basinOrSector: 'منطقة 2',
      plotNumber: '17',
      generalAreaSqm: '2600',
      scopeDescriptions: {
        maintenance: {
          areaSqm: '2600',
          buildingAge: '14 سنة',
          issues: '',
          coveredSystems: 'عزل، كهرباء، مكافحة حريق، أبواب وواجهات',
          isOccupied: 'yes',
        },
      },
      buildings: [
        {
          id: 'p4-b1',
          name: 'المستودع الرئيسي',
          identicalCount: 1,
          clearHeightM: '9',
          structureType: 'steel',
          roofType: 'metal_panels',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 1,
          floors: [mkFloor('p4-f1', 0, 'ground', 'أرضي', '2600')],
          roof: {
            parapet: 'unanswered',
            roofWaterproofingTiling: 'unanswered',
            roofCanopy: 'unanswered',
          },
        },
      ],
      questionAnswers: {
        demolition: 'yes',
        elevator: 'no',
        ground_tank: 'no',
        boundary_wall: 'no',
        external_works: 'no',
        utility_connections: 'no',
        loading_dock: 'yes',
        utility_capacity_upgrade: 'unknown',
        isOccupied: 'yes',
      },
      availableDocs: ['tender_conditions', 'specifications', 'site_photos'],
    },
    {
      id: 'preview-05-com-fitout',
      refNumber: 5,
      name: 'تجهيز داخلي لمكاتب إدارية',
      projectType: 'commercial',
      activeScopes: ['fitout'],
      client: 'آفاق للاستثمار',
      consultant: 'ستوديو خطوط للتصميم',
      submissionDays: 12,
      siteVisitDays: 5,
      offerValidityDays: '30',
      duration: '3 أشهر',
      contractType: 'lump_sum',
      measurementMethod: 'POMI',
      emirate: 'دبي',
      area: 'الخليج التجاري',
      basinOrSector: 'القطاع 1',
      plotNumber: 'B-104',
      generalAreaSqm: '540',
      scopeDescriptions: {
        fitout: {
          areaSqm: '540',
          floorLevel: 'الدور 11 - مكتب 1104',
          shellCondition: 'على العظم',
          workingHours: '8 مساءً إلى 6 صباحاً',
          landlordApprovals: '',
        },
      },
      buildings: [
        {
          id: 'p5-b1',
          name: 'مكتب 1104',
          identicalCount: 1,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 1,
          floors: [mkFloor('p5-f1', 0, 'typical', 'الدور 11', '540', 1)],
          roof: {
            parapet: 'unanswered',
            roofWaterproofingTiling: 'unanswered',
            roofCanopy: 'unanswered',
          },
        },
      ],
      questionAnswers: {
        demolition: 'no',
        utility_capacity_upgrade: 'yes',
        isOccupied: 'no',
      },
      availableDocs: ['tender_conditions', 'arch_drawings', 'mep_drawings', 'boq_doc'],
    },
    {
      id: 'preview-06-villas-ext-maint',
      refNumber: 6,
      name: 'إضافة أفقية وصيانة عامة لمجمع فلل',
      projectType: 'villas',
      activeScopes: ['extension', 'maintenance'],
      client: 'مجمع الياسمين السكني',
      consultant: 'المعيار للاستشارات',
      submissionDays: 18,
      inquiryDays: 8,
      offerValidityDays: '60',
      duration: '8 أشهر',
      contractType: 'remeasurement',
      measurementMethod: 'NRM2',
      emirate: 'رأس الخيمة',
      area: 'الظيت الجنوبي',
      basinOrSector: 'حوض 7',
      plotNumber: '311',
      generalAreaSqm: '1900',
      scopeDescriptions: {
        extension: {
          areaSqm: '1900',
          extensionKind: 'horizontal',
          addedAreaSqm: '320',
          existingLoadCapacity: '',
          tieInDetails: '',
          isOccupied: 'yes',
        },
        maintenance: {
          areaSqm: '1900',
          buildingAge: '11 سنة',
          issues: '',
          coveredSystems: 'عزل، سباكة، مباني وتشطيبات، أعمال خارجية',
          isOccupied: 'yes',
        },
      },
      buildings: [
        {
          id: 'p6-b1',
          name: 'نموذج فيلا أ',
          identicalCount: 3,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 2,
          floors: [
            mkFloor('p6-f1', 0, 'ground', 'أرضي', '240', 1, 'work_on_existing'),
            mkFloor('p6-f2', 1, 'first', 'أول', '190', 1, 'existing'),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'yes',
            roofCanopy: 'unknown',
          },
        },
      ],
      separateUnits: 'yes',
      unitDecisions: {
        'p6-b1:u1': { elevator: 'no', pool: 'yes', ground_tank: 'yes' },
        'p6-b1:u2': { elevator: 'no', pool: 'no', ground_tank: 'yes' },
        'p6-b1:u3': { elevator: 'no', pool: 'unknown', ground_tank: 'yes' },
      },
      questionAnswers: {
        demolition: 'yes',
        has_earthworks: 'yes',
        boundary_wall: 'yes',
        external_works: 'yes',
        utility_connections: 'unknown',
        utility_capacity_upgrade: 'unanswered',
        soil_report: 'unanswered',
        isOccupied: 'yes',
      },
      availableDocs: ['tender_conditions', 'arch_drawings', 'mep_drawings', 'permits_approvals', 'site_photos'],
    },
    {
      id: 'preview-07-res-comp-fitout',
      refNumber: 7,
      name: 'استكمال مبنى سكني وتجهيز داخلي',
      projectType: 'residential',
      activeScopes: ['completion', 'fitout'],
      client: 'الرواد للإنشاءات',
      consultant: 'بيان للاستشارات الهندسية',
      submissionDays: 10,
      inquiryDays: 4,
      siteVisitDays: 2,
      offerValidityDays: '60',
      duration: '11 شهراً',
      contractType: 'lump_sum',
      measurementMethod: 'POMI',
      emirate: 'الفجيرة',
      area: 'الفصيل',
      basinOrSector: 'قطاع 5',
      plotNumber: '64',
      generalAreaSqm: '2150',
      scopeDescriptions: {
        completion: {
          areaSqm: '2150',
          stopStage: 'masonry',
          sectionCompletionNotes: '',
          defects: '',
          exposedMaterialsAndRebar: '',
          licenseStatus: 'سارية',
        },
        fitout: {
          areaSqm: '2150',
          floorLevel: '',
          shellCondition: 'نصف مشطب',
          workingHours: '7 صباحاً إلى 6 مساءً',
          landlordApprovals: '',
        },
      },
      buildings: [
        {
          id: 'p7-b1',
          name: 'المبنى السكني',
          identicalCount: 1,
          clearHeightM: '',
          structureType: '',
          roofType: '',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 3,
          floors: [
            mkFloor('p7-f1', 0, 'ground', 'أرضي', '550', 1, 'work_on_existing'),
            mkFloor('p7-f2', 1, 'first', 'أول', '550', 1, 'work_on_existing'),
            mkFloor('p7-f3', 2, 'typical', 'متكرر', '525', 2, 'new'),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'yes',
            roofCanopy: 'no',
          },
        },
      ],
      questionAnswers: {
        demolition: 'unknown',
        has_earthworks: 'no',
        pool: 'no',
        elevator: 'yes',
        ground_tank: 'yes',
        boundary_wall: 'unanswered',
        external_works: 'no',
        utility_connections: 'yes',
        utility_capacity_upgrade: 'no',
        soil_report: 'yes',
        isOccupied: 'no',
      },
      availableDocs: ['tender_conditions', 'addenda_rfi', 'arch_drawings', 'struct_drawings', 'mep_drawings', 'soil_report'],
    },
    {
      id: 'preview-08-wh-new',
      refNumber: 8,
      name: 'إنشاء مستودع صناعي وساحة تحميل',
      projectType: 'industrial',
      activeScopes: ['new_build'],
      client: 'شركة الإمارات للتخزين',
      consultant: 'هندسة الخليج',
      submissionDays: 28,
      inquiryDays: 12,
      siteVisitDays: 7,
      offerValidityDays: '90',
      duration: '12 شهراً',
      contractType: 'lump_sum',
      measurementMethod: 'CESMM4',
      emirate: 'أم القيوين',
      area: 'المنطقة الصناعية الحديثة',
      basinOrSector: 'بلوك 4',
      plotNumber: '902',
      generalAreaSqm: '4500',
      scopeDescriptions: {
        new_build: {
          areaSqm: '4500',
          landAreaSqm: '7200',
          buildingsCount: '2',
          floorsCount: '',
          hasBasement: 'no',
          roofDetails: '',
        },
      },
      buildings: [
        {
          id: 'p8-b1',
          name: 'المستودع الرئيسي',
          identicalCount: 1,
          clearHeightM: '10.5',
          structureType: 'steel',
          roofType: 'metal_panels',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 2,
          floors: [
            mkFloor('p8-b1-f1', 0, 'ground', 'أرضي', '3200'),
            mkFloor('p8-b1-f2', 1, 'mezzanine', 'ميزانين', '600'),
          ],
          roof: {
            parapet: 'unanswered',
            roofWaterproofingTiling: 'unanswered',
            roofCanopy: 'unanswered',
          },
        },
        {
          id: 'p8-b2',
          name: 'مبنى الإدارة',
          identicalCount: 1,
          clearHeightM: '4',
          structureType: 'concrete',
          roofType: 'concrete',
          basement: 'no',
          basementFloorsCount: 0,
          aboveGroundFloorsCount: 2,
          floors: [
            mkFloor('p8-b2-f1', 0, 'ground', 'أرضي', '350'),
            mkFloor('p8-b2-f2', 1, 'first', 'أول', '350'),
          ],
          roof: {
            parapet: 'yes',
            roofWaterproofingTiling: 'yes',
            roofCanopy: 'yes',
          },
        },
      ],
      separateUnits: 'no',
      questionAnswers: {
        demolition: 'no',
        elevator: 'no',
        ground_tank: 'yes',
        boundary_wall: 'yes',
        external_works: 'yes',
        utility_connections: 'yes',
        loading_dock: 'yes',
        soil_report: 'unanswered',
      },
      availableDocs: ['tender_conditions', 'arch_drawings', 'struct_drawings', 'mep_drawings', 'boq_doc', 'specifications', 'permits_approvals'],
    },
  ];

  return specs.map((spec) => {
    const defaultDescs = buildDefaultScopeDescriptions();
    const mergedDescs: ScopeDescriptions = {
      new_build: { ...defaultDescs.new_build, ...(spec.scopeDescriptions.new_build ?? {}) },
      extension: { ...defaultDescs.extension, ...(spec.scopeDescriptions.extension ?? {}) },
      completion: { ...defaultDescs.completion, ...(spec.scopeDescriptions.completion ?? {}) },
      maintenance: { ...defaultDescs.maintenance, ...(spec.scopeDescriptions.maintenance ?? {}) },
      fitout: { ...defaultDescs.fitout, ...(spec.scopeDescriptions.fitout ?? {}) },
    };

    return {
      id: spec.id,
      schemaVersion: SCHEMA_VERSION,
      isPreview: true,
      name: spec.name,
      reference: `${PREVIEW_REFERENCE_PREFIX}-${year}-${String(spec.refNumber).padStart(3, '0')}`,
      referenceYear: year,
      // Explicitly 0 so preview projects NEVER affect sequence counters
      referenceSeq: 0,
      referenceCompanyCode: PREVIEW_REFERENCE_PREFIX,
      client: spec.client,
      consultant: spec.consultant,
      submissionDate: futureDateIso(spec.submissionDays),
      inquiryDeadline: spec.inquiryDays ? futureDateIso(spec.inquiryDays) : '',
      siteVisitDate: spec.siteVisitDays ? futureDateIso(spec.siteVisitDays) : '',
      offerValidityDays: spec.offerValidityDays,
      duration: spec.duration,
      contractType: spec.contractType,
      measurementMethod: spec.measurementMethod,
      locationFields: {
        emirate: spec.emirate,
        area: spec.area,
        basinOrSector: spec.basinOrSector,
        plotNumber: spec.plotNumber,
      },
      scopes: buildDefaultScopes(spec.activeScopes, spec.projectType),
      projectType: spec.projectType,
      generalAreaSqm: spec.generalAreaSqm,
      scopeDescriptions: mergedDescs,
      buildings: spec.buildings,
      separateUnits: spec.separateUnits ?? 'unanswered',
      unitDecisions: spec.unitDecisions ? { ...spec.unitDecisions } : undefined,
      questionAnswers: { ...spec.questionAnswers },
      questionDetails: {},
      documents: makeDocs(spec.availableDocs),
      currency: CURRENCY_CODE,
      vatEnabled: Boolean(spec.vatEnabled),
      vatRate: DEFAULT_VAT_RATE,
      items: [],
      createdAt: now,
      updatedAt: now,
    };
  });
}
