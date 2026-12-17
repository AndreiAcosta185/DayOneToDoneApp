export type ThemeMode = 'system' | 'light' | 'dark';

export type TaskStatus = 'Completed' | 'Ongoing';

export type SyncStatus = 'saved_phone' | 'synced_drive' | 'waiting_sync';

export interface ActivityRow {
  id: string;
  project: string;
  task: string;
  status: TaskStatus;
  remarks: string;
}

export interface DailyEntry {
  date: string; // YYYY-MM-DD
  timeIn: string; // HH:mm
  timeOut: string; // HH:mm or ''
  isIncomplete: boolean;
  hoursRendered: number;
  rows: ActivityRow[];
  updatedAt: number;
  syncStatus: SyncStatus;
  darDriveFileId?: string;
  darSyncedAt?: number;
}

export interface ProfileSettings {
  id: 'profile';
  name: string;
  school: string;
  position: string;
  office: string;
  department: string;
  requiredHours: number;
  startDate: string; // YYYY-MM-DD
  workdays: number[]; // 0 = Sun ... 6 = Sat
  defaultTimeIn: string; // HH:mm
  defaultTimeOut: string; // HH:mm
  lunchStart: string; // HH:mm
  lunchEnd: string; // HH:mm
  lunchHours: number;
  holidays: string[]; // YYYY-MM-DD[]
  theme: ThemeMode;
  darFolderId?: string;
  darFolderName?: string;
  dtrFolderId?: string;
  dtrFolderName?: string;
  reduceAnimations?: boolean;
  lastSyncAt?: number | null;
  celebratedMilestones?: number[];
}

export interface TemplateRecord {
  type: 'dar' | 'dtr';
  fileName: string;
  data: ArrayBuffer;
  uploadedAt: number;
}

export interface DtrSyncRecord {
  monthKey: string; // YYYY-MM
  driveFileId?: string;
  fileName: string;
  syncStatus: SyncStatus;
  syncedAt?: number;
}

export interface DriveSyncJob {
  id: string;
  docType: 'dar' | 'dtr';
  key: string; // YYYY-MM-DD for DAR, YYYY-MM for DTR
  folderId: string;
  fileName: string;
  existingFileId?: string;
  createdAt: number;
  lastError?: string;
}

export type AppTab = 'today' | 'journey' | 'timelog' | 'fieldnotes' | 'bag';
