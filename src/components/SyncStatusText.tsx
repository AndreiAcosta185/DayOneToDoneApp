import { CloudCheck, Clock, Smartphone } from 'lucide-react';
import React from 'react';
import type { SyncStatus } from '../types/ojt';

interface SyncStatusTextProps {
  status: SyncStatus;
  compact?: boolean;
}

export const SyncStatusText: React.FC<SyncStatusTextProps> = ({
  status,
  compact = false,
}) => {
  if (status === 'synced_drive') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#22984E] dark:text-[#6FE09A] whitespace-nowrap">
        <CloudCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Synced' : 'Synced to Drive'}</span>
      </span>
    );
  }

  if (status === 'waiting_sync') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C78500] dark:text-[#FFE07A] whitespace-nowrap">
        <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Waiting' : 'Waiting to sync'}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5A6080] dark:text-[#B5BAD6] whitespace-nowrap">
      <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Saved on phone</span>
    </span>
  );
};
