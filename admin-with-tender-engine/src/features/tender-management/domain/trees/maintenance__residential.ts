import type { ProjectTreeDefinition } from './types';

export const MAINTENANCE_RESIDENTIAL_TREE: ProjectTreeDefinition = {
  scopeId: 'maintenance',
  projectType: 'residential',
  sections: [
    { id: 'mnt_inspection_safety', scopeId: 'maintenance', order: 1, title: 'المعاينة والتجهيز والحماية والسلامة', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_stripout', scopeId: 'maintenance', order: 2, title: 'الفك والإزالة الجزئية للأجزاء المتضررة', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_structural_repairs', scopeId: 'maintenance', order: 3, title: 'الإصلاحات الإنشائية والخرسانية', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_waterproofing', scopeId: 'maintenance', order: 4, title: 'العزل ومعالجة التسربات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_masonry_finishes', scopeId: 'maintenance', order: 5, title: 'المباني واللياسة والتشطيبات والدهانات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_doors_windows_facades', scopeId: 'maintenance', order: 6, title: 'صيانة الأبواب والنوافذ والواجهات', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_mep', scopeId: 'maintenance', order: 7, title: 'صيانة الكهروميكانيك', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_special_equipment', scopeId: 'maintenance', order: 8, title: 'صيانة التجهيزات الخاصة', description: '', plannedPhase: 'B', subsections: [] },
    { id: 'mnt_external', scopeId: 'maintenance', order: 9, title: 'صيانة الأعمال الخارجية والأسوار', description: '', plannedPhase: 'D', subsections: [] },
    { id: 'mnt_testing_handover', scopeId: 'maintenance', order: 10, title: 'الاختبارات وإعادة التشغيل والتسليم', description: '', plannedPhase: 'D', subsections: [] },
  ],
};
