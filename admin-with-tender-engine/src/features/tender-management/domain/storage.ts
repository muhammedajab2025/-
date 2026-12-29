import {
  BackupMeta,
  CompanyProfile,
  ConditionPhoto,
  MarketPriceResource,
  ProjectRepository,
  SCHEMA_VERSION,
  SequenceCounters,
  StorageMeta,
  StorageSnapshot,
  TenderProject,
} from '../types/domain';
import { ensureDefaultResources } from './priceCatalog';
import {
  formatReferenceNumber,
  getNextSequenceForYear,
  mergeSequenceCounters,
  sanitizeCompanyCode,
} from './reference';

const DB_NAME = 'boq_tender_ar_db';
const DB_VERSION = 2;
const STORE_PROJECTS = 'projects';
const STORE_META = 'meta';
const STORE_PHOTOS = 'photos';

const META_KEY_PROFILE = 'companyProfile';
const META_KEY_COUNTERS = 'sequenceCounters';
const META_KEY_BACKUP = 'backupMeta';
const META_KEY_SCHEMA = 'schemaVersion';
const META_KEY_PREVIEW_SEEDED = 'previewProjectsSeeded';
const META_KEY_PRICE_CATALOG = 'marketPriceCatalog';

const DEFAULT_BACKUP_META: BackupMeta = {
  lastBackupAt: null,
  lastDataChangeAt: null,
  snoozedUntil: null,
};

export class StorageError extends Error {
  constructor(message: string, public readonly cause?: unknown) {
    super(message);
    this.name = 'StorageError';
  }
}

/**
 * Independent IndexedDB implementation of ProjectRepository (Schema v2).
 * Can be replaced with a remote API repository later without changing UI or domain logic.
 * Never falls back to mock/sample data when an error occurs.
 */
export class IndexedDbProjectRepository implements ProjectRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDatabase(): Promise<IDBDatabase> {
    if (this.dbPromise) {
      return this.dbPromise;
    }

    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      return Promise.reject(
        new StorageError('المتصفح الحالي لا يدعم قاعدة البيانات المحلية (IndexedDB).')
      );
    }

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = window.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (err) {
        this.dbPromise = null;
        reject(new StorageError('تعذّر فتح قاعدة البيانات المحلية.', err));
        return;
      }

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          const store = db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains(STORE_PHOTOS)) {
          const photoStore = db.createObjectStore(STORE_PHOTOS, { keyPath: 'id' });
          photoStore.createIndex('projectId', 'projectId', { unique: false });
        }
        const tx = request.transaction;
        if (tx) {
          tx.objectStore(STORE_META).put({
            key: META_KEY_SCHEMA,
            value: SCHEMA_VERSION,
            updatedAt: new Date().toISOString(),
          });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(
          new StorageError(
            'فشل فتح قاعدة البيانات المحلية. لم يتم استبدال أي بيانات.',
            request.error
          )
        );
      };

      request.onblocked = () => {
        this.dbPromise = null;
        reject(
          new StorageError(
            'قاعدة البيانات المحلية مفتوحة في نافذة أخرى وتمنع التحديث. يرجى إغلاق النوافذ الأخرى وإعادة المحاولة.'
          )
        );
      };
    });

    return this.dbPromise;
  }

  private async readMetaValue<T>(key: string): Promise<T | null> {
    const db = await this.openDatabase();
    return new Promise<T | null>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readonly');
        const req = tx.objectStore(STORE_META).get(key);
        req.onsuccess = () => {
          const row = req.result as { key: string; value: T } | undefined;
          resolve(row ? row.value : null);
        };
        req.onerror = () =>
          reject(new StorageError('تعذّرت قراءة إعدادات قاعدة البيانات المحلية.', req.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء قراءة البيانات الوصفية.', err));
      }
    });
  }

  async loadAll(): Promise<StorageSnapshot> {
    const [projects, photos, companyProfile, rawCounters, rawBackupMeta, marketPriceCatalog] =
      await Promise.all([
        this.listProjects(),
        this.listAllPhotos(),
        this.getCompanyProfile(),
        this.getSequenceCounters(),
        this.getBackupMeta(),
        this.getMarketPriceCatalog(),
      ]);

    // Ensure counters are always at least as high as existing projects
    const sequenceCounters = mergeSequenceCounters(rawCounters, {}, projects);

    return {
      companyProfile,
      sequenceCounters,
      backupMeta: rawBackupMeta,
      marketPriceCatalog,
      projects,
      photos,
    };
  }

  async listProjects(): Promise<TenderProject[]> {
    const db = await this.openDatabase();
    return new Promise<TenderProject[]>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const req = tx.objectStore(STORE_PROJECTS).getAll();

        req.onsuccess = () => {
          const rows = (req.result as TenderProject[]) ?? [];
          rows.sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''));
          resolve(rows);
        };

        req.onerror = () =>
          reject(new StorageError('تعذّرت قراءة المشاريع المحفوظة محلياً.', req.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء قراءة البيانات المحلية.', err));
      }
    });
  }

  async getProject(id: string): Promise<TenderProject | null> {
    const db = await this.openDatabase();
    return new Promise<TenderProject | null>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_PROJECTS, 'readonly');
        const req = tx.objectStore(STORE_PROJECTS).get(id);
        req.onsuccess = () => resolve((req.result as TenderProject) ?? null);
        req.onerror = () =>
          reject(new StorageError('تعذّر تحميل بيانات المشروع المطلوب.', req.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء تحميل المشروع.', err));
      }
    });
  }

  async saveProject(project: TenderProject): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PROJECTS, STORE_META], 'readwrite');
        tx.objectStore(STORE_PROJECTS).put({
          ...project,
          schemaVersion: SCHEMA_VERSION,
        });

        const metaStore = tx.objectStore(STORE_META);
        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(
            new StorageError(
              'فشل حفظ التغييرات في التخزين المحلي. يرجى التحقق من المساحة المتاحة.',
              tx.error
            )
          );
        tx.onabort = () =>
          reject(new StorageError('تم إلغاء عملية الحفظ قبل اكتمالها.', tx.error));
      } catch (err) {
        reject(new StorageError('فشل حفظ المشروع محلياً.', err));
      }
    });
  }

  async deleteProject(id: string): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PROJECTS, STORE_PHOTOS, STORE_META], 'readwrite');
        tx.objectStore(STORE_PROJECTS).delete(id);

        // Delete associated photos without altering sequenceCounters
        const photoStore = tx.objectStore(STORE_PHOTOS);
        const index = photoStore.index('projectId');
        const keysReq = index.getAllKeys(id);
        keysReq.onsuccess = () => {
          for (const key of keysReq.result ?? []) {
            photoStore.delete(key);
          }
        };

        const metaStore = tx.objectStore(STORE_META);
        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حذف المشروع من التخزين المحلي.', tx.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء حذف المشروع.', err));
      }
    });
  }

  async deleteProjectsBatch(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PROJECTS, STORE_PHOTOS, STORE_META], 'readwrite');
        const projectStore = tx.objectStore(STORE_PROJECTS);
        const photoStore = tx.objectStore(STORE_PHOTOS);
        const index = photoStore.index('projectId');

        for (const id of ids) {
          projectStore.delete(id);
          const keysReq = index.getAllKeys(id);
          keysReq.onsuccess = () => {
            for (const key of keysReq.result ?? []) {
              photoStore.delete(key);
            }
          };
        }

        const metaStore = tx.objectStore(STORE_META);
        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حذف المشاريع المحددة من التخزين المحلي.', tx.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء الحذف الجماعي.', err));
      }
    });
  }

  async hasPreviewSeedFlag(): Promise<boolean> {
    const val = await this.readMetaValue<boolean>(META_KEY_PREVIEW_SEEDED);
    return Boolean(val);
  }

  async setPreviewSeedFlag(seeded: boolean): Promise<void> {
    const db = await this.openDatabase();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        tx.objectStore(STORE_META).put({
          key: META_KEY_PREVIEW_SEEDED,
          value: seeded,
          updatedAt: new Date().toISOString(),
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر تحديث حالة مشاريع المعاينة.', tx.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء تحديث حالة مشاريع المعاينة.', err));
      }
    });
  }

  async getCompanyProfile(): Promise<CompanyProfile | null> {
    return this.readMetaValue<CompanyProfile>(META_KEY_PROFILE);
  }

  async saveCompanyProfile(profile: CompanyProfile): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        const metaStore = tx.objectStore(STORE_META);
        metaStore.put({ key: META_KEY_PROFILE, value: profile });

        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حفظ ملف الشركة محلياً.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء حفظ ملف الشركة.', err));
      }
    });
  }

  async getSequenceCounters(): Promise<SequenceCounters> {
    const value = await this.readMetaValue<SequenceCounters>(META_KEY_COUNTERS);
    return value ?? {};
  }

  async reserveNextReference(
    companyCode: string,
    year: number = new Date().getFullYear()
  ): Promise<{
    reference: string;
    year: number;
    seq: number;
    companyCode: string;
    counters: SequenceCounters;
  }> {
    const db = await this.openDatabase();
    const cleanCode = sanitizeCompanyCode(companyCode) || 'PRJ';

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_META, STORE_PROJECTS], 'readwrite');
        const metaStore = tx.objectStore(STORE_META);
        const projectsStore = tx.objectStore(STORE_PROJECTS);

        let storedCounters: SequenceCounters = {};
        let existingProjects: TenderProject[] = [];
        let resultPayload: {
          reference: string;
          year: number;
          seq: number;
          companyCode: string;
          counters: SequenceCounters;
        } | null = null;

        const countersReq = metaStore.get(META_KEY_COUNTERS);
        const projectsReq = projectsStore.getAll();

        const finalizeIfReady = () => {
          if (countersReq.readyState !== 'done' || projectsReq.readyState !== 'done') {
            return;
          }
          storedCounters = countersReq.result?.value ?? {};
          existingProjects = (projectsReq.result as TenderProject[]) ?? [];
          const merged = mergeSequenceCounters(storedCounters, {}, existingProjects);
          const { seq, updatedCounters } = getNextSequenceForYear(merged, year);
          const reference = formatReferenceNumber(cleanCode, year, seq);

          metaStore.put({ key: META_KEY_COUNTERS, value: updatedCounters });
          resultPayload = {
            reference,
            year,
            seq,
            companyCode: cleanCode,
            counters: updatedCounters,
          };
        };

        countersReq.onsuccess = finalizeIfReady;
        projectsReq.onsuccess = finalizeIfReady;

        tx.oncomplete = () => {
          if (resultPayload) {
            resolve(resultPayload);
          } else {
            reject(new StorageError('تعذّر توليد الرقم المرجعي التسلسلي.'));
          }
        };
        tx.onerror = () =>
          reject(new StorageError('فشل تحديث عدّاد التسلسل المرجعي.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء توليد الرقم المرجعي.', err));
      }
    });
  }

  async listPhotosForProject(projectId: string): Promise<ConditionPhoto[]> {
    const db = await this.openDatabase();
    return new Promise<ConditionPhoto[]>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_PHOTOS, 'readonly');
        const index = tx.objectStore(STORE_PHOTOS).index('projectId');
        const req = index.getAll(projectId);
        req.onsuccess = () => {
          const rows = (req.result as ConditionPhoto[]) ?? [];
          rows.sort((a, b) => (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
          resolve(rows);
        };
        req.onerror = () =>
          reject(new StorageError('تعذّرت قراءة صور الحالة للمشروع.', req.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء تحميل صور الحالة.', err));
      }
    });
  }

  async listAllPhotos(): Promise<ConditionPhoto[]> {
    const db = await this.openDatabase();
    return new Promise<ConditionPhoto[]>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_PHOTOS, 'readonly');
        const req = tx.objectStore(STORE_PHOTOS).getAll();
        req.onsuccess = () => resolve((req.result as ConditionPhoto[]) ?? []);
        req.onerror = () =>
          reject(new StorageError('تعذّرت قراءة صور الحالة المحفوظة.', req.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء قراءة جميع الصور.', err));
      }
    });
  }

  async savePhoto(photo: ConditionPhoto): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PHOTOS, STORE_META], 'readwrite');
        tx.objectStore(STORE_PHOTOS).put(photo);

        const metaStore = tx.objectStore(STORE_META);
        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حفظ صورة الحالة في التخزين المحلي.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء حفظ الصورة.', err));
      }
    });
  }

  async deletePhoto(photoId: string): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PHOTOS, STORE_META], 'readwrite');
        tx.objectStore(STORE_PHOTOS).delete(photoId);

        const metaStore = tx.objectStore(STORE_META);
        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حذف صورة الحالة.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء حذف الصورة.', err));
      }
    });
  }

  async getBackupMeta(): Promise<BackupMeta> {
    const value = await this.readMetaValue<BackupMeta>(META_KEY_BACKUP);
    return value ? { ...DEFAULT_BACKUP_META, ...value } : { ...DEFAULT_BACKUP_META };
  }

  async recordBackupExport(exportedAt: string): Promise<BackupMeta> {
    const db = await this.openDatabase();
    return new Promise<BackupMeta>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        const metaStore = tx.objectStore(STORE_META);
        let updated: BackupMeta = {
          lastBackupAt: exportedAt,
          lastDataChangeAt: null,
          snoozedUntil: null,
        };
        const req = metaStore.get(META_KEY_BACKUP);
        req.onsuccess = () => {
          const existing: BackupMeta = req.result?.value ?? { ...DEFAULT_BACKUP_META };
          updated = {
            ...existing,
            lastBackupAt: exportedAt,
            snoozedUntil: null,
          };
          metaStore.put({ key: META_KEY_BACKUP, value: updated });
        };
        tx.oncomplete = () => resolve(updated);
        tx.onerror = () =>
          reject(new StorageError('تعذّر تحديث تاريخ آخر نسخة احتياطية.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء تسجيل النسخة الاحتياطية.', err));
      }
    });
  }

  async snoozeBackupReminder(untilIso: string): Promise<BackupMeta> {
    const db = await this.openDatabase();
    return new Promise<BackupMeta>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        const metaStore = tx.objectStore(STORE_META);
        let updated: BackupMeta = {
          ...DEFAULT_BACKUP_META,
          snoozedUntil: untilIso,
        };
        const req = metaStore.get(META_KEY_BACKUP);
        req.onsuccess = () => {
          const existing: BackupMeta = req.result?.value ?? { ...DEFAULT_BACKUP_META };
          updated = { ...existing, snoozedUntil: untilIso };
          metaStore.put({ key: META_KEY_BACKUP, value: updated });
        };
        tx.oncomplete = () => resolve(updated);
        tx.onerror = () =>
          reject(new StorageError('تعذّر تأجيل تذكير النسخ الاحتياطي.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء تأجيل التذكير.', err));
      }
    });
  }

  async getMarketPriceCatalog(): Promise<MarketPriceResource[]> {
    const stored = await this.readMetaValue<MarketPriceResource[]>(META_KEY_PRICE_CATALOG);
    return ensureDefaultResources(stored);
  }

  async saveMarketPriceCatalog(catalog: MarketPriceResource[]): Promise<void> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_META, 'readwrite');
        const metaStore = tx.objectStore(STORE_META);
        metaStore.put({ key: META_KEY_PRICE_CATALOG, value: catalog });

        const backupReq = metaStore.get(META_KEY_BACKUP);
        backupReq.onsuccess = () => {
          const existing: BackupMeta = backupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          metaStore.put({
            key: META_KEY_BACKUP,
            value: { ...existing, lastDataChangeAt: now },
          });
        };

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر حفظ دليل أسعار السوق محلياً.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء حفظ دليل أسعار السوق.', err));
      }
    });
  }

  async restoreFullBackup(payload: {
    companyProfile: CompanyProfile | null;
    sequenceCounters: SequenceCounters;
    marketPriceCatalog?: MarketPriceResource[] | null;
    projects: TenderProject[];
    photos: ConditionPhoto[];
    mode: 'merge' | 'replace';
  }): Promise<StorageSnapshot> {
    const db = await this.openDatabase();
    const now = new Date().toISOString();

    await new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PROJECTS, STORE_PHOTOS, STORE_META], 'readwrite');
        const projectStore = tx.objectStore(STORE_PROJECTS);
        const photoStore = tx.objectStore(STORE_PHOTOS);
        const metaStore = tx.objectStore(STORE_META);

        const existingCountersReq = metaStore.get(META_KEY_COUNTERS);
        const existingProfileReq = metaStore.get(META_KEY_PROFILE);
        const existingBackupReq = metaStore.get(META_KEY_BACKUP);
        const existingProjectsReq = projectStore.getAll();

        const proceed = () => {
          if (
            existingCountersReq.readyState !== 'done' ||
            existingProfileReq.readyState !== 'done' ||
            existingBackupReq.readyState !== 'done' ||
            existingProjectsReq.readyState !== 'done'
          ) {
            return;
          }

          const currentCounters: SequenceCounters = existingCountersReq.result?.value ?? {};
          const currentProfile: CompanyProfile | null = existingProfileReq.result?.value ?? null;
          const currentBackup: BackupMeta = existingBackupReq.result?.value ?? { ...DEFAULT_BACKUP_META };
          const currentProjects = (existingProjectsReq.result as TenderProject[]) ?? [];

          if (payload.mode === 'replace') {
            projectStore.clear();
            photoStore.clear();
          }

          for (const project of payload.projects) {
            projectStore.put({
              ...project,
              schemaVersion: SCHEMA_VERSION,
            });
          }

          for (const photo of payload.photos) {
            photoStore.put(photo);
          }

          // Monotonic counter merge so deleted or older imported backups never allow ref reuse
          const allProjectsForMax =
            payload.mode === 'replace'
              ? [...currentProjects, ...payload.projects]
              : [...currentProjects, ...payload.projects];
          const mergedCounters = mergeSequenceCounters(
            currentCounters,
            payload.sequenceCounters,
            allProjectsForMax
          );
          metaStore.put({ key: META_KEY_COUNTERS, value: mergedCounters });

          // Restore company profile
          if (payload.mode === 'replace') {
            if (payload.companyProfile) {
              metaStore.put({ key: META_KEY_PROFILE, value: payload.companyProfile });
            } else {
              metaStore.delete(META_KEY_PROFILE);
            }
          } else if (payload.companyProfile || !currentProfile) {
            if (payload.companyProfile) {
              metaStore.put({ key: META_KEY_PROFILE, value: payload.companyProfile });
            }
          }

          // Restore market price catalog
          if (payload.marketPriceCatalog && payload.marketPriceCatalog.length > 0) {
            metaStore.put({
              key: META_KEY_PRICE_CATALOG,
              value: ensureDefaultResources(payload.marketPriceCatalog),
            });
          } else if (payload.mode === 'replace') {
            metaStore.put({
              key: META_KEY_PRICE_CATALOG,
              value: ensureDefaultResources(null),
            });
          }

          metaStore.put({
            key: META_KEY_SCHEMA,
            value: SCHEMA_VERSION,
            updatedAt: now,
          });
          metaStore.put({
            key: META_KEY_BACKUP,
            value: {
              ...currentBackup,
              lastDataChangeAt: now,
            },
          });
        };

        existingCountersReq.onsuccess = proceed;
        existingProfileReq.onsuccess = proceed;
        existingBackupReq.onsuccess = proceed;
        existingProjectsReq.onsuccess = proceed;

        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(
            new StorageError(
              'فشل استيراد النسخة الاحتياطية إلى قاعدة البيانات المحلية.',
              tx.error
            )
          );
        tx.onabort = () =>
          reject(new StorageError('تم إلغاء الاستيراد ولم تتغير البيانات السابقة.', tx.error));
      } catch (err) {
        reject(new StorageError('حدث خطأ أثناء استعادة النسخة الاحتياطية.', err));
      }
    });

    return this.loadAll();
  }

  async clearAllData(): Promise<void> {
    const db = await this.openDatabase();
    return new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction([STORE_PROJECTS, STORE_PHOTOS, STORE_META], 'readwrite');
        tx.objectStore(STORE_PROJECTS).clear();
        tx.objectStore(STORE_PHOTOS).clear();
        tx.objectStore(STORE_META).clear();
        tx.objectStore(STORE_META).put({
          key: META_KEY_SCHEMA,
          value: SCHEMA_VERSION,
          updatedAt: new Date().toISOString(),
        });
        // Prevent auto-re-seeding preview projects right after explicit full wipe
        tx.objectStore(STORE_META).put({
          key: META_KEY_PREVIEW_SEEDED,
          value: true,
          updatedAt: new Date().toISOString(),
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(new StorageError('تعذّر مسح البيانات المحلية.', tx.error));
      } catch (err) {
        reject(new StorageError('خطأ أثناء مسح البيانات المحلية.', err));
      }
    });
  }

  async getMeta(): Promise<StorageMeta> {
    const projects = await this.listProjects();
    return {
      schemaVersion: SCHEMA_VERSION,
      storageType: 'indexeddb',
      projectCount: projects.length,
    };
  }
}

export const defaultProjectRepository: ProjectRepository =
  new IndexedDbProjectRepository();
