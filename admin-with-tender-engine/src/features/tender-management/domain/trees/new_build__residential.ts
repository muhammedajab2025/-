import type { ProjectTreeDefinition } from './types';

export const NEW_BUILD_RESIDENTIAL_TREE: ProjectTreeDefinition = {
  scopeId: 'new_build',
  projectType: 'residential',
  sections: [
    { id: 'site_prep_demolition', scopeId: 'new_build', order: 1, title: 'تجهيز الموقع والهدم', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'earthworks', scopeId: 'new_build', order: 2, title: 'الترابية', description: '', plannedPhase: 'C', subsections: [] },
    { id: 'foundations_structure', scopeId: 'new_build', order: 3, title: 'الأساسات والهيكل', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'masonry_insulation', scopeId: 'new_build', order: 4, title: 'المباني والعزل', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'finishes', scopeId: 'new_build', order: 5, title: 'التشطيبات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'doors_windows_facades', scopeId: 'new_build', order: 6, title: 'الأبواب والنوافذ والواجهات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mep', scopeId: 'new_build', order: 7, title: 'الكهروميكانيك', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'special_equipment', scopeId: 'new_build', order: 8, title: 'التجهيزات الخاصة', description: '', plannedPhase: 'B', subsections: [] },
    { id: 'external_works', scopeId: 'new_build', order: 9, title: 'الأعمال الخارجية', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'connections_handover', scopeId: 'new_build', order: 10, title: 'الربط والتسليم', description: '', plannedPhase: 'D', subsections: [] },
  ],
};
