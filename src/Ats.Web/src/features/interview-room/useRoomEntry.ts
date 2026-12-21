import { useEffect, useState } from 'react';
import type { InterviewStatus } from '@/types/enums';
import type { InterviewRoomWindow } from '@/types/interview';
import { refreshDelayMs, roomEntryState, type RoomEntry } from './roomEntry';

/* Re-reads the clock every second while counting down, otherwise every 30 seconds. */
export function useRoomEntry(room: InterviewRoomWindow | null, status: InterviewStatus): RoomEntry {
  const [nowMs, setNowMs] = useState(Date.now);
  const entry = roomEntryState(room, status, nowMs);
  const delayMs = refreshDelayMs(entry);

  useEffect(() => {
    if (delayMs === null) return;
    const timer = setTimeout(() => setNowMs(Date.now()), delayMs);
    return () => clearTimeout(timer);
  }, [nowMs, delayMs]);

  return entry;
}
