import type { ProjectTreeDefinition } from './types';

export const EXTENSION_RESIDENTIAL_TREE: ProjectTreeDefinition = {
  scopeId: 'extension',
  projectType: 'residential',
  sections: [
    { id: 'ext_site_protection', scopeId: 'extension', order: 1, title: 'التجهيز وحماية المبنى القائم', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_inspection_strengthening', scopeId: 'extension', order: 2, title: 'فحص وتدعيم المبنى القائم', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_demolition_tiein', scopeId: 'extension', order: 3, title: 'التكسير والإزالة والتهيئة للربط', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_earthworks', scopeId: 'extension', order: 4, title: 'الترابية', description: '', plannedPhase: 'C', subsections: [] },
    { id: 'ext_foundations_structure', scopeId: 'extension', order: 5, title: 'الأساسات والهيكل والربط الإنشائي', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_masonry_insulation', scopeId: 'extension', order: 6, title: 'المباني والعزل وتداخلاته مع القائم', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_finishes', scopeId: 'extension', order: 7, title: 'التشطيبات وإصلاح مناطق الربط', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_doors_windows_facades', scopeId: 'extension', order: 8, title: 'الأبواب والنوافذ والواجهات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_mep', scopeId: 'extension', order: 9, title: 'الكهروميكانيك والربط بالأنظمة القائمة', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'ext_special_equipment', scopeId: 'extension', order: 10, title: 'التجهيزات الخاصة', description: '', plannedPhase: 'B', subsections: [] },
    { id: 'ext_external_handover', scopeId: 'extension', order: 11, title: 'الأعمال الخارجية والربط والتسليم', description: '', plannedPhase: 'D', subsections: [] },
  ],
};
