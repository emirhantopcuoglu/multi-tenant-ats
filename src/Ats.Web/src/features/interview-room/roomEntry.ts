import type { InterviewStatus } from '@/types/enums';
import type { InterviewRoomWindow } from '@/types/interview';

const MS_PER_SECOND = 1_000;
const MS_PER_MINUTE = 60_000;
// Further out than this, an exact opening time reads better than a countdown.
export const COUNTDOWN_WINDOW_MS = 60 * MS_PER_MINUTE;
const COUNTDOWN_TICK_MS = MS_PER_SECOND;
const IDLE_TICK_MS = 30 * MS_PER_SECOND;

export type RoomEntry =
  | { kind: 'phone' }
  | { kind: 'closed' }
  | { kind: 'later'; opensAtUtc: string; token: string }
  | { kind: 'soon'; msUntilOpen: number; token: string }
  | { kind: 'open'; token: string };

/* Boundaries match the server: open from opensAt to closesAt, both included. The server still
   decides; this only picks what the page shows. */
export function roomEntryState(
  room: InterviewRoomWindow | null,
  status: InterviewStatus,
  nowMs: number,
): RoomEntry {
  if (room === null) return { kind: 'phone' };

  const opensAtMs = Date.parse(room.opensAtUtc);
  const closesAtMs = Date.parse(room.closesAtUtc);
  if (status !== 'Scheduled' || nowMs > closesAtMs) return { kind: 'closed' };
  if (nowMs >= opensAtMs) return { kind: 'open', token: room.token };

  const msUntilOpen = opensAtMs - nowMs;
  return msUntilOpen > COUNTDOWN_WINDOW_MS
    ? { kind: 'later', opensAtUtc: room.opensAtUtc, token: room.token }
    : { kind: 'soon', msUntilOpen, token: room.token };
}

/* Null when the clock can no longer change what is shown. */
export function refreshDelayMs(entry: RoomEntry): number | null {
  switch (entry.kind) {
    case 'phone':
    case 'closed':
      return null;
    case 'soon':
      return COUNTDOWN_TICK_MS;
    default:
      return IDLE_TICK_MS;
  }
}

/* Rounded up, so the page never says the room opens sooner than it does. */
export function countdownParts(msUntilOpen: number): { value: number; unit: 'minute' | 'second' } {
  return msUntilOpen > MS_PER_MINUTE
    ? { value: Math.ceil(msUntilOpen / MS_PER_MINUTE), unit: 'minute' }
    : { value: Math.max(1, Math.ceil(msUntilOpen / MS_PER_SECOND)), unit: 'second' };
}
