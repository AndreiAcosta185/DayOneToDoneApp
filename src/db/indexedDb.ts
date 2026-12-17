import type {
  DailyEntry,
  DriveSyncJob,
  DtrSyncRecord,
  ProfileSettings,
  TemplateRecord,
} from '../types/ojt';
import { DEFAULT_PROFILE } from '../utils/ojtMath';

const DB_NAME = 'OJTLogbookDB';
const DB_VERSION = 1;

const STORES = {
  SETTINGS: 'settings',
  ENTRIES: 'entries',
  TEMPLATES: 'templates',
  DTR_SYNC: 'dtrSync',
  SYNC_QUEUE: 'syncQueue',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ENTRIES)) {
        db.createObjectStore(STORES.ENTRIES, { keyPath: 'date' });
      }
      if (!db.objectStoreNames.contains(STORES.TEMPLATES)) {
        db.createObjectStore(STORES.TEMPLATES, { keyPath: 'type' });
      }
      if (!db.objectStoreNames.contains(STORES.DTR_SYNC)) {
        db.createObjectStore(STORES.DTR_SYNC, { keyPath: 'monthKey' });
      }
      if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
        db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function getProfileSettings(): Promise<ProfileSettings> {
  const db = await openDb();
  const tx = db.transaction(STORES.SETTINGS, 'readonly');
  const stored = await reqToPromise<ProfileSettings | undefined>(
    tx.objectStore(STORES.SETTINGS).get('profile')
  );
  if (!stored) return { ...DEFAULT_PROFILE };
  return {
    ...DEFAULT_PROFILE,
    ...stored,
    id: 'profile',
    holidays: Array.isArray(stored.holidays) ? stored.holidays : [...DEFAULT_PROFILE.holidays],
    workdays: Array.isArray(stored.workdays) ? stored.workdays : [...DEFAULT_PROFILE.workdays],
    celebratedMilestones: Array.isArray(stored.celebratedMilestones)
      ? stored.celebratedMilestones
      : [],
    reduceAnimations: Boolean(stored.reduceAnimations),
    lastSyncAt: stored.lastSyncAt ?? null,
  };
}

export async function saveProfileSettings(profile: ProfileSettings): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.SETTINGS, 'readwrite');
  tx.objectStore(STORES.SETTINGS).put({ ...profile, id: 'profile' });
  await txDone(tx);
}

export async function getAllEntries(): Promise<DailyEntry[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.ENTRIES, 'readonly');
  const items = await reqToPromise<DailyEntry[]>(tx.objectStore(STORES.ENTRIES).getAll());
  return items.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getEntry(date: string): Promise<DailyEntry | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORES.ENTRIES, 'readonly');
  return reqToPromise<DailyEntry | undefined>(tx.objectStore(STORES.ENTRIES).get(date));
}

export async function saveEntry(entry: DailyEntry): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.ENTRIES, 'readwrite');
  tx.objectStore(STORES.ENTRIES).put(entry);
  await txDone(tx);
}

export async function deleteEntry(date: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.ENTRIES, 'readwrite');
  tx.objectStore(STORES.ENTRIES).delete(date);
  await txDone(tx);
}

export async function getTemplate(type: 'dar' | 'dtr'): Promise<TemplateRecord | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORES.TEMPLATES, 'readonly');
  return reqToPromise<TemplateRecord | undefined>(tx.objectStore(STORES.TEMPLATES).get(type));
}

export async function saveTemplate(record: TemplateRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.TEMPLATES, 'readwrite');
  tx.objectStore(STORES.TEMPLATES).put(record);
  await txDone(tx);
}

export async function deleteTemplate(type: 'dar' | 'dtr'): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.TEMPLATES, 'readwrite');
  tx.objectStore(STORES.TEMPLATES).delete(type);
  await txDone(tx);
}

export async function getDtrSync(monthKey: string): Promise<DtrSyncRecord | undefined> {
  const db = await openDb();
  const tx = db.transaction(STORES.DTR_SYNC, 'readonly');
  return reqToPromise<DtrSyncRecord | undefined>(tx.objectStore(STORES.DTR_SYNC).get(monthKey));
}

export async function getAllDtrSync(): Promise<DtrSyncRecord[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.DTR_SYNC, 'readonly');
  return reqToPromise<DtrSyncRecord[]>(tx.objectStore(STORES.DTR_SYNC).getAll());
}

export async function saveDtrSync(record: DtrSyncRecord): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.DTR_SYNC, 'readwrite');
  tx.objectStore(STORES.DTR_SYNC).put(record);
  await txDone(tx);
}

export async function getSyncQueue(): Promise<DriveSyncJob[]> {
  const db = await openDb();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readonly');
  const items = await reqToPromise<DriveSyncJob[]>(tx.objectStore(STORES.SYNC_QUEUE).getAll());
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function enqueueSyncJob(job: DriveSyncJob): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  tx.objectStore(STORES.SYNC_QUEUE).put(job);
  await txDone(tx);
}

export async function removeSyncJob(id: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES.SYNC_QUEUE, 'readwrite');
  tx.objectStore(STORES.SYNC_QUEUE).delete(id);
  await txDone(tx);
}

export interface OjtBackupPayload {
  version: 1;
  exportedAt: string;
  profile: ProfileSettings;
  entries: DailyEntry[];
  dtrSync: DtrSyncRecord[];
}

export async function exportBackupJson(): Promise<string> {
  const [profile, entries, dtrSync] = await Promise.all([
    getProfileSettings(),
    getAllEntries(),
    getAllDtrSync(),
  ]);
  const payload: OjtBackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    entries,
    dtrSync,
  };
  return JSON.stringify(payload, null, 2);
}

export async function importBackupJson(
  jsonText: string
): Promise<{ entriesCount: number }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup format is invalid.');
  }

  const data = parsed as Partial<OjtBackupPayload>;
  if (!data.profile || !Array.isArray(data.entries)) {
    throw new Error('Backup is missing profile or entries data.');
  }

  const db = await openDb();
  const tx = db.transaction(
    [STORES.SETTINGS, STORES.ENTRIES, STORES.DTR_SYNC],
    'readwrite'
  );

  tx.objectStore(STORES.SETTINGS).put({
    ...DEFAULT_PROFILE,
    ...data.profile,
    id: 'profile',
  });

  const entryStore = tx.objectStore(STORES.ENTRIES);
  for (const entry of data.entries) {
    if (entry && typeof entry.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.date)) {
      entryStore.put({
        ...entry,
        rows: Array.isArray(entry.rows) && entry.rows.length > 0
          ? entry.rows
          : [{ id: crypto.randomUUID(), project: 'N/a', task: 'N/a', status: 'Completed', remarks: '' }],
        syncStatus: entry.syncStatus ?? 'saved_phone',
      });
    }
  }

  if (Array.isArray(data.dtrSync)) {
    const dtrStore = tx.objectStore(STORES.DTR_SYNC);
    for (const rec of data.dtrSync) {
      if (rec && typeof rec.monthKey === 'string') {
        dtrStore.put(rec);
      }
    }
  }

  await txDone(tx);
  return { entriesCount: data.entries.length };
}
