import {
  enqueueSyncJob,
  getAllEntries,
  getDtrSync,
  getEntry,
  getProfileSettings,
  getSyncQueue,
  getTemplate,
  removeSyncJob,
  saveDtrSync,
  saveEntry,
  saveProfileSettings,
} from '../db/indexedDb';
import type { DriveSyncJob } from '../types/ojt';
import { generateDarDocx, generateDtrDocx } from '../utils/docxExport';
import { clearCachedAccessToken, ensureAccessToken } from './googleAuth';

async function markProfileSynced(): Promise<void> {
  const profile = await getProfileSettings();
  await saveProfileSettings({ ...profile, lastSyncAt: Date.now() });
}

const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export class DriveAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DriveAuthError';
  }
}

async function uploadMultipartNewFile(
  accessToken: string,
  folderId: string,
  fileName: string,
  blob: Blob
): Promise<string> {
  const metadata = {
    name: fileName,
    parents: [folderId],
    mimeType: DOCX_MIME,
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, fileName);

  const res = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (res.status === 401) {
    clearCachedAccessToken();
    throw new DriveAuthError('Google Drive session expired. Please reconnect.');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Drive upload failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

async function updateExistingFileMedia(
  accessToken: string,
  fileId: string,
  fileName: string,
  blob: Blob
): Promise<string | null> {
  const metadata = { name: fileName };
  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', blob, fileName);

  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(
      fileId
    )}?uploadType=multipart&fields=id,name`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: form,
    }
  );

  if (res.status === 401) {
    clearCachedAccessToken();
    throw new DriveAuthError('Google Drive session expired. Please reconnect.');
  }
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Drive update failed (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

async function findExistingFileInFolder(
  accessToken: string,
  folderId: string,
  fileName: string
): Promise<string | undefined> {
  const safeName = fileName.replace(/'/g, "\\'");
  const q = encodeURIComponent(
    `'${folderId}' in parents and name='${safeName}' and trashed=false`
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=1`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) {
    clearCachedAccessToken();
    throw new DriveAuthError('Google Drive session expired. Please reconnect.');
  }
  if (!res.ok) return undefined;
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id;
}

export async function uploadOrUpdateDriveDoc(params: {
  accessToken: string;
  docType: 'dar' | 'dtr';
  folderId: string;
  fileName: string;
  blob: Blob;
  existingFileId?: string;
}): Promise<string> {
  const { accessToken, docType, folderId, fileName, blob, existingFileId } =
    params;

  let targetFileId = existingFileId;
  if (!targetFileId && docType === 'dtr') {
    targetFileId = await findExistingFileInFolder(
      accessToken,
      folderId,
      fileName
    );
  }

  if (targetFileId) {
    const updatedId = await updateExistingFileMedia(
      accessToken,
      targetFileId,
      fileName,
      blob
    );
    if (updatedId) return updatedId;
  }

  return uploadMultipartNewFile(accessToken, folderId, fileName, blob);
}

export async function syncDarDocument(params: {
  date: string;
  folderId: string;
  fileName: string;
  blob: Blob;
  existingFileId?: string;
  accessToken: string | null;
}): Promise<'synced_drive' | 'waiting_sync'> {
  const entry = await getEntry(params.date);
  if (!navigator.onLine || !params.accessToken) {
    const job: DriveSyncJob = {
      id: `dar:${params.date}`,
      docType: 'dar',
      key: params.date,
      folderId: params.folderId,
      fileName: params.fileName,
      existingFileId: params.existingFileId ?? entry?.darDriveFileId,
      createdAt: Date.now(),
    };
    await enqueueSyncJob(job);
    if (entry) {
      await saveEntry({ ...entry, syncStatus: 'waiting_sync' });
    }
    return 'waiting_sync';
  }

  try {
    const fileId = await uploadOrUpdateDriveDoc({
      accessToken: params.accessToken,
      docType: 'dar',
      folderId: params.folderId,
      fileName: params.fileName,
      blob: params.blob,
      existingFileId: params.existingFileId ?? entry?.darDriveFileId,
    });
    if (entry) {
      await saveEntry({
        ...entry,
        syncStatus: 'synced_drive',
        darDriveFileId: fileId,
        darSyncedAt: Date.now(),
      });
    }
    await removeSyncJob(`dar:${params.date}`);
    await markProfileSynced();
    return 'synced_drive';
  } catch (err) {
    if (err instanceof DriveAuthError) {
      throw err;
    }
    const job: DriveSyncJob = {
      id: `dar:${params.date}`,
      docType: 'dar',
      key: params.date,
      folderId: params.folderId,
      fileName: params.fileName,
      existingFileId: params.existingFileId ?? entry?.darDriveFileId,
      createdAt: Date.now(),
      lastError: err instanceof Error ? err.message : 'Upload queued',
    };
    await enqueueSyncJob(job);
    if (entry) {
      await saveEntry({ ...entry, syncStatus: 'waiting_sync' });
    }
    return 'waiting_sync';
  }
}

export async function syncDtrDocument(params: {
  monthKey: string;
  folderId: string;
  fileName: string;
  blob: Blob;
  accessToken: string | null;
}): Promise<'synced_drive' | 'waiting_sync'> {
  const existingRecord = await getDtrSync(params.monthKey);
  if (!navigator.onLine || !params.accessToken) {
    const job: DriveSyncJob = {
      id: `dtr:${params.monthKey}`,
      docType: 'dtr',
      key: params.monthKey,
      folderId: params.folderId,
      fileName: params.fileName,
      existingFileId: existingRecord?.driveFileId,
      createdAt: Date.now(),
    };
    await enqueueSyncJob(job);
    await saveDtrSync({
      monthKey: params.monthKey,
      driveFileId: existingRecord?.driveFileId,
      fileName: params.fileName,
      syncStatus: 'waiting_sync',
      syncedAt: existingRecord?.syncedAt,
    });
    return 'waiting_sync';
  }

  try {
    const fileId = await uploadOrUpdateDriveDoc({
      accessToken: params.accessToken,
      docType: 'dtr',
      folderId: params.folderId,
      fileName: params.fileName,
      blob: params.blob,
      existingFileId: existingRecord?.driveFileId,
    });
    await saveDtrSync({
      monthKey: params.monthKey,
      driveFileId: fileId,
      fileName: params.fileName,
      syncStatus: 'synced_drive',
      syncedAt: Date.now(),
    });
    await removeSyncJob(`dtr:${params.monthKey}`);
    await markProfileSynced();
    return 'synced_drive';
  } catch (err) {
    if (err instanceof DriveAuthError) {
      throw err;
    }
    const job: DriveSyncJob = {
      id: `dtr:${params.monthKey}`,
      docType: 'dtr',
      key: params.monthKey,
      folderId: params.folderId,
      fileName: params.fileName,
      existingFileId: existingRecord?.driveFileId,
      createdAt: Date.now(),
      lastError: err instanceof Error ? err.message : 'Upload queued',
    };
    await enqueueSyncJob(job);
    await saveDtrSync({
      monthKey: params.monthKey,
      driveFileId: existingRecord?.driveFileId,
      fileName: params.fileName,
      syncStatus: 'waiting_sync',
      syncedAt: existingRecord?.syncedAt,
    });
    return 'waiting_sync';
  }
}

export async function processSyncQueue(explicitToken?: string): Promise<{
  processed: number;
  remaining: number;
  needsAuth: boolean;
}> {
  if (!navigator.onLine) {
    const q = await getSyncQueue();
    return { processed: 0, remaining: q.length, needsAuth: false };
  }

  const queue = await getSyncQueue();
  if (queue.length === 0) {
    return { processed: 0, remaining: 0, needsAuth: false };
  }

  const token = explicitToken || (await ensureAccessToken());
  if (!token) {
    return { processed: 0, remaining: queue.length, needsAuth: true };
  }

  const [profile, darTpl, dtrTpl, allEntries] = await Promise.all([
    getProfileSettings(),
    getTemplate('dar'),
    getTemplate('dtr'),
    getAllEntries(),
  ]);

  let processed = 0;

  for (const job of queue) {
    try {
      if (job.docType === 'dar') {
        const entry = allEntries.find((e) => e.date === job.key);
        if (!entry) {
          await removeSyncJob(job.id);
          continue;
        }
        const { blob, fileName } = await generateDarDocx(
          entry,
          profile,
          darTpl?.data
        );
        const fileId = await uploadOrUpdateDriveDoc({
          accessToken: token,
          docType: 'dar',
          folderId: job.folderId,
          fileName,
          blob,
          existingFileId: job.existingFileId ?? entry.darDriveFileId,
        });
        await saveEntry({
          ...entry,
          syncStatus: 'synced_drive',
          darDriveFileId: fileId,
          darSyncedAt: Date.now(),
        });
        await removeSyncJob(job.id);
        processed += 1;
      } else {
        const { blob, fileName } = await generateDtrDocx(
          job.key,
          allEntries,
          profile,
          dtrTpl?.data
        );
        const existingRec = await getDtrSync(job.key);
        const fileId = await uploadOrUpdateDriveDoc({
          accessToken: token,
          docType: 'dtr',
          folderId: job.folderId,
          fileName,
          blob,
          existingFileId: job.existingFileId ?? existingRec?.driveFileId,
        });
        await saveDtrSync({
          monthKey: job.key,
          driveFileId: fileId,
          fileName,
          syncStatus: 'synced_drive',
          syncedAt: Date.now(),
        });
        await removeSyncJob(job.id);
        processed += 1;
      }
    } catch (err) {
      if (err instanceof DriveAuthError) {
        const remainingQueue = await getSyncQueue();
        return {
          processed,
          remaining: remainingQueue.length,
          needsAuth: true,
        };
      }
      // Keep job in queue for next retry
    }
  }

  if (processed > 0) {
    await markProfileSynced();
  }
  const remainingQueue = await getSyncQueue();
  return {
    processed,
    remaining: remainingQueue.length,
    needsAuth: false,
  };
}
