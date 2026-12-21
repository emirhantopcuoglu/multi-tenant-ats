import type { MediaKind } from '../lobby/deviceChoice';
import type { SignalCandidate, SignalDescription } from './roomHub';

export interface PeerLinkOptions {
  iceServers: RTCIceServer[];
  isPolite: boolean;
  localTracks: Record<MediaKind, MediaStreamTrack | null>;
  sendDescription(description: SignalDescription): void;
  sendCandidate(candidate: SignalCandidate): void;
  onRemoteStream(stream: MediaStream): void;
  onConnectionStateChange(state: RTCPeerConnectionState): void;
}

export interface PeerLink {
  acceptDescription(description: SignalDescription): Promise<void>;
  acceptCandidate(candidate: SignalCandidate): Promise<void>;
  setLocalTrack(kind: MediaKind, track: MediaStreamTrack | null): Promise<void>;
  close(): void;
}

const KINDS: MediaKind[] = ['audio', 'video'];
// A short drop often comes back by itself, so a disconnected link gets a moment before a new path.
export const ICE_RESTART_DELAY_MS = 3_000;

/* The polite side gives way to a crossing offer; the impolite side ignores it and keeps its own. */
export function ignoresOffer(
  isPolite: boolean,
  description: SignalDescription,
  isMakingOffer: boolean,
  signalingState: RTCSignalingState,
): boolean {
  const isCollision = description.type === 'offer' && (isMakingOffer || signalingState !== 'stable');
  return !isPolite && isCollision;
}

/* One connection to one other participant, through the relay only. The impolite side opens it with an
   audio and a video slot, so a new pair needs no settling; offers that cross later are settled by
   ignoresOffer. Turning a device off or switching it swaps the track and needs no new offer. When the
   path is lost (another network, a relay hiccup), the impolite side asks for a new one. */
export function createPeerLink(options: PeerLinkOptions): PeerLink {
  const connection = new RTCPeerConnection({ iceServers: options.iceServers, iceTransportPolicy: 'relay' });
  const localTracks = { ...options.localTracks };
  const remoteTracks: MediaStreamTrack[] = [];
  const pendingCandidates: SignalCandidate[] = [];
  let isMakingOffer = false;
  let isIgnoringOffer = false;
  let restartTimer: ReturnType<typeof setTimeout> | undefined;

  connection.onnegotiationneeded = async () => {
    isMakingOffer = true;
    try {
      await connection.setLocalDescription();
      options.sendDescription(toSignal(connection.localDescription!));
    } finally {
      isMakingOffer = false;
    }
  };
  connection.onicecandidate = ({ candidate }) => {
    if (candidate) options.sendCandidate(toCandidateSignal(candidate));
  };
  // A new stream each time, so a video element given it picks up every track for sure.
  connection.ontrack = ({ track }) => {
    remoteTracks.push(track);
    options.onRemoteStream(new MediaStream(remoteTracks));
  };
  connection.onconnectionstatechange = () => {
    const state = connection.connectionState;
    options.onConnectionStateChange(state);
    if (options.isPolite) return;
    clearTimeout(restartTimer);
    if (state === 'failed') connection.restartIce();
    if (state === 'disconnected') restartTimer = setTimeout(() => connection.restartIce(), ICE_RESTART_DELAY_MS);
  };

  async function sendLocalTracks() {
    for (const transceiver of connection.getTransceivers()) {
      if (transceiver.direction !== 'sendrecv') transceiver.direction = 'sendrecv';
      await transceiver.sender.replaceTrack(localTracks[transceiver.receiver.track.kind as MediaKind]);
    }
  }

  async function addCandidate(candidate: SignalCandidate) {
    try {
      await connection.addIceCandidate(candidate);
    } catch (error) {
      // Candidates for an offer this side ignored have nowhere to go; others still matter.
      if (!isIgnoringOffer) console.warn('Interview room: an ICE candidate was refused', error);
    }
  }

  if (!options.isPolite) {
    for (const kind of KINDS) connection.addTransceiver(kind, { direction: 'sendrecv' });
    void sendLocalTracks();
  }

  return {
    async acceptDescription(description) {
      isIgnoringOffer = ignoresOffer(options.isPolite, description, isMakingOffer, connection.signalingState);
      if (isIgnoringOffer) return;
      await connection.setRemoteDescription(description);
      for (const candidate of pendingCandidates.splice(0)) await addCandidate(candidate);
      if (description.type !== 'offer') return;
      await sendLocalTracks();
      await connection.setLocalDescription();
      options.sendDescription(toSignal(connection.localDescription!));
    },
    async acceptCandidate(candidate) {
      // A candidate can outrun the description it belongs to; it waits for it.
      if (connection.remoteDescription === null) pendingCandidates.push(candidate);
      else await addCandidate(candidate);
    },
    async setLocalTrack(kind, track) {
      localTracks[kind] = track;
      for (const transceiver of connection.getTransceivers()) {
        if (transceiver.receiver.track.kind === kind && transceiver.direction === 'sendrecv') {
          await transceiver.sender.replaceTrack(track);
        }
      }
    },
    close: () => {
      clearTimeout(restartTimer);
      connection.close();
    },
  };
}

function toSignal(description: RTCSessionDescription): SignalDescription {
  return { type: description.type as SignalDescription['type'], sdp: description.sdp };
}

function toCandidateSignal(candidate: RTCIceCandidate): SignalCandidate {
  const { candidate: line = '', sdpMid = null, sdpMLineIndex = null, usernameFragment = null } = candidate.toJSON();
  return { candidate: line, sdpMid, sdpMLineIndex, usernameFragment };
}
