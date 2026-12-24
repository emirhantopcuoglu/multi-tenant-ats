import { vi } from 'vitest';

/* jsdom has no camera or microphone. These stand in for the parts the lobby uses. */
export class FakeTrack {
  readonly id = crypto.randomUUID();
  isStopped = false;
  private readonly endedListeners: (() => void)[] = [];

  readonly kind: 'video' | 'audio';
  readonly deviceId: string;

  constructor(kind: 'video' | 'audio', deviceId: string) {
    this.kind = kind;
    this.deviceId = deviceId;
  }

  stop() {
    this.isStopped = true;
  }

  getSettings() {
    return { deviceId: this.deviceId };
  }

  addEventListener(type: string, listener: () => void) {
    if (type === 'ended') this.endedListeners.push(listener);
  }

  /* What the browser does when the device is unplugged. */
  unplug() {
    this.isStopped = true;
    for (const listener of this.endedListeners) listener();
  }
}

type DeviceConstraint = boolean | { deviceId: { exact?: string; ideal?: string } };
type Constraints = { video?: DeviceConstraint; audio?: DeviceConstraint };

export interface FakeMediaDevices {
  getUserMedia: ReturnType<typeof vi.fn<(constraints: Constraints) => Promise<MediaStream>>>;
  enumerateDevices: ReturnType<typeof vi.fn<() => Promise<MediaDeviceInfo[]>>>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
  /* Every track handed out, in order. */
  opened: FakeTrack[];
  /* Ids that are no longer plugged in. */
  unplugged: Set<string>;
  /* For each request, the tracks that were still running when it was made. */
  runningAtEachCall: FakeTrack[][];
}

function deviceIdOf(constraint: DeviceConstraint, fallback: string, unplugged: Set<string>): string {
  if (typeof constraint !== 'object') return fallback;
  const { exact, ideal } = constraint.deviceId;
  if (exact !== undefined && unplugged.has(exact)) throw new DOMException('', 'OverconstrainedError');
  return exact ?? (ideal !== undefined && !unplugged.has(ideal) ? ideal : fallback);
}

/* By default every request succeeds; `fail` makes requests for a kind reject with a DOMException. */
export function installFakeMediaDevices(fail: Partial<Record<'video' | 'audio', string>> = {}): FakeMediaDevices {
  const opened: FakeTrack[] = [];
  const unplugged = new Set<string>();
  const runningAtEachCall: FakeTrack[][] = [];
  const getUserMedia = vi.fn(async (constraints: Constraints) => {
    runningAtEachCall.push(opened.filter((track) => !track.isStopped));
    for (const kind of ['video', 'audio'] as const) {
      if (constraints[kind] && fail[kind]) throw new DOMException('', fail[kind]);
    }
    const tracks: FakeTrack[] = [];
    if (constraints.video) tracks.push(new FakeTrack('video', deviceIdOf(constraints.video, 'camera-1', unplugged)));
    if (constraints.audio) tracks.push(new FakeTrack('audio', deviceIdOf(constraints.audio, 'mic-1', unplugged)));
    opened.push(...tracks);
    return {
      getTracks: () => tracks,
      getVideoTracks: () => tracks.filter((track) => track.kind === 'video'),
      getAudioTracks: () => tracks.filter((track) => track.kind === 'audio'),
    } as unknown as MediaStream;
  });
  const enumerateDevices = vi.fn(async () =>
    [
      { kind: 'videoinput', deviceId: 'camera-1', label: 'Front camera', groupId: 'a' },
      { kind: 'videoinput', deviceId: 'camera-2', label: 'Back camera', groupId: 'b' },
      { kind: 'audioinput', deviceId: 'mic-1', label: 'Built-in mic', groupId: 'a' },
      { kind: 'audioinput', deviceId: 'mic-2', label: 'Headset mic', groupId: 'c' },
      { kind: 'audiooutput', deviceId: 'speaker-1', label: 'Built-in speaker', groupId: 'a' },
      { kind: 'audiooutput', deviceId: 'speaker-2', label: 'Headset', groupId: 'c' },
    ] as MediaDeviceInfo[],
  );
  const devices: FakeMediaDevices = {
    getUserMedia,
    enumerateDevices,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    opened,
    unplugged,
    runningAtEachCall,
  };
  Object.defineProperty(navigator, 'mediaDevices', { value: devices, configurable: true });
  return devices;
}

export function removeFakeMediaDevices() {
  Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
}
