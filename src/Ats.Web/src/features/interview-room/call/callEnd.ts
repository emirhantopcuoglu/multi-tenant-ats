import { AxiosError } from 'axios';
import type { RoomRemoval } from './roomHub';

export type CallEnd =
  | 'left'
  | 'full'
  | 'notOpen'
  | 'notFound'
  | 'unavailable'
  | 'elsewhere'
  | 'lost'
  | 'cancelled'
  | 'rescheduled'
  | 'ended'
  | 'removedFromPanel';

const END_BY_CODE: Record<string, CallEnd> = {
  'interview.room_full': 'full',
  'interview.room_not_open': 'notOpen',
  'interview.not_found': 'notFound',
  'interview.room_ticket_unavailable': 'unavailable',
  'interview.room_joined_elsewhere': 'elsewhere',
};

/* A refused ticket carries its code in the response body, a refused connection in the close message.
   Anything without a known code is a dropped connection. */
export function callEndOf(errorCode: string | null): CallEnd {
  return (errorCode !== null && END_BY_CODE[errorCode]) || 'lost';
}

const END_BY_REMOVAL: Record<RoomRemoval, CallEnd> = {
  Cancelled: 'cancelled',
  Rescheduled: 'rescheduled',
  Ended: 'ended',
  RemovedFromPanel: 'removedFromPanel',
};

const REMOVALS = new Set(Object.values(END_BY_REMOVAL));

/* A reason this version doesn't know still ends the call; joining again then says what the server thinks. */
export function callEndOfRemoval(reason: RoomRemoval): CallEnd {
  return END_BY_REMOVAL[reason] ?? 'lost';
}

/* Joining again can't help once the interview itself no longer lets the person in. */
export function canRejoin(end: CallEnd): boolean {
  return !REMOVALS.has(end);
}

/* A dropped connection, or a ticket store that was down for a moment, may work on the next try. */
export function isWorthRetrying(errorCode: string | null): boolean {
  return errorCode === null || errorCode === 'interview.room_ticket_unavailable';
}

export function errorCodeOf(error: unknown): string | null {
  if (error instanceof AxiosError) return (error.response?.data as { code?: string } | undefined)?.code ?? null;
  return null;
}
