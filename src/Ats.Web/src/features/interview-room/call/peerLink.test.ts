import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPeerLink, ICE_RESTART_DELAY_MS, SAMPLE_EVERY_MS, type PeerLinkOptions } from './peerLink';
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
    setParameters: vi.fn(async () => undefined),
  };

  constructor(kind: string, direction: RTCRtpTransceiverDirection) {
    this.receiver = { track: { kind } };
    this.direction = direction;
  }
}

class FakePeerConnection {
  static last: FakePeerConnection;
  readonly config: RTCConfiguration;
  readonly transceivers: FakeTransceiver[] = [];
  readonly addIceCandidate = vi.fn(async () => undefined);
  readonly close = vi.fn(() => void (this.signalingState = 'closed'));
  readonly restartIce = vi.fn();
  stats = new Map<string, object>();
  signalingState: RTCSignalingState = 'stable';
  connectionState: RTCPeerConnectionState = 'new';
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  onnegotiationneeded: (() => Promise<void>) | null = null;
  onicecandidate: unknown = null;
  ontrack: ((event: { track: MediaStreamTrack }) => void) | null = null;
  onconnectionstatechange: (() => void) | null = null;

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
const offer = { type: 'offer' as const, sdp: 'remote offer' };
const answer = { type: 'answer' as const, sdp: 'remote answer' };
const candidate = { candidate: 'candidate:1', sdpMid: '0', sdpMLineIndex: 0, usernameFragment: null };

function options(isPolite: boolean) {
  return {
    iceServers: [{ urls: ['turn:turn.test:3478'], username: 'u', credential: 'c' }],
    isPolite,
    localTracks: { audio: microphone, video: camera },
    sendDescription: vi.fn(),
    sendCandidate: vi.fn(),
    onRemoteStream: vi.fn(),
    onConnectionStateChange: vi.fn(),
    onPicturePauses: vi.fn(),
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

  it('should hold a candidate that arrives before its description', async () => {
    const link = createPeerLink(options(true));

    await link.acceptCandidate(candidate);
    expect(FakePeerConnection.last.addIceCandidate).not.toHaveBeenCalled();

    await link.acceptDescription(offer);
    expect(FakePeerConnection.last.addIceCandidate).toHaveBeenCalledWith(candidate);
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

  it('should tell when the other side stopped its picture, and when it is back', async () => {
    const own = options(false);
    const link = createPeerLink(own);
    const [, video] = FakePeerConnection.last.transceivers;

    const told = [];
    for (const agreed of ['sendrecv', 'sendonly', 'sendrecv', 'inactive'] as const) {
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

  describe('when the path to the other side is lost', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('should look for a new path at once on the impolite side when the old one failed', () => {
      createPeerLink(options(false));

      FakePeerConnection.last.becomes('failed');

      expect(FakePeerConnection.last.restartIce).toHaveBeenCalledOnce();
    });

    it('should give a drop a moment to come back by itself first', () => {
      createPeerLink(options(false));

      FakePeerConnection.last.becomes('disconnected');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS - 1);
      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);

      expect(FakePeerConnection.last.restartIce).toHaveBeenCalledOnce();
    });

    it('should not look for a new path when the drop came back by itself', () => {
      createPeerLink(options(false));

      FakePeerConnection.last.becomes('disconnected');
      FakePeerConnection.last.becomes('connected');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS);

      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
    });

    it('should leave it to the impolite side, so the two never restart over each other', () => {
      const polite = options(true);
      createPeerLink(polite);

      FakePeerConnection.last.becomes('failed');
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS);

      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
      expect(polite.onConnectionStateChange).toHaveBeenCalledWith('failed');
    });

    it('should not look for a path after the link was closed', () => {
      const link = createPeerLink(options(false));

      FakePeerConnection.last.becomes('disconnected');
      link.close();
      vi.advanceTimersByTime(ICE_RESTART_DELAY_MS);

      expect(FakePeerConnection.last.restartIce).not.toHaveBeenCalled();
    });
  });
});
