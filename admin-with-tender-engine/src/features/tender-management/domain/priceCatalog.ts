import type {
  MarketPriceResource,
  ProjectMarkups,
  TenderProject,
} from '../types/domain';
import { roundMoney } from './progress';

export const RESOURCE_ID_LARGE_TRUCK = 'res_large_truck';
export const RESOURCE_ID_SMALL_TRUCK = 'res_small_truck';
export const RESOURCE_ID_CRANE = 'res_crane';
export const RESOURCE_ID_SITE_LEVELING = 'res_site_leveling';
export const RESOURCE_ID_FACILITY_BASE = 'res_facility_base';
export const RESOURCE_ID_WORKER = 'res_worker';

export const STALE_PRICE_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_PROJECT_MARKUPS: ProjectMarkups = {
  indirectPercent: 0,
  riskPercent: 0,
  profitPercent: 0,
};

/**
 * Starter market price catalog resources — all start with NO price (null).
 * No preset quantities or prices are invented.
 */
export function buildDefaultMarketPriceCatalog(): MarketPriceResource[] {
  return [
    {
      id: RESOURCE_ID_LARGE_TRUCK,
      name: 'شاحنة كبيرة',
      unit: 'نقلة',
      kind: 'transport',
      price: null,
      supplier: '',
      updatedAt: null,
      includesCrane: false,
      isDefault: true,
    },
    {
      id: RESOURCE_ID_SMALL_TRUCK,
      name: 'شاحنة صغيرة',
      unit: 'نقلة',
      kind: 'transport',
      price: null,
      supplier: '',
      updatedAt: null,
      includesCrane: false,
      isDefault: true,
    },
    {
      id: RESOURCE_ID_CRANE,
      name: 'كرين',
      unit: 'ساعة',
      kind: 'crane',
      price: null,
      supplier: '',
      updatedAt: null,
      minHours: null,
      isDefault: true,
    },
    {
      id: RESOURCE_ID_SITE_LEVELING,
      name: 'تمهيد الموقع',
      unit: 'م²',
      kind: 'leveling',
      price: null,
      supplier: '',
      updatedAt: null,
      isDefault: true,
    },
    {
      id: RESOURCE_ID_FACILITY_BASE,
      name: 'قاعدة تجهيزات',
      unit: 'عدد',
      kind: 'base',
      price: null,
      supplier: '',
      updatedAt: null,
      isDefault: true,
    },
    {
      id: RESOURCE_ID_WORKER,
      name: 'عامل',
      unit: 'يومية',
      kind: 'labor',
      price: null,
      supplier: '',
      updatedAt: null,
      isDefault: true,
    },
  ];
}

/**
 * Ensures the 6 default resources always exist without overwriting any user-edited values.
 */
export function ensureDefaultResources(
  existing: ReadonlyArray<MarketPriceResource> | null | undefined
): MarketPriceResource[] {
  if (!existing || existing.length === 0) {
    return buildDefaultMarketPriceCatalog();
  }
  const byId = new Map(existing.map((r) => [r.id, r]));
  const result = [...existing];
  for (const def of buildDefaultMarketPriceCatalog()) {
    if (!byId.has(def.id)) {
      result.push(def);
    }
  }
  return result;
}

export function getTransportResources(
  catalog: ReadonlyArray<MarketPriceResource>
): MarketPriceResource[] {
  return catalog.filter((r) => r.kind === 'transport');
}

export function getResourceById(
  catalog: ReadonlyArray<MarketPriceResource>,
  id: string
): MarketPriceResource | undefined {
  return catalog.find((r) => r.id === id);
}

/**
 * Returns true if the resource has a price whose update timestamp is older than 30 days.
 */
export function isPriceStale(
  resource: Pick<MarketPriceResource, 'price' | 'updatedAt'>,
  nowMs: number = Date.now()
): boolean {
  if (resource.price === null || !resource.updatedAt) return false;
  const updatedMs = new Date(resource.updatedAt).getTime();
  if (Number.isNaN(updatedMs)) return false;
  return nowMs - updatedMs > STALE_PRICE_DAYS * DAY_MS;
}

export function getEffectiveMarkups(
  project: Pick<TenderProject, 'markups'>
): ProjectMarkups {
  const m = project.markups;
  return {
    indirectPercent:
      m && Number.isFinite(m.indirectPercent) ? Math.max(0, m.indirectPercent) : 0,
    riskPercent:
      m && Number.isFinite(m.riskPercent) ? Math.max(0, m.riskPercent) : 0,
    profitPercent:
      m && Number.isFinite(m.profitPercent) ? Math.max(0, m.profitPercent) : 0,
  };
}

export function getTotalMarkupPercent(markups: ProjectMarkups): number {
  const ind = Number.isFinite(markups.indirectPercent) ? Math.max(0, markups.indirectPercent) : 0;
  const risk = Number.isFinite(markups.riskPercent) ? Math.max(0, markups.riskPercent) : 0;
  const profit = Number.isFinite(markups.profitPercent) ? Math.max(0, markups.profitPercent) : 0;
  return Math.round((ind + risk + profit) * 10000) / 10000;
}

/**
 * Selling price = Direct cost × (1 + (indirect% + risk% + profit%) / 100)
 */
export function computeSellingPrice(
  directCost: number | null,
  markups: ProjectMarkups
): number | null {
  if (directCost === null || !Number.isFinite(directCost)) return null;
  const totalPct = getTotalMarkupPercent(markups);
  return roundMoney(directCost * (1 + totalPct / 100));
}

export function getEffectiveCatalogForProject(
  project: Pick<TenderProject, 'priceFreeze'>,
  globalCatalog: ReadonlyArray<MarketPriceResource>
): ReadonlyArray<MarketPriceResource> {
  if (project.priceFreeze?.frozen && project.priceFreeze.snapshotCatalog.length > 0) {
    return project.priceFreeze.snapshotCatalog;
  }
  return globalCatalog;
}

export function formatShortDateAr(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ar-AE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function cloneCatalogSnapshot(
  catalog: ReadonlyArray<MarketPriceResource>
): MarketPriceResource[] {
  return catalog.map((r) => ({ ...r }));
}
