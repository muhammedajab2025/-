import { Building2, Gavel, HardHat, LayoutDashboard } from 'lucide-react';
import { formatCompactCurrency, type CountryProfile } from '../data/countries';
import type { PillarKey } from '../types/erp';

interface PillarMetrics {
  availableCash: number;
  employeesCount: number;
  activeTendersValue: number;
  projectsCount: number;
  companyTabsCount?: number;
  pendingApprovalsCount?: number;
  earlyWarningsCount?: number;
}

interface PillarDeckProps {
  activePillar: PillarKey;
  onSelectPillar: (pillar: PillarKey) => void;
  metrics: PillarMetrics;
  country: CountryProfile;
  allowedPillars?: PillarKey[];
  canViewFinance?: boolean;
}

export function PillarDeck({
  activePillar,
  onSelectPillar,
  metrics,
  country,
  allowedPillars = ['dashboard', 'company', 'tenders', 'projects'],
  canViewFinance = true,
}: PillarDeckProps) {
  const dashboardBadge =
    metrics.pendingApprovalsCount && metrics.pendingApprovalsCount > 0
      ? `${metrics.pendingApprovalsCount} بانتظار القرار`
      : metrics.earlyWarningsCount && metrics.earlyWarningsCount > 0
        ? `${metrics.earlyWarningsCount} إنذار مبكر`
        : 'مراقبة شاملة';

  const pillars: {
    key: PillarKey;
    index: string;
    title: string;
    subtitle: string;
    primaryMetric: string;
    countBadge: string;
    accentColor: 'pine' | 'terracotta';
    Icon: typeof LayoutDashboard;
  }[] = [
    {
      key: 'dashboard',
      index: '01',
      title: 'لوحة تحكم المالك',
      subtitle: canViewFinance
        ? 'الربحية، الإنذار المبكر، والمحاكي التنفيذي'
        : 'الإنذار المبكر، نبض المواقع، والموافقات',
      primaryMetric: canViewFinance
        ? formatCompactCurrency(metrics.availableCash, country)
        : `${metrics.projectsCount} مشاريع نشطة`,
      countBadge: dashboardBadge,
      accentColor: 'pine',
      Icon: LayoutDashboard,
    },
    {
      key: 'company',
      index: '02',
      title: 'إدارة الشركة',
      subtitle: 'الكوادر، المشتريات، المالية، والأطراف',
      primaryMetric: `${metrics.employeesCount} موظفاً`,
      countBadge: `${metrics.companyTabsCount ?? 8} أقسام`,
      accentColor: 'pine',
      Icon: Building2,
    },
    {
      key: 'tenders',
      index: '03',
      title: 'المناقصات',
      subtitle: 'المطروحة، التسعير، العروض، والترسية',
      primaryMetric: formatCompactCurrency(metrics.activeTendersValue, country),
      countBadge: '4 مراحل',
      accentColor: 'terracotta',
      Icon: Gavel,
    },
    {
      key: 'projects',
      index: '04',
      title: 'المشاريع',
      subtitle: 'التنفيذ، المخططات، المستخلصات، والسلامة',
      primaryMetric: `${metrics.projectsCount} مشاريع`,
      countBadge: '4 أقسام',
      accentColor: 'pine',
      Icon: HardHat,
    },
  ];

  const visiblePillars = pillars.filter((p) => allowedPillars.includes(p.key));
  const colClass =
    visiblePillars.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : visiblePillars.length === 3
        ? 'grid-cols-1 sm:grid-cols-3'
        : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  return (
    <section
      aria-label="الأقسام الرئيسية"
      className={`print:hidden grid ${colClass} gap-4 items-stretch`}
    >
      {visiblePillars.map(({ key, index, title, subtitle, primaryMetric, countBadge, accentColor, Icon }) => {
        const isActive = activePillar === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelectPillar(key)}
            aria-pressed={isActive}
            className={`text-right h-full rounded-3xl p-6 border transition-colors duration-150 flex flex-col justify-between gap-4 cursor-pointer ${
              isActive
                ? 'bg-pine text-ivory-card border-pine'
                : 'bg-ivory-card text-ink-dark border-sand-border hover:border-pine'
            }`}
          >
            <div className="w-full flex items-center justify-between">
              <Icon
                className={`w-6 h-6 shrink-0 ${
                  isActive
                    ? 'text-ivory-card'
                    : accentColor === 'terracotta'
                      ? 'text-terracotta'
                      : 'text-pine'
                }`}
                aria-hidden="true"
              />
              <span
                className={`font-mono text-xs px-2.5 py-1 rounded-full tabular-nums ${
                  isActive
                    ? 'bg-pine-hover text-ivory-card'
                    : accentColor === 'terracotta'
                      ? 'bg-terracotta-tint text-terracotta'
                      : 'bg-sand-soft text-pine'
                }`}
              >
                {index}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <h2 className={`font-headline text-xl font-bold ${isActive ? 'text-ivory-card' : 'text-ink-dark'}`}>
                {title}
              </h2>
              <p className={`text-[13px] leading-5 ${isActive ? 'text-sand-soft' : 'text-ink-mid'}`}>
                {subtitle}
              </p>
            </div>

            <div
              className={`w-full pt-3 border-t flex items-center justify-between gap-2 ${
                isActive ? 'border-pine-hover' : 'border-sand-soft'
              }`}
            >
              <span
                className={`text-[15px] font-semibold tabular-nums whitespace-nowrap ${
                  isActive
                    ? 'text-ivory-card'
                    : accentColor === 'terracotta'
                      ? 'text-terracotta'
                      : 'text-pine'
                }`}
              >
                {primaryMetric}
              </span>
              <span className={`text-xs font-semibold ${isActive ? 'text-sand-soft' : 'text-ink-mid'}`}>
                {countBadge}
              </span>
            </div>
          </button>
        );
      })}
    </section>
  );
}
