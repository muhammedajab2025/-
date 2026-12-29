import { createPortal } from 'react-dom';
import { BoqItem, CompanyProfile, TenderProject } from '../types/domain';
import {
  SCOPE_LABELS,
  SCOPE_LIST,
  getUnitLabel,
} from '../domain/catalog';
import { getSectionDisplayTitle } from '../domain/trees';
import {
  GENERAL_SITE_BUILDING_ID,
  getBuildingDisplayLabel,
  shouldShowBuildingTabs,
} from '../domain/buildings';
import {
  computeItemLineTotal,
  computeProjectTotals,
  formatCurrency,
  formatNumber,
  resolveItemNotes,
} from '../domain/progress';

interface BoqPrintDocumentProps {
  project: TenderProject;
  companyProfile: CompanyProfile | null;
  viewMode: 'grouped' | 'per_building';
}

export function formatProjectLocation(project: TenderProject): string {
  const lf = project.locationFields;
  if (!lf) return '—';
  const parts = [lf.emirate, lf.area, lf.basinOrSector, lf.plotNumber]
    .map((v) => (v ?? '').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts.join(' - ') : '—';
}

export function renderCompanyContactParts(profile: CompanyProfile | null): Array<{ text: string; ltr: boolean }> {
  if (!profile) return [];
  const parts: Array<{ text: string; ltr: boolean }> = [];
  if (profile.phone?.trim()) parts.push({ text: profile.phone.trim(), ltr: true });
  if (profile.email?.trim()) parts.push({ text: profile.email.trim(), ltr: true });
  if (profile.address?.trim()) parts.push({ text: profile.address.trim(), ltr: false });
  return parts;
}

export function formatCompanyContactLine(profile: CompanyProfile | null): string {
  return renderCompanyContactParts(profile)
    .map((p) => p.text)
    .join(' · ');
}

export function formatDocumentDate(project: TenderProject): string {
  if (project.submissionDate && project.submissionDate.trim()) {
    return project.submissionDate.trim();
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Pure consultant-grade printable BOQ document rendered via portal for PDF export.
 * Excludes: not_started, not_applicable, status colors, buttons, manual tags.
 * Includes: consultant header, measured / assumed / unpriced items, unclipped notes,
 * repeating table header on every page.
 */
export function BoqPrintDocument({
  project,
  companyProfile,
  viewMode,
}: BoqPrintDocumentProps) {
  if (typeof document === 'undefined') return null;

  const activeScopes = SCOPE_LIST.filter((s) => project.scopes[s.id]?.active);
  const activeScopeSet = new Set(activeScopes.map((s) => s.id));
  const exportableItems = project.items.filter(
    (i) =>
      activeScopeSet.has(i.scopeId) &&
      i.status !== 'not_started' &&
      i.status !== 'not_applicable'
  );

  const hasMultipleBuildings = shouldShowBuildingTabs(project);
  const totals = computeProjectTotals(project);
  const contactParts = renderCompanyContactParts(companyProfile);
  const locationText = formatProjectLocation(project);
  const docDate = formatDocumentDate(project);

  const groups: Array<{ key: string; title: string; items: BoqItem[]; subtotal: number }> =
    viewMode === 'per_building' && hasMultipleBuildings
      ? [
          ...(project.buildings ?? []).map((b) => ({ id: b.id, label: b.name })),
          { id: GENERAL_SITE_BUILDING_ID, label: 'الموقع العام' },
        ]
          .map((bg) => {
            const bItems = exportableItems.filter(
              (i) => (i.buildingId || GENERAL_SITE_BUILDING_ID) === bg.id
            );
            const subtotal = bItems.reduce((sum, item) => {
              const line = computeItemLineTotal(item);
              return line === null ? sum : sum + line;
            }, 0);
            return { key: bg.id, title: bg.label, items: bItems, subtotal };
          })
          .filter((g) => g.items.length > 0)
      : activeScopes
          .map((s) => ({
            key: s.id,
            title: SCOPE_LABELS[s.id],
            items: exportableItems.filter((i) => i.scopeId === s.id),
            subtotal: totals.byScope.find((t) => t.scopeId === s.id)?.subtotal ?? 0,
          }))
          .filter((g) => g.items.length > 0);

  return createPortal(
    <div className="boq-print-root" dir="rtl" aria-hidden="true">
      {/* Consultant Document Header */}
      <div className="border-b-2 border-[#1F2328] pb-3 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {companyProfile?.logoDataUrl && (
              <img
                src={companyProfile.logoDataUrl}
                alt=""
                className="h-14 w-14 object-contain shrink-0 border border-[#D9D9D4] p-1"
              />
            )}
            <div className="min-w-0">
              <div className="text-lg font-bold text-[#111111]">
                {companyProfile?.companyName || 'جدول الكميات'}
              </div>
              {contactParts.length > 0 && (
                <div className="text-[10px] text-[#333333] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  {contactParts.map((part, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span aria-hidden="true">·</span>}
                      {part.ltr ? (
                        <span dir="ltr" className="inline-block">
                          {part.text}
                        </span>
                      ) : (
                        <span>{part.text}</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {companyProfile?.trn && (
                <div className="text-[10px] text-[#333333] mt-0.5">
                  الرقم الضريبي: <span dir="ltr" className="inline-block font-mono">{companyProfile.trn}</span>
                </div>
              )}
            </div>
          </div>

          <div className="text-left shrink-0 text-[11px] text-[#111111] space-y-0.5">
            <div className="text-base font-bold">جدول الكميات</div>
            <div>
              الرقم المرجعي:{' '}
              <span dir="ltr" className="inline-block font-mono font-semibold">
                {project.reference || '—'}
              </span>
            </div>
            <div>
              التاريخ:{' '}
              <span dir="ltr" className="inline-block font-mono tabular-nums">
                {docDate}
              </span>
            </div>
          </div>
        </div>

        <table className="w-full mt-3 border border-[#999999] text-[11px] border-collapse">
          <tbody>
            <tr>
              <td className="border border-[#CCCCCC] bg-[#F5F5F5] px-2.5 py-1.5 font-semibold w-[14%]">
                المشروع
              </td>
              <td className="border border-[#CCCCCC] px-2.5 py-1.5 w-[36%]">
                {project.name || '—'}
              </td>
              <td className="border border-[#CCCCCC] bg-[#F5F5F5] px-2.5 py-1.5 font-semibold w-[14%]">
                المالك
              </td>
              <td className="border border-[#CCCCCC] px-2.5 py-1.5 w-[36%]">
                {project.client || '—'}
              </td>
            </tr>
            <tr>
              <td className="border border-[#CCCCCC] bg-[#F5F5F5] px-2.5 py-1.5 font-semibold">
                الاستشاري
              </td>
              <td className="border border-[#CCCCCC] px-2.5 py-1.5">
                {project.consultant || '—'}
              </td>
              <td className="border border-[#CCCCCC] bg-[#F5F5F5] px-2.5 py-1.5 font-semibold">
                الموقع
              </td>
              <td className="border border-[#CCCCCC] px-2.5 py-1.5">{locationText}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Main BOQ Table with Repeating THEAD */}
      <table className="boq-print-table w-full border-collapse text-[10.5px] text-[#111111]">
        <thead>
          <tr className="bg-[#EFEFEF] text-[#111111] font-bold">
            <th className="border border-[#888888] px-2 py-2 text-right w-[10%]">الرمز</th>
            <th className="border border-[#888888] px-2 py-2 text-right w-[13%]">القسم</th>
            {hasMultipleBuildings && (
              <th className="border border-[#888888] px-2 py-2 text-right w-[11%]">المبنى</th>
            )}
            <th className="border border-[#888888] px-2 py-2 text-right">
              الوصف والملاحظات
            </th>
            <th className="border border-[#888888] px-2 py-2 text-center w-[8%]">الوحدة</th>
            <th className="border border-[#888888] px-2 py-2 text-center w-[9%]">الكمية</th>
            <th className="border border-[#888888] px-2 py-2 text-center w-[11%]">السعر</th>
            <th className="border border-[#888888] px-2 py-2 text-center w-[12%]">الإجمالي</th>
          </tr>
        </thead>
        <tbody>
          {groups.length === 0 ? (
            <tr>
              <td
                colSpan={hasMultipleBuildings ? 8 : 7}
                className="border border-[#CCCCCC] px-3 py-6 text-center text-[#555555]"
              >
                لا توجد بنود جاهزة للتصدير.
              </td>
            </tr>
          ) : (
            groups.flatMap((group) => [
              <tr key={`grp-${group.key}`} className="bg-[#F5F5F5] font-bold">
                <td
                  colSpan={hasMultipleBuildings ? 7 : 6}
                  className="border border-[#999999] px-2 py-1.5"
                >
                  {group.title}
                </td>
                <td className="border border-[#999999] px-2 py-1.5 text-center tabular-nums">
                  {formatCurrency(group.subtotal)}
                </td>
              </tr>,
              ...group.items.map((item) => {
                const secTitle = getSectionDisplayTitle(
                  item.scopeId,
                  project.projectType,
                  item.sectionId
                );
                const resolvedNote = resolveItemNotes(item);
                const isUnpriced = item.status === 'unpriced';
                const lineTotal = computeItemLineTotal(item);
                return (
                  <tr key={item.id} className="align-top">
                    <td className="border border-[#BBBBBB] px-2 py-1.5 whitespace-nowrap">
                      {item.code ? (
                        <span dir="ltr" className="inline-block font-mono">
                          {item.code}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="border border-[#BBBBBB] px-2 py-1.5">{secTitle}</td>
                    {hasMultipleBuildings && (
                      <td className="border border-[#BBBBBB] px-2 py-1.5">
                        {getBuildingDisplayLabel(project, item.buildingId)}
                      </td>
                    )}
                    <td className="border border-[#BBBBBB] px-2 py-1.5">
                      <div className="font-semibold text-[#111111]">{item.description}</div>
                      {resolvedNote && (
                        <div className="mt-1 whitespace-pre-wrap break-words text-[9.5px] text-[#333333] leading-relaxed">
                          {resolvedNote}
                        </div>
                      )}
                    </td>
                    <td className="border border-[#BBBBBB] px-2 py-1.5 text-center whitespace-nowrap">
                      {getUnitLabel(item.unit)}
                    </td>
                    <td className="border border-[#BBBBBB] px-2 py-1.5 text-center tabular-nums whitespace-nowrap">
                      {item.quantity === null || (isUnpriced && !(item.unit === 'ls' && item.quantity === 1))
                        ? '—'
                        : formatNumber(item.quantity, 2)}
                    </td>
                    <td className="border border-[#BBBBBB] px-2 py-1.5 text-center tabular-nums whitespace-nowrap">
                      {isUnpriced || item.unitRate === null
                        ? '—'
                        : formatNumber(item.unitRate, 2)}
                    </td>
                    <td className="border border-[#BBBBBB] px-2 py-1.5 text-center tabular-nums whitespace-nowrap font-medium">
                      {isUnpriced
                        ? 'غير مسعّر'
                        : lineTotal === null
                        ? '—'
                        : formatCurrency(lineTotal)}
                    </td>
                  </tr>
                );
              }),
            ])
          )}
        </tbody>
      </table>

      {/* Totals Summary */}
      <div className="mt-4 flex justify-end boq-print-totals">
        <table className="w-[280px] border-collapse text-[11px] text-[#111111]">
          <tbody>
            <tr>
              <td className="border border-[#999999] bg-[#F5F5F5] px-3 py-1.5 font-semibold">
                المجموع الفرعي
              </td>
              <td className="border border-[#999999] px-3 py-1.5 text-left tabular-nums">
                {formatCurrency(totals.subtotal)}
              </td>
            </tr>
            {project.vatEnabled && (
              <tr>
                <td className="border border-[#999999] bg-[#F5F5F5] px-3 py-1.5 font-semibold">
                  الضريبة ({project.vatRate}%)
                </td>
                <td className="border border-[#999999] px-3 py-1.5 text-left tabular-nums">
                  {formatCurrency(totals.vatAmount)}
                </td>
              </tr>
            )}
            <tr className="font-bold">
              <td className="border border-[#111111] bg-[#EFEFEF] px-3 py-2">
                الإجمالي الكلي
              </td>
              <td className="border border-[#111111] px-3 py-2 text-left tabular-nums">
                {formatCurrency(totals.grandTotal)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>,
    document.body
  );
}
