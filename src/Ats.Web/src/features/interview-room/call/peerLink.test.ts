import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPeerLink, type PeerLinkOptions } from './peerLink';

/* Only what the link touches. Descriptions move signalingState the way a browser does. */
class FakeTransceiver {
  direction: RTCRtpTransceiverDirection;
  readonly receiver: { track: { kind: string } };
  readonly sender = { replaceTrack: vi.fn(async () => undefined) };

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
  readonly close = vi.fn();
  signalingState: RTCSignalingState = 'stable';
  localDescription: { type: string; sdp: string } | null = null;
  remoteDescription: { type: string; sdp: string } | null = null;
  onnegotiationneeded: (() => Promise<void>) | null = null;
  onicecandidate: unknown = null;
  ontrack: unknown = null;
  onconnectionstatechange: unknown = null;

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
  } satisfies PeerLinkOptions;
}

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
});
