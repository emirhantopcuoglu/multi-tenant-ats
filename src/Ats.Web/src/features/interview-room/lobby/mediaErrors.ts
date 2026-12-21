export type MediaErrorKind = 'denied' | 'notFound' | 'inUse' | 'unknown';

/* getUserMedia rejects with a DOMException whose name says why. Each kind gets its own help text. */
export function mediaErrorKind(error: unknown): MediaErrorKind {
  const name = error instanceof Error || error instanceof DOMException ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'denied';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'notFound';
    case 'NotReadableError':
    case 'AbortError':
      return 'inUse';
    default:
      return 'unknown';
  }
}

/* Browsers leave mediaDevices out on plain http pages other than localhost. */
export function canUseMediaDevices(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function';
}
