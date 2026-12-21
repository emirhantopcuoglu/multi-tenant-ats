export type MediaKind = 'video' | 'audio';

const DEVICE_KIND: Record<MediaKind | 'speaker', MediaDeviceKind> = {
  video: 'videoinput',
  audio: 'audioinput',
  speaker: 'audiooutput',
};

export function devicesOfKind(devices: MediaDeviceInfo[], kind: MediaKind | 'speaker'): MediaDeviceInfo[] {
  // Before permission, browsers list devices with empty ids, which can't be picked.
  return devices.filter((device) => device.kind === DEVICE_KIND[kind] && device.deviceId !== '');
}

/* Keeps the chosen device while it is still plugged in; otherwise falls back to the first one. */
export function pickDeviceId(
  devices: MediaDeviceInfo[],
  kind: MediaKind | 'speaker',
  preferredId: string | null,
): string | null {
  const candidates = devicesOfKind(devices, kind);
  if (preferredId !== null && candidates.some((device) => device.deviceId === preferredId)) return preferredId;
  return candidates[0]?.deviceId ?? null;
}
