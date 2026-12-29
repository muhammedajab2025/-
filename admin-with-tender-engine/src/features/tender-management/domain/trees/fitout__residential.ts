import type { ProjectTreeDefinition } from './types';

export const FITOUT_RESIDENTIAL_TREE: ProjectTreeDefinition = {
  scopeId: 'fitout',
  projectType: 'residential',
  sections: [
    { id: 'fit_mobilization_approvals', scopeId: 'fitout', order: 1, title: 'التجهيز والحماية وموافقات المالك/المطور وساعات العمل', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_stripout', scopeId: 'fitout', order: 2, title: 'الإزالة والتعديلات الداخلية', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_partitions_ceilings', scopeId: 'fitout', order: 3, title: 'القواطع الداخلية والأسقف المستعارة', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_finishes', scopeId: 'fitout', order: 4, title: 'الأرضيات والتكسية والتشطيبات والدهانات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_doors_glazing', scopeId: 'fitout', order: 5, title: 'الأبواب الداخلية والواجهات الزجاجية', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_electrical_elv', scopeId: 'fitout', order: 6, title: 'الكهرباء والإنارة والتيار الخفيف', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_plumbing', scopeId: 'fitout', order: 7, title: 'السباكة والصحيات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_hvac_fire', scopeId: 'fitout', order: 8, title: 'التكييف والتهوية ومكافحة الحريق', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'fit_joinery_special', scopeId: 'fitout', order: 9, title: 'النجارة الثابتة والتجهيزات الخاصة', description: '', plannedPhase: 'B', subsections: [] },
    { id: 'fit_testing_handover', scopeId: 'fitout', order: 10, title: 'الفحص والربط مع أنظمة المبنى والتسليم', description: '', plannedPhase: 'D', subsections: [] },
  ],
};
