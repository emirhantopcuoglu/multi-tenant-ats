import { AxiosError } from 'axios';

export type CallEnd = 'left' | 'full' | 'notOpen' | 'notFound' | 'unavailable' | 'elsewhere' | 'lost';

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

/* A dropped connection, or a ticket store that was down for a moment, may work on the next try. */
export function isWorthRetrying(errorCode: string | null): boolean {
  return errorCode === null || errorCode === 'interview.room_ticket_unavailable';
}

export function errorCodeOf(error: unknown): string | null {
  if (error instanceof AxiosError) return (error.response?.data as { code?: string } | undefined)?.code ?? null;
  return null;
}
