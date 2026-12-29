import { useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Calculator,
  Edit3,
  LayoutGrid,
  List,
  Plus,
  Printer,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatCompactCurrency,
  formatFullCurrency,
  type CountryProfile,
} from '../data/countries';
import {
  BUILDING_SECTOR_LABELS,
  TENDER_STAGES,
  WORK_NATURE_LABELS,
  type AuthorityComplianceItem,
  type BoqItem,
  type BuildingSector,
  type Tender,
  type TenderEvaluation,
  type TenderProfile,
  type TenderStage,
} from '../types/erp';
import type { LetterPreset } from './IdentityAndUsersPanel';

interface TendersPanelProps {
  country: CountryProfile;
  tenders: Tender[];
  boqItems?: BoqItem[];
  tenderEvaluations?: TenderEvaluation[];
  sectorAssignments?: Record<string, BuildingSector>;
  tenderProfiles?: Record<string, TenderProfile>;
  authorityChecklists?: AuthorityComplianceItem[];
  canManageTenders: boolean;
  canPrintTenderLetter: boolean;
  onPrintLetter: (preset: LetterPreset) => void;
  onOpenNewTender: () => void;
  onEditTender: (tender: Tender) => void;
  onOpenBoqWorkspace?: (tender: Tender) => void;
  onAdvanceStage: (tender: Tender, nextStage: TenderStage) => Promise<void>;
  onConvertToProject: (tender: Tender) => Promise<void>;
  onDeleteTender: (id: string) => Promise<void>;
}

const NEXT_STAGE: Record<TenderStage, TenderStage | null> = {
  announced: 'pricing',
  pricing: 'submitted',
  submitted: 'awarded',
  awarded: null,
};

export function TendersPanel({
  country,
  tenders,
  boqItems = [],
  tenderEvaluations = [],
  sectorAssignments = {},
  tenderProfiles = {},
  authorityChecklists = [],
  canManageTenders,
  canPrintTenderLetter,
  onPrintLetter,
  onOpenNewTender,
  onEditTender,
  onOpenBoqWorkspace,
  onAdvanceStage,
  onConvertToProject,
  onDeleteTender,
}: TendersPanelProps) {
  const [viewMode, setViewMode] = useState<'stages' | 'table'>('stages');
  const [stageFilter, setStageFilter] = useState<TenderStage | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const q = searchTerm.trim().toLowerCase();
  const filteredTenders = tenders.filter((t) => {
    const matchesStage = stageFilter === 'all' || t.stage === stageFilter;
    const matchesSearch =
      !q ||
      t.title.toLowerCase().includes(q) ||
      t.client.toLowerCase().includes(q) ||
      t.code.toLowerCase().includes(q);
    return matchesStage && matchesSearch;
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-travertine border border-sand-border text-xs">
        <span className="font-semibold text-pine">
          المرجعية النظامية: {country.tenderAuthority} ({country.tenderPlatform})
        </span>
        <span className="text-ink-mid tabular-nums">
          نسبة الضمان الابتدائي القياسية: {country.defaultBidBondPct}% · الضريبة: {country.vatRate}%
        </span>
      </div>

      {/* 4 Stage Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
        {TENDER_STAGES.map(({ key, label, code }) => {
          const items = tenders.filter((t) => t.stage === key);
          const totalVal = items.reduce((s, t) => s + t.value, 0);
          const hasUrgent = items.some((t) => t.urgent);
          const isSelected = stageFilter === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => setStageFilter(isSelected ? 'all' : key)}
              className={`min-w-0 text-right h-full rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 ${
                isSelected
                  ? 'bg-pine-tint border-pine'
                  : hasUrgent && key === 'pricing'
                    ? 'bg-terracotta-tint border-terracotta'
                    : 'bg-travertine border-sand-border hover:border-pine'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-2">
                <span
                  className={`font-mono text-xs ${
                    hasUrgent && key === 'pricing' ? 'text-terracotta' : 'text-pine'
                  }`}
                >
                  {code}
                </span>
                {hasUrgent && key === 'pricing' && (
                  <span className="text-xs font-semibold text-terracotta">عاجل</span>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <h4 className="font-title text-base font-semibold text-ink-dark">{label}</h4>
                <p
                  className={`font-headline text-2xl font-bold tabular-nums ${
                    hasUrgent && key === 'pricing' ? 'text-terracotta' : 'text-ink-dark'
                  }`}
                >
                  {totalVal > 0 ? formatCompactCurrency(totalVal, country) : `${items.length} كراسات`}
                </p>
                <p className="text-xs text-ink-mid tabular-nums">
                  {items.length} مناقصات مسجلة في هذه المرحلة
                </p>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-sand-soft">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-ink-soft absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="بحث في المناقصات أو الجهات..."
              className="w-full pr-9 pl-3 py-2 rounded-lg bg-travertine border border-sand-border text-sm text-ink-dark placeholder:text-ink-soft"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-travertine border border-sand-border rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('stages')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'stages' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>لوحة المراحل</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'table' ? 'bg-pine text-ivory-card' : 'text-ink-mid hover:text-ink-dark'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>جدول تفصيلي</span>
            </button>
          </div>
        </div>

        {canManageTenders && (
          <button
            type="button"
            onClick={onOpenNewTender}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-terracotta text-ivory-card text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>تسجيل مناقصة جديدة</span>
          </button>
        )}
      </div>

      {viewMode === 'stages' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {TENDER_STAGES.filter((s) => stageFilter === 'all' || s.key === stageFilter).map(
            ({ key, label }) => {
              const stageItems = filteredTenders.filter((t) => t.stage === key);
              return (
                <div
                  key={key}
                  className="bg-travertine border border-sand-border rounded-xl p-4 flex flex-col gap-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-sand-soft">
                    <h5 className="font-title text-sm font-semibold text-ink-dark">{label}</h5>
                    <span className="font-mono text-xs text-ink-soft tabular-nums">
                      {stageItems.length}
                    </span>
                  </div>

                  {stageItems.length === 0 ? (
                    <p className="text-xs text-ink-soft py-4 text-center">لا توجد مناقصات هنا</p>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {stageItems.map((tender) => {
                        const next = NEXT_STAGE[tender.stage];
                        const boqCount = boqItems.filter((b) => b.tenderId === tender.id).length;
                        const evalItem = tenderEvaluations.find((e) => e.tenderId === tender.id);
                        const tenderProfile = tenderProfiles[tender.id];
                        const tenderSector = tenderProfile?.propertyType ?? sectorAssignments[tender.id];
                        const tenderWorkNature = tenderProfile?.workNature;
                        const tenderAuths = authorityChecklists.filter((a) => a.tenderId === tender.id);
                        const authApproved = tenderAuths.filter((a) => a.status === 'approved').length;
                        return (
                          <article
                            key={tender.id}
                            className={`rounded-xl p-4 border flex flex-col gap-3 ${
                              tender.urgent && tender.stage !== 'awarded'
                                ? 'bg-terracotta-tint border-terracotta'
                                : 'bg-ivory-card border-sand-border'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono text-ink-soft">{tender.code}</span>
                              <div className="flex items-center gap-2">
                                {evalItem && (
                                  <span
                                    className={`font-semibold ${
                                      evalItem.recommendation === 'go'
                                        ? 'text-pine'
                                        : evalItem.recommendation === 'caution'
                                          ? 'text-ink-dark'
                                          : 'text-terracotta'
                                    }`}
                                  >
                                    {evalItem.recommendation === 'go'
                                      ? 'جدوى: GO'
                                      : evalItem.recommendation === 'caution'
                                        ? 'بحذر'
                                        : 'NO-GO'}
                                  </span>
                                )}
                                {tender.urgent && tender.stage !== 'awarded' && (
                                  <span className="font-semibold text-terracotta">عاجل</span>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col gap-1">
                              <h6 className="font-title text-sm font-semibold text-ink-dark leading-snug">
                                {tender.title}
                              </h6>
                              <p className="text-xs text-ink-mid">
                                {tender.client}
                                {tenderWorkNature ? ` · ${WORK_NATURE_LABELS[tenderWorkNature]}` : ''}
                                {tenderSector ? ` · ${BUILDING_SECTOR_LABELS[tenderSector]}` : ''}
                                {tenderAuths.length > 0 ? ` · جهات ${authApproved}/${tenderAuths.length}` : ''}
                              </p>
                            </div>

                            <div className="flex items-center justify-between text-xs pt-2 border-t border-sand-soft tabular-nums">
                              <span className="font-semibold text-pine">
                                {formatCompactCurrency(tender.value, country)}
                              </span>
                              <span className="text-ink-soft">إغلاق {tender.deadline}</span>
                            </div>

                            {onOpenBoqWorkspace && (
                              <button
                                type="button"
                                onClick={() => onOpenBoqWorkspace(tender)}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-sand-border bg-travertine text-xs font-semibold text-ink-dark hover:border-pine hover:text-pine transition-colors whitespace-nowrap"
                              >
                                <Calculator className="w-3.5 h-3.5" />
                                <span>حصر وتسعير BOQ ({boqCount} بند)</span>
                              </button>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1">
                              {canManageTenders && next ? (
                                <button
                                  type="button"
                                  onClick={() => void onAdvanceStage(tender, next)}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap"
                                >
                                  <span>ترقية المرحلة</span>
                                  <ArrowLeft className="w-3.5 h-3.5" />
                                </button>
                              ) : canManageTenders && !next ? (
                                <button
                                  type="button"
                                  onClick={() => void onConvertToProject(tender)}
                                  className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover transition-colors whitespace-nowrap"
                                >
                                  <Building2 className="w-3.5 h-3.5" />
                                  <span>تحويل لمشروع</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-ink-soft">عرض حسب الصلاحية</span>
                              )}

                              {canPrintTenderLetter && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onPrintLetter({
                                      type: 'tender_submission',
                                      recipient: `السادة / لجنة فحص العروض — ${tender.client}`,
                                      subject: `تقديم العرض الفني والمالي للمناقصة (${tender.code}): ${tender.title}`,
                                      refNumber: `TND-${country.code}-${tender.code}`,
                                      body: `بالإشارة إلى منافسة "${tender.title}" المطروحة عبر ${country.tenderPlatform} وفق ${country.tenderAuthority}، يسرنا تقديم عرضنا الفني والمالي بقيمة إجمالية (${formatFullCurrency(tender.value, country)}) مرفقاً بالضمان البنكي الابتدائي (${country.defaultBidBondPct}%) البالغ (${formatFullCurrency(tender.bidBond, country)}).\n\nموعد الإغلاق: ${tender.deadline} — تصنيف المنشأة: ${country.contractorGrade}.`,
                                    })
                                  }
                                  aria-label={`طباعة خطاب عطاء ${tender.title}`}
                                  title="إصدار خطاب تقديم عطاء على الترويسة الرسمية"
                                  className="p-1.5 rounded-lg border border-sand-border bg-travertine text-pine hover:border-pine transition-colors"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canManageTenders && tender.stage !== 'awarded' && (
                                <button
                                  type="button"
                                  onClick={() => onEditTender(tender)}
                                  aria-label={`تعديل ${tender.title}`}
                                  className="p-1.5 rounded-lg border border-sand-border bg-travertine text-ink-mid hover:text-pine hover:border-pine transition-colors"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canManageTenders && (
                                <button
                                  type="button"
                                  onClick={() => void onDeleteTender(tender.id)}
                                  aria-label={`حذف ${tender.title}`}
                                  className="p-1.5 rounded-lg border border-sand-border bg-travertine text-ink-mid hover:text-terracotta hover:border-terracotta transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }
          )}
        </div>
      ) : (
        <div className="border border-sand-border rounded-xl bg-travertine overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead>
              <tr className="border-b border-sand-soft text-xs text-ink-soft">
                <th className="py-3 px-4 font-semibold">المناقصة والرمز</th>
                <th className="py-3 px-4 font-semibold">الجهة المالكة</th>
                <th className="py-3 px-4 font-semibold">المرحلة</th>
                <th className="py-3 px-4 font-semibold">القيمة التقديرية</th>
                <th className="py-3 px-4 font-semibold">الضمان الابتدائي</th>
                <th className="py-3 px-4 font-semibold">موعد الإغلاق</th>
                <th className="py-3 px-4 font-semibold">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand-soft">
              {filteredTenders.map((tender) => {
                const stageMeta = TENDER_STAGES.find((s) => s.key === tender.stage);
                const next = NEXT_STAGE[tender.stage];
                return (
                  <tr key={tender.id} className="hover:bg-ivory-card/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-ink-dark">{tender.title}</div>
                      <div className="text-xs text-ink-soft">
                        <span className="font-mono">{tender.code}</span>
                        {tenderProfiles[tender.id]?.workNature
                          ? ` · ${WORK_NATURE_LABELS[tenderProfiles[tender.id].workNature]}`
                          : ''}
                        {(tenderProfiles[tender.id]?.propertyType ?? sectorAssignments[tender.id])
                          ? ` · ${BUILDING_SECTOR_LABELS[(tenderProfiles[tender.id]?.propertyType ?? sectorAssignments[tender.id])!]}`
                          : ''}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-ink-mid">{tender.client}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-pine">
                      {stageMeta?.label}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap">
                      {formatFullCurrency(tender.value, country)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums whitespace-nowrap text-ink-mid">
                      {formatFullCurrency(tender.bidBond, country)}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">
                      <span className={tender.urgent ? 'text-terracotta font-semibold' : 'text-ink-soft'}>
                        {tender.deadline}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {onOpenBoqWorkspace && (
                          <button
                            type="button"
                            onClick={() => onOpenBoqWorkspace(tender)}
                            title="حصر وتسعير BOQ"
                            className="p-1.5 rounded-lg text-pine hover:bg-pine-tint"
                          >
                            <Calculator className="w-4 h-4" />
                          </button>
                        )}
                        {canManageTenders && next ? (
                          <button
                            type="button"
                            onClick={() => void onAdvanceStage(tender, next)}
                            className="px-2.5 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                          >
                            ترقية
                          </button>
                        ) : canManageTenders && !next ? (
                          <button
                            type="button"
                            onClick={() => void onConvertToProject(tender)}
                            className="px-2.5 py-1 rounded-lg bg-pine text-ivory-card text-xs font-semibold hover:bg-pine-hover whitespace-nowrap"
                          >
                            تحويل لمشروع
                          </button>
                        ) : null}
                        {canPrintTenderLetter && (
                          <button
                            type="button"
                            onClick={() =>
                              onPrintLetter({
                                type: 'tender_submission',
                                recipient: `السادة / لجنة فحص العروض — ${tender.client}`,
                                subject: `تقديم العرض الفني والمالي للمناقصة (${tender.code}): ${tender.title}`,
                                refNumber: `TND-${country.code}-${tender.code}`,
                                body: `بالإشارة إلى منافسة "${tender.title}" المطروحة عبر ${country.tenderPlatform} وفق ${country.tenderAuthority}، يسرنا تقديم عرضنا الفني والمالي بقيمة إجمالية (${formatFullCurrency(tender.value, country)}) مرفقاً بالضمان البنكي الابتدائي (${country.defaultBidBondPct}%) البالغ (${formatFullCurrency(tender.bidBond, country)}).\n\nموعد الإغلاق: ${tender.deadline} — تصنيف المنشأة: ${country.contractorGrade}.`,
                              })
                            }
                            aria-label={`طباعة خطاب عطاء ${tender.title}`}
                            className="p-1.5 rounded-lg text-pine hover:bg-pine-tint"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        )}
                        {canManageTenders && tender.stage !== 'awarded' && (
                          <button
                            type="button"
                            onClick={() => onEditTender(tender)}
                            aria-label={`تعديل ${tender.title}`}
                            className="p-1.5 rounded-lg text-ink-soft hover:text-pine"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {canManageTenders && (
                          <button
                            type="button"
                            onClick={() => void onDeleteTender(tender.id)}
                            aria-label={`حذف ${tender.title}`}
                            className="p-1.5 rounded-lg text-ink-soft hover:text-terracotta"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredTenders.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 px-4 text-center text-sm text-ink-mid">
                    لا توجد مناقصات مسجلة مطابقة للبحث.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
