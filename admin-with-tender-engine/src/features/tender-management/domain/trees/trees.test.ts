import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_PROJECT_TREES,
  PROJECT_TREE_REGISTRY,
  getProjectTree,
  getSectionDefinitionForProject,
  getSectionDisplayTitle,
  getSectionsForProject,
} from './index';
import type { ProjectType, ScopeId } from '../../types/domain';

const ALL_SCOPES: ScopeId[] = [
  'new_build',
  'extension',
  'completion',
  'maintenance',
  'fitout',
];

const ALL_TYPES: ProjectType[] = [
  'villas',
  'residential',
  'commercial',
  'industrial',
];

describe('Independent project trees (20 separate files)', () => {
  it('registers all 20 scope + projectType combinations as independent objects', () => {
    assert.equal(ALL_PROJECT_TREES.length, 20);
    const refs = new Set<object>();
    for (const scopeId of ALL_SCOPES) {
      for (const projectType of ALL_TYPES) {
        const tree = getProjectTree(scopeId, projectType);
        assert.equal(tree.scopeId, scopeId);
        assert.equal(tree.projectType, projectType);
        assert.ok(tree.sections.length > 0);
        assert.equal(refs.has(tree), false, `Tree ${scopeId}:${projectType} must be independent`);
        refs.add(tree);
        assert.equal(PROJECT_TREE_REGISTRY[scopeId][projectType], tree);
      }
    }
  });

  it('matches the exact 11 sections and 96 subsections for new_build + villas with 357 independent items', () => {
    const sections = getSectionsForProject('new_build', 'villas');
    assert.equal(sections.length, 11);

    assert.deepEqual(
      sections.map((s) => s.title),
      [
        'الأعمال التحضيرية',
        'الأعمال الترابية',
        'الأساسات والهيكل الخرساني',
        'العزل',
        'المباني',
        'التشطيبات',
        'الأبواب والنوافذ والواجهات',
        'الأعمال الكهروميكانيكية',
        'التجهيزات الخاصة',
        'الأعمال الخارجية',
        'توصيلات المرافق والتسليم',
      ]
    );

    const expectedSubsections: Record<string, string[]> = {
      'الأعمال التحضيرية': [
        'التجهيز والتعبئة',
        'الخدمات المؤقتة',
        'المساحة والفحوصات',
        'السلامة والحماية',
        'الهدم والإزالة',
        'التأمينات والضمانات والتصاريح',
        'الإدارة والإشراف',
        'المعدات والأعمال المؤقتة',
      ],
      'الأعمال الترابية': [
        'التجهيز والكشط',
        'نزح المياه الجوفية',
        'حماية جوانب الحفر',
        'الحفر',
        'نقل ناتج الحفر',
        'الإحلال وتحسين التربة',
        'الردم والدمك',
        'حفريات الأعمال المرتبطة',
      ],
      'الأساسات والهيكل الخرساني': [
        'الأساسات',
        'الأعمدة وحوائط القص',
        'الكمرات والأسقف',
        'السلالم',
        'العناصر الإنشائية المعدنية',
        'العناصر الخرسانية للسطح',
        'العناصر الخرسانية غير الإنشائية والديكورية',
      ],
      'العزل': [
        'عزل الأساسات',
        'عزل جدران القبو',
        'عزل أرضية الدور الأرضي',
        'عزل خزانات المياه',
        'عزل المسابح والعناصر المائية',
        'عزل المناطق الرطبة',
        'عزل السطح المائي والحراري',
        'العزل الصوتي',
      ],
      'المباني': [
        'بلوك تحت منسوب الدور الأرضي',
        'بلوك الأدوار',
        'بلوك السطح',
        'القواطع الخفيفة',
      ],
      'التشطيبات': [
        'اللياسة الداخلية',
        'الدهانات الداخلية',
        'الأسقف المستعارة والديكورات الجبسية',
        'تكسيات الجدران الداخلية',
        'التكسيات الخشبية والديكورية',
        'الأرضيات الداخلية',
        'تكسية السلالم',
        'اللياسة الخارجية',
        'الدهانات الخارجية',
        'التكسيات الخارجية',
        'الزخارف والكرانيش الخارجية',
        'أرضيات الشرفات والأسطح',
      ],
      'الأبواب والنوافذ والواجهات': [
        'الأبواب الخارجية',
        'الأبواب الداخلية',
        'النوافذ',
        'الواجهات الزجاجية والمعدنية',
        'المناور والفتحات السقفية',
        'الدرابزين والحمايات',
        'القواطع الزجاجية والمرايا',
      ],
      'الأعمال الكهروميكانيكية': [
        'السباكة وتغذية المياه',
        'الصرف الصحي وتصريف الأمطار',
        'معالجة المياه وتنقيتها',
        'الأدوات الصحية',
        'الكهرباء والتوزيع',
        'الإنارة',
        'التيار الخفيف',
        'التكييف والتهوية',
        'مكافحة الحريق وإنذاره',
        'التأريض والحماية من الصواعق',
        'تمديدات الغاز',
      ],
      'التجهيزات الخاصة': [
        'المصاعد',
        'المسابح',
        'السبا والساونا وغرف البخار',
        'النوافير والعناصر المائية',
        'خزانات المياه',
        'المطابخ والخزائن',
        'المنزل الذكي',
        'السينما والأنظمة الصوتية',
        'المواقد وأماكن الشواء',
        'المولد الاحتياطي',
        'الطاقة الشمسية',
        'الشفط المركزي',
        'الستائر الكهربائية',
      ],
      'الأعمال الخارجية': [
        'السور',
        'البوابات',
        'الصرف والخدمات الخارجية',
        'الأرصفة والممرات والمواقف',
        'المظلات والبرجولات',
        'الحدائق والزراعة',
        'شبكة الري',
        'الإنارة الخارجية',
        'الملاعب ومناطق الألعاب',
        'مرافق المجمع',
      ],
      'توصيلات المرافق والتسليم': [
        'توصيلات الكهرباء والمحول',
        'توصيلات المياه',
        'توصيلات الصرف الصحي',
        'توصيلات الاتصالات',
        'توصيلات الغاز',
        'الاختبارات والتشغيل',
        'التنظيف النهائي',
        'وثائق التسليم وشهادة الإنجاز',
      ],
    };

    let totalSubsections = 0;
    let totalItems = 0;
    for (const sec of sections) {
      assert.deepEqual(
        sec.subsections.map((sub) => sub.title),
        expectedSubsections[sec.title],
        `Mismatch in subsections for ${sec.title}`
      );
      totalSubsections += sec.subsections.length;
      for (const sub of sec.subsections) {
        assert.ok(sub.itemIds.length > 0, `Subsection ${sub.title} must have items`);
        totalItems += sub.itemIds.length;
      }
    }
    assert.equal(totalSubsections, 96);
    assert.equal(totalItems, 357);

    const finishes = getSectionDefinitionForProject('new_build', 'villas', 'finishes');
    assert.ok(finishes);
    assert.equal(finishes.subsections.filter((s) => s.group === 'داخلية').length, 7);
    assert.equal(finishes.subsections.filter((s) => s.group === 'خارجية').length, 5);
  });

  it('keeps other 19 combinations intact with independent section arrays', () => {
    assert.equal(getSectionsForProject('new_build', 'industrial').length, 10);
    assert.equal(getSectionsForProject('new_build', 'residential').length, 10);
    assert.equal(getSectionsForProject('new_build', 'commercial').length, 10);
    assert.equal(getSectionsForProject('extension', 'villas').length, 11);
    assert.equal(getSectionsForProject('completion', 'villas').length, 10);
    assert.equal(getSectionsForProject('maintenance', 'villas').length, 10);
    assert.equal(getSectionsForProject('fitout', 'villas').length, 10);

    // Non-destructive legacy fallback label for old saved masonry_insulation items in villas
    assert.equal(
      getSectionDisplayTitle('new_build', 'villas', 'masonry_insulation'),
      'المباني والعزل'
    );
    assert.equal(getSectionDisplayTitle('new_build', 'villas', 'waterproofing'), 'العزل');
    assert.equal(getSectionDisplayTitle('new_build', 'villas', 'masonry'), 'المباني');
  });
});
