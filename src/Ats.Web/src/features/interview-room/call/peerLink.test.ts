import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPeerLink,
  ICE_RESTART_DELAY_MS,
  RETRY_EVERY_MS,
  SAMPLE_EVERY_MS,
  UDP_HEAD_START_MS,
  type PeerLinkOptions,
} from './peerLink';
import { FROZEN_SAMPLES } from './frozenPicture';
import { FIRST_PAUSE_MS } from './pictureGuard';

/* Only what the link touches. Descriptions move signalingState the way a browser does. */
class FakeTransceiver {
  direction: RTCRtpTransceiverDirection;
  // What both sides agreed on; the tests set it, as a negotiation would.
  currentDirection: RTCRtpTransceiverDirection | null = null;
  readonly receiver: { track: { kind: string } };
  readonly sender = {
    replaceTrack: vi.fn(async () => undefined),
    getParameters: () => ({ transactionId: 't', encodings: [{ active: true }] }),
    setParameters: vi.fn(async (_parameters: RTCRtpSendParameters): Promise<void> => undefined),
  };

  constructor(kind: string, direction: RTCRtpTransceiverDirection) {
    this.receiver = { track: { kind } };
    this.direction = direction;
  }
}

class FakeDataChannel {
  readyState = 'open';
  readonly send = vi.fn();
  readonly close = vi.fn();
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
}

class FakePeerConnection {
  static last: FakePeerConnection;
  readonly config: RTCConfiguration;
  readonly transceivers: FakeTransceiver[] = [];
  readonly channel = new FakeDataChannel();
  readonly createDataChannel = vi.fn(() => this.channel);
  readonly addIceCandidate = vi.fn(async () => undefined);
  readonly close = vi.fn(() => void (this.signalingState = 'closed'));
  readonly restartIce = vi.fn();
  stats = new Map<string, object>();
  signalingState: RTCSignalingState = 'stable';
  connectionState: RTCPeerConnectionState = 'new';
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  onnegotiationneeded: (() => Promise<void>) | null = null;
  onicecandidate: ((event: { candidate: object | null }) => void) | null = null;
  ontrack: ((event: { track: MediaStreamTrack }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;
  ondatachannel: ((event: { channel: FakeDataChannel }) => void) | null = null;

  constructor(config: RTCConfiguration) {
    this.config = config;
    FakePeerConnection.last = this;
  }

  addTransceiver(kind: string, init: RTCRtpTransceiverInit) {
    this.transceivers.push(new FakeTransceiver(kind, init.direction!));
  }

  getTransceivers() {
    return this.transceivers;
  }

  async getStats() {
    return this.stats;
  }

  finds(priority: number | undefined) {
    this.onicecandidate?.({ candidate: { priority, toJSON: () => candidate } });
  }

  becomes(state: RTCPeerConnectionState) {
    this.connectionState = state;
    this.onconnectionstatechange?.();
  }

  async setLocalDescription() {
    const type = this.signalingState === 'have-remote-offer' ? 'answer' : 'offer';
    this.localDescription = { type, sdp: `local ${type}` };
    this.signalingState = type === 'offer' ? 'have-local-offer' : 'stable';
  }

  async setRemoteDescription(description: { type: string; sdp: string }) {
    if (description.type === 'answer' && this.signalingState !== 'have-local-offer') {
      throw new DOMException('Called in wrong state', 'InvalidStateError');
    }
    this.remoteDescription = description;
    this.signalingState = description.type === 'offer' ? 'have-remote-offer' : 'stable';
    // An offer makes a slot for each of its kinds, receiving only until this side says otherwise.
    if (description.type === 'offer' && this.transceivers.length === 0) {
      this.transceivers.push(new FakeTransceiver('audio', 'recvonly'), new FakeTransceiver('video', 'recvonly'));
    }
  }
}

const camera = { kind: 'video' } as MediaStreamTrack;
const microphone = { kind: 'audio' } as MediaStreamTrack;
const offerWith = (...slots: string[]) => ({
  type: 'offer' as const,
  sdp: slots.map((kind) => `m=${kind} 9 UDP/TLS/RTP/SAVPF 96\r\na=mid:0\r\n`).join(''),
});
const offer = offerWith('audio', 'video');
const answer = { type: 'answer' as const, sdp: 'remote answer' };
const candidate = { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: null };

function options(isPolite: boolean) {
  return {
    iceServers: [{ urls: ['turn:turn.test:3478'], username: 'u', credential: 'c' }],
    isPolite,
    localTracks: { audio: microphone, video: camera },
    sendDescription: vi.fn(async () => undefined),
    sendCandidate: vi.fn(),
    onRemoteStream: vi.fn(),
    onConnectionStateChange: vi.fn(),
    onPicturePauses: vi.fn(),
    onQualityChange: vi.fn(),
    onChatMessage: vi.fn(),
  } satisfies PeerLinkOptions;
}

const lineWith = (targetBitrate: number, roundTripTime: number) =>
  new Map<string, object>([
    ['sent', { type: 'outbound-rtp', kind: 'video', timestamp: 0, targetBitrate }],
    ['report', { type: 'remote-inbound-rtp', kind: 'video', timestamp: 0, fractionLost: 0, roundTripTime }],
  ]);
const goodLine = lineWith(1_200_000, 0.05);
const narrowLine = lineWith(30_000, 0.45);

describe('createPeerLink', () => {
  beforeEach(() => {
    vi.stubGlobal('RTCPeerConnection', FakePeerConnection);
    vi.stubGlobal('MediaStream', class {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('should only ever go through the relay', () => {
    createPeerLink(options(false));

    expect(FakePeerConnection.last.config.iceTransportPolicy).toBe('relay');
  });

  it('should open with an audio and a video slot on the impolite side, sending the chosen devices', async () => {
    createPeerLink(options(false));
    const [audio, video] = FakePeerConnection.last.transceivers;

    await vi.waitFor(() => expect(video.sender.replaceTrack).toHaveBeenCalledWith(camera));
    expect(audio.sender.replaceTrack).toHaveBeenCalledWith(microphone);
    expect([audio.direction, video.direction]).toEqual(['sendrecv', 'sendrecv']);
  });

  it('should answer an offer on the polite side and send its own devices back', async () => {
    const polite = options(true);
    const link = createPeerLink(polite);
    expect(FakePeerConnection.last.transceivers).toEqual([]);

    await link.acceptDescription(offer);

    const [audio, video] = FakePeerConnection.last.transceivers;
    expect([audio.direction, video.direction]).toEqual(['sendrecv', 'sendrecv']);
    expect(video.sender.replaceTrack).toHaveBeenCalledWith(camera);
    expect(polite.sendDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'local answer' });
  });

  // Each slot would get its own copy of the picture to encode.
  it('should refuse an offer that asks for more than one picture', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const polite = options(true);
    const link = createPeerLink(polite);

    await link.acceptDescription(offerWith('audio', 'video', 'video'));

    expect(FakePeerConnection.last.remoteDescription).toBeNull();
    expect(polite.sendDescription).not.toHaveBeenCalled();
  });

  it('should hold a candidate that arrives before its description', async () => {
    const link = createPeerLink(options(true));

    await link.acceptCandidate(candidate);
    expect(FakePeerConnection.last.addIceCandidate).not.toHaveBeenCalled();

    await link.acceptDescription(offer);
    expect(FakePeerConnection.last.addIceCandidate).toHaveBeenCalledWith(candidate);
  });

  describe('with a way to the relay over UDP and over TCP', () => {
    beforeEach(() => void vi.useFakeTimers());
    afterEach(() => void vi.useRealTimers());

    // As Chrome, Firefox and an old browser without the field report it.
    it.each([41_885_439, 92_217_087, undefined])('should offer it at once over UDP (priority %s)', (priority) => {
      const own = options(false);
      createPeerLink(own);

      FakePeerConnection.last.finds(priority);

      expect(own.sendCandidate).toHaveBeenCalledWith(candidate);
    });

    // As Chrome reports TCP and TLS; Firefox gives TCP the second one.
    it.each([25_108_223, 8_331_007])('should give UDP a head start over TCP (priority %s)', (priority) => {
      const own = options(false);
      createPeerLink(own);

      FakePeerConnection.last.finds(priority);
      vi.advanceTimersByTime(UDP_HEAD_START_MS - 1);
      expect(own.sendCandidate).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);

      expect(own.sendCandidate).toHaveBeenCalledWith(candidate);
    });

    it('should offer nothing more once the link is closed', () => {
      const own = options(false);
      const link = createPeerLink(own);
      FakePeerConnection.last.finds(25_108_223);

      link.close();
      vi.advanceTimersByTime(UDP_HEAD_START_MS);

      expect(own.sendCandidate).not.toHaveBeenCalled();
    });
  });

  it('should keep its own offer when the other side offers at the same time', async () => {
    const impolite = options(false);
    const link = createPeerLink(impolite);
    await FakePeerConnection.last.onnegotiationneeded!();
    expect(impolite.sendDescription).toHaveBeenCalledWith({ type: 'offer', sdp: 'local offer' });

    await link.acceptDescription(offer);

    expect(FakePeerConnection.last.remoteDescription).toBeNull();
    expect(impolite.sendDescription).toHaveBeenCalledOnce();
  });

  it('should turn the camera off by swapping the track, without a new offer', async () => {
    const impolite = options(false);
    const link = createPeerLink(impolite);
    const [audio, video] = FakePeerConnection.last.transceivers;
    await vi.waitFor(() => expect(audio.sender.replaceTrack).toHaveBeenCalled());
    audio.sender.replaceTrack.mockClear();

    await link.setLocalTrack('video', null);

    expect(video.sender.replaceTrack).toHaveBeenLastCalledWith(null);
    expect(audio.sender.replaceTrack).not.toHaveBeenCalled();
    expect(FakePeerConnection.last.localDescription).toBeNull();
  });

  it('should keep the picture within its share of the upload, also when the share changes', async () => {
    const limitedTo = (maxBitrate: number) => ({ transactionId: 't', encodings: [{ active: true, maxBitrate }] });
    const link = createPeerLink(options(true));
    // Nothing to limit yet: the first offer brings the slots.
    await link.setPictureLimit(1_200_000);
    await link.acceptDescription(offer);
    const [audio, video] = FakePeerConnection.last.transceivers;
    expect(video.sender.setParameters).toHaveBeenLastCalledWith(limitedTo(1_200_000));

    await link.setPictureLimit(600_000);

    expect(video.sender.setParameters).toHaveBeenLastCalledWith(limitedTo(600_000));
    expect(audio.sender.setParameters).not.toHaveBeenCalled();
  });

  // Several people joining together change the share faster than a browser applies it.
  it('should end up with the newest share when it changes while the last one is still being applied', async () => {
    const link = createPeerLink(options(true));
    await link.acceptDescription(offer);
    const [, video] = FakePeerConnection.last.transceivers;
    let applied = 0;
    let isApplying = false;
    video.sender.setParameters = vi.fn(async ({ encodings }: RTCRtpSendParameters) => {
      if (isApplying) throw new DOMException('Read before the last change was applied', 'InvalidStateError');
      isApplying = true;
      await new Promise((resolve) => setTimeout(resolve));
      isApplying = false;
      applied = encodings[0].maxBitrate!;
    });

    await Promise.all([1_200_000, 600_000, 400_000].map((limit) => link.setPictureLimit(limit)));

    expect(applied).toBe(400_000);
  });

  it('should tell when the other side stopped its picture, and when it is back', async () => {
    const own = options(false);
    const link = createPeerLink(own);
    const [, video] = FakePeerConnection.last.transceivers;

    const told = [];
    for (const agreed of ['sendrecv', 'sendonly', 'sendrecv', 'inactive'] as const) {
      await FakePeerConnection.last.onnegotiationneeded!();
      video.currentDirection = agreed;
      await link.acceptDescription(answer);
      told.push(own.onPicturePauses.mock.lastCall?.[0].isTheirsPaused);
    }

    expect(told).toEqual([false, true, false, true]);
  });

  it('should not hand out a new stream for a picture that comes back, since that would cut the voice', () => {
    const own = options(false);
    createPeerLink(own);

    FakePeerConnection.last.ontrack!({ track: microphone });
    FakePeerConnection.last.ontrack!({ track: camera });
    FakePeerConnection.last.ontrack!({ track: camera });

    expect(own.onRemoteStream).toHaveBeenCalledTimes(2);
  });

  describe('when the line has no room for the picture', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    async function linkOnNarrowLine(own = options(false)) {
      const link = createPeerLink(own);
      FakePeerConnection.last.stats = narrowLine;
      await vi.advanceTimersByTimeAsync(2 * SAMPLE_EVERY_MS);
      return link;
    }

    it('should stop its picture, keep the voice and say so', async () => {
      const own = options(false);
      await linkOnNarrowLine(own);

      const [audio, video] = FakePeerConnection.last.transceivers;
      expect([audio.direction, video.direction]).toEqual(['sendrecv', 'recvonly']);
      expect(own.onPicturePauses).toHaveBeenLastCalledWith({ isOwnPaused: true, isTheirsPaused: false });
    });

    it('should send the picture again later, from the camera in use by then', async () => {
      const own = options(false);
      const link = await linkOnNarrowLine(own);
      const [, video] = FakePeerConnection.last.transceivers;
      const otherCamera = { kind: 'video', id: 'other' } as MediaStreamTrack;
      await link.setLocalTrack('video', otherCamera);
      FakePeerConnection.last.stats = goodLine;

      await vi.advanceTimersByTimeAsync(FIRST_PAUSE_MS);

      expect(video.direction).toBe('sendrecv');
      expect(video.sender.replaceTrack).toHaveBeenLastCalledWith(otherCamera);
      expect(own.onPicturePauses).toHaveBeenLastCalledWith({ isOwnPaused: false, isTheirsPaused: false });
    });

    it('should stay paused through an offer from the other side', async () => {
      const link = await linkOnNarrowLine();

      await link.acceptDescription(offer);

      const [audio, video] = FakePeerConnection.last.transceivers;
      expect([audio.direction, video.direction]).toEqual(['sendrecv', 'recvonly']);
    });

    it('should leave the picture alone while the camera is off', async () => {
      await linkOnNarrowLine({ ...options(false), localTracks: { audio: microphone, video: null } } as never);

      expect(FakePeerConnection.last.transceivers[1].direction).toBe('sendrecv');
    });

    it('should stop watching the line once the link is closed, even with a look under way', async () => {
      const own = options(false);
      const link = createPeerLink(own);
      const { last } = FakePeerConnection;
      last.stats = narrowLine;
      await vi.advanceTimersByTimeAsync(SAMPLE_EVERY_MS);
      let finishLook = () => {};
      last.getStats = vi.fn(
        () => new Promise<Map<string, object>>((resolve) => (finishLook = () => resolve(narrowLine))),
      );
      await vi.advanceTimersByTimeAsync(SAMPLE_EVERY_MS);

      link.close();
      finishLook();
      await vi.advanceTimersByTimeAsync(5 * SAMPLE_EVERY_MS);

      expect(last.getStats).toHaveBeenCalledTimes(1);
      expect(own.onPicturePauses).not.toHaveBeenCalled();
    });
  });

  describe('the chat', () => {
    it('should be opened by the impolite side and only taken by the polite one', () => {
      const [impolite, polite] = [options(false), options(true)];

      createPeerLink(impolite).sendChat('first');
      const opened = FakePeerConnection.last;
      createPeerLink(polite).sendChat('second');
      const taken = FakePeerConnection.last;

      expect(opened.channel.send).toHaveBeenCalledWith('first');
      expect(taken.createDataChannel).not.toHaveBeenCalled();
      taken.ondatachannel!({ channel: taken.channel });
      expect(taken.channel.send).toHaveBeenCalledWith('second');
      taken.channel.onmessage!({ data: 'hello' });
      expect(polite.onChatMessage).toHaveBeenCalledWith('hello');
    });

    it('should fit in an offer next to the voice and the picture', async () => {
      const polite = options(true);
      const link = createPeerLink(polite);

      await link.acceptDescription(offerWith('audio', 'video', 'application'));

      expect(polite.sendDescription).toHaveBeenCalledWith({ type: 'answer', sdp: 'local answer' });
    });
  });

  describe('when the picture of the other side freezes', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    const FROZEN_FOR_MS = FROZEN_SAMPLES * SAMPLE_EVERY_MS;

    async function linkWithFrozenPicture(own = options(true), line = goodLine) {
      const link = createPeerLink(own);
      await link.acceptDescription(offer);
      const { last } = FakePeerConnection;
      let framesReceived = 0;
      last.getStats = async () => {
        framesReceived += 20;
        return new Map([...line, ['theirs', { type: 'inbound-rtp', kind: 'video', framesReceived, framesDecoded: 0 }]]);
      };
      await vi.advanceTimersByTimeAsync(FROZEN_FOR_MS);
      const [audio, video] = last.transceivers;
      const settle = async () => {
        await last.onnegotiationneeded!();
        video.currentDirection = video.direction;
        await link.acceptDescription(answer);
      };
      return { link, audio, video, settle };
    }

    // Only that builds a new decoder; a new picture from the other side goes to the one that is stuck.
    it('should stop receiving it and start again once both sides agreed, without touching the voice', async () => {
      const { audio, video, settle } = await linkWithFrozenPicture();
      expect([audio.direction, video.direction]).toEqual(['sendrecv', 'sendonly']);

      await settle();
      expect([audio.direction, video.direction]).toEqual(['sendrecv', 'sendrecv']);
    });

    it('should also start again when it was the other side that made the offer', async () => {
      const { link, video } = await linkWithFrozenPicture();

      video.currentDirection = 'sendonly';
      await link.acceptDescription(offer);

      expect(video.direction).toBe('sendrecv');
    });

    it('should wait for the agreement when an older answer comes first', async () => {
      const { link, video } = await linkWithFrozenPicture();
      await FakePeerConnection.last.onnegotiationneeded!();

      video.currentDirection = 'sendrecv';
      await link.acceptDescription(answer);

      expect(video.direction).toBe('sendonly');
    });

    it('should not blame the line for the moment it takes', async () => {
      const own = options(true);
      const { settle } = await linkWithFrozenPicture(own);

      await settle();

      expect(own.onPicturePauses).not.toHaveBeenCalledWith({ isOwnPaused: false, isTheirsPaused: true });
    });

    it('should not send its own picture again while that is stopped for the line', async () => {
      const { video, settle } = await linkWithFrozenPicture(options(true), narrowLine);
      expect(video.direction).toBe('inactive');

      await settle();

      expect(video.direction).toBe('recvonly');
    });

    it('should keep a camera chosen in the meantime', async () => {
      const { link, video, settle } = await linkWithFrozenPicture();
      const otherCamera = { kind: 'video' } as MediaStreamTrack;

      await link.setLocalTrack('video', otherCamera);
      await settle();

      expect(video.sender.replaceTrack).toHaveBeenLastCalledWith(otherCamera);
    });
  });

  describe('how good the line is', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    /* The voice as the browser counts it, a second at a time; `missing` is the share it had to make up. */
    function hear(connection: FakePeerConnection) {
      let [played, madeUp] = [0, 0];
      return async (seconds: number, missing: number) => {
        for (let second = 0; second < seconds; second++) {
          played += 48_000;
          madeUp += 48_000 * missing;
          const voice = { type: 'inbound-rtp', kind: 'audio', timestamp: 0 };
          connection.stats = new Map([['voice', { ...voice, totalSamplesReceived: played, concealedSamples: madeUp }]]);
          await vi.advanceTimersByTimeAsync(SAMPLE_EVERY_MS);
        }
      };
    }

    it('should say so once it knows, also with the camera off, and then only when it changes', async () => {
      const own = { ...options(false), localTracks: { audio: microphone, video: null } };
      createPeerLink(own as never);
      const voiceFor = hear(FakePeerConnection.last);

      await voiceFor(5, 0);
      expect(own.onQualityChange).not.toHaveBeenCalled();

      await voiceFor(5, 0);
      expect(own.onQualityChange.mock.calls).toEqual([['good']]);

      await voiceFor(5, 0.5);
      expect(own.onQualityChange).toHaveBeenLastCalledWith('bad');

      await voiceFor(5, 0);
      expect(own.onQualityChange).toHaveBeenLastCalledWith('good');
    });
  });

  describe('when the path to the other side is lost', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    function connectedLink(own = options(false)) {
      const link = createPeerLink(own);
      FakePeerConnection.last.becomes('connected');
      return link;
    }

    it('should give a drop a moment to come back by itself first', () => {
      connectedLink();

      FakePeerConnection.last.becomes('disconnected');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS - 1);
      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);

      expect(FakePeerConnection.last.restartIce).toHaveBeenCalledOnce();
    });

    it('should not look for a new path when the drop came back by itself', () => {
      connectedLink();

      FakePeerConnection.last.becomes('disconnected');
      FakePeerConnection.last.becomes('connected');
      vi.advanceTimersByTime(3 * RETRY_EVERY_MS);

      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
    });

    it('should ask again until there is one, since the relay may be away for longer than one try lasts', () => {
      connectedLink();
      const { last } = FakePeerConnection;

      last.becomes('disconnected');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS + 2 * RETRY_EVERY_MS);
      expect(last.restartIce).toHaveBeenCalledTimes(3);

      last.becomes('connected');
      vi.advanceTimersByTime(3 * RETRY_EVERY_MS);
      expect(last.restartIce).toHaveBeenCalledTimes(3);
    });

    it('should let a try finish before it asks again', () => {
      connectedLink();
      const { last } = FakePeerConnection;
      last.becomes('disconnected');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS);

      last.becomes('connecting');
      vi.advanceTimersByTime(3 * RETRY_EVERY_MS);
      expect(last.restartIce).toHaveBeenCalledTimes(1);

      last.becomes('failed');
      vi.advanceTimersByTime(RETRY_EVERY_MS);
      expect(last.restartIce).toHaveBeenCalledTimes(2);
    });

    it('should ask when a new link never finds a first path', () => {
      createPeerLink(options(false));

      vi.advanceTimersByTime(RETRY_EVERY_MS);

      expect(FakePeerConnection.last.restartIce).toHaveBeenCalledOnce();
    });

    it('should leave it to the impolite side, so the two never restart over each other', () => {
      const polite = options(true);
      connectedLink(polite);

      FakePeerConnection.last.becomes('failed');
      vi.advanceTimersByTime(3 * RETRY_EVERY_MS);

      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
      expect(polite.onConnectionStateChange).toHaveBeenCalledWith('failed');
    });

    it('should leave nothing running once the link is closed', async () => {
      const link = connectedLink();
      await FakePeerConnection.last.onnegotiationneeded!();
      FakePeerConnection.last.becomes('disconnected');

      link.close();

      expect(vi.getTimerCount()).toBe(0);
    });
  });

  // The server drops what is sent to someone whose connection to it is down.
  describe('when an offer may not have arrived', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it.each([
      ['impolite', false],
      ['polite', true],
    ])('should send it again on the %s side until it is answered', async (_, isPoliteSide) => {
      const own = options(isPoliteSide);
      const link = createPeerLink(own);
      await FakePeerConnection.last.onnegotiationneeded!();

      await vi.advanceTimersByTimeAsync(2 * RETRY_EVERY_MS);
      expect(own.sendDescription.mock.calls).toEqual(Array(3).fill([{ type: 'offer', sdp: 'local offer' }]));

      await link.acceptDescription(answer);
      await vi.advanceTimersByTimeAsync(3 * RETRY_EVERY_MS);
      expect(own.sendDescription).toHaveBeenCalledTimes(3);
    });

    it('should give a newer offer its own time to be answered', async () => {
      const own = options(false);
      const link = createPeerLink(own);
      await FakePeerConnection.last.onnegotiationneeded!();
      await link.acceptDescription(answer);
      await vi.advanceTimersByTimeAsync(RETRY_EVERY_MS - 1);

      await FakePeerConnection.last.onnegotiationneeded!();
      await vi.advanceTimersByTimeAsync(RETRY_EVERY_MS - 1);

      expect(own.sendDescription).toHaveBeenCalledTimes(2);
    });

    it('should not pile up copies while its own connection to the server is down', async () => {
      const own = { ...options(false), sendDescription: vi.fn(() => new Promise<undefined>(() => {})) };
      createPeerLink(own);
      await FakePeerConnection.last.onnegotiationneeded!();

      await vi.advanceTimersByTimeAsync(5 * RETRY_EVERY_MS);

      expect(own.sendDescription).toHaveBeenCalledOnce();
    });

    it('should not ask for another path while the offer for one is still unanswered', async () => {
      createPeerLink(options(false));
      const { last } = FakePeerConnection;
      await last.onnegotiationneeded!();

      last.becomes('failed');
      await vi.advanceTimersByTimeAsync(3 * RETRY_EVERY_MS);

      expect(last.restartIce).not.toHaveBeenCalled();
    });

    it('should ignore the second answer when both copies arrived', async () => {
      const link = createPeerLink(options(false));
      await FakePeerConnection.last.onnegotiationneeded!();
      await link.acceptDescription(answer);

      await expect(link.acceptDescription({ ...answer, sdp: 'second answer' })).resolves.toBeUndefined();

      expect(FakePeerConnection.last.remoteDescription).toEqual(answer);
    });
  });
});
