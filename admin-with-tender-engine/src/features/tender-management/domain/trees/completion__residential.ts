import type { ProjectTreeDefinition } from './types';

export const COMPLETION_RESIDENTIAL_TREE: ProjectTreeDefinition = {
  scopeId: 'completion',
  projectType: 'residential',
  sections: [
    { id: 'cmp_inspection_cleanup', scopeId: 'completion', order: 1, title: 'الفحص والاستلام الميداني وتنظيف الموقع', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_repairs_treatment', scopeId: 'completion', order: 2, title: 'الإصلاحات والمعالجات (العيوب والحديد المكشوف)', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_earthworks', scopeId: 'completion', order: 3, title: 'استكمال الترابية', description: '', plannedPhase: 'C', subsections: [] },
    { id: 'cmp_foundations_structure', scopeId: 'completion', order: 4, title: 'استكمال الأساسات والهيكل', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_masonry_insulation', scopeId: 'completion', order: 5, title: 'استكمال المباني والعزل', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_finishes', scopeId: 'completion', order: 6, title: 'استكمال التشطيبات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_doors_windows_facades', scopeId: 'completion', order: 7, title: 'استكمال الأبواب والنوافذ والواجهات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_mep', scopeId: 'completion', order: 8, title: 'استكمال الكهروميكانيك والاختبارات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'cmp_special_equipment', scopeId: 'completion', order: 9, title: 'استكمال التجهيزات الخاصة', description: '', plannedPhase: 'B', subsections: [] },
    { id: 'cmp_external_handover', scopeId: 'completion', order: 10, title: 'استكمال الأعمال الخارجية والربط والتسليم', description: '', plannedPhase: 'D', subsections: [] },
  ],
};
