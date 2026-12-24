import type { MediaKind } from '../lobby/deviceChoice';
import { chatChannel } from './chatChannel';
import { frozenPictureWatcher } from './frozenPicture';
import { keepRecent, qualityOf, voiceSampleOf, type LineQuality, type VoiceSample } from './lineQuality';
import { lineSampleOf, NEW_PICTURE_GUARD, watchLine } from './pictureGuard';
import type { SignalCandidate, SignalDescription } from './roomHub';

/* Whose picture is stopped because a line has no room for it. The voice goes on either way. */
export interface PicturePauses {
  isOwnPaused: boolean;
  isTheirsPaused: boolean;
}

export interface PeerLinkOptions {
  iceServers: RTCIceServer[];
  isPolite: boolean;
  localTracks: Record<MediaKind, MediaStreamTrack | null>;
  /* Resolves once the server has it, which waits for this side's own connection to it. */
  sendDescription(description: SignalDescription): Promise<void>;
  sendCandidate(candidate: SignalCandidate): void;
  onRemoteStream(stream: MediaStream): void;
  onConnectionStateChange(state: RTCPeerConnectionState): void;
  onPicturePauses(pauses: PicturePauses): void;
  onQualityChange(quality: LineQuality): void;
  onChatMessage(text: string): void;
}

export interface PeerLink {
  acceptDescription(description: SignalDescription): Promise<void>;
  acceptCandidate(candidate: SignalCandidate): Promise<void>;
  setLocalTrack(kind: MediaKind, track: MediaStreamTrack | null): Promise<void>;
  setPictureLimit(bitsPerSecond: number): Promise<void>;
  sendChat(text: string): void;
  close(): void;
}

const KINDS: MediaKind[] = ['audio', 'video'];
// A short drop often comes back by itself, so a disconnected link gets a moment before a new path.
export const ICE_RESTART_DELAY_MS = 3_000;
// Time for one try to work, and soon enough after the network is back.
export const RETRY_EVERY_MS = 5_000;
export const SAMPLE_EVERY_MS = 1_000;
// The browser stops looking once a path works. A lost packet can make UDP the later one, and a call left on
// TCP holds its voice up with every loss.
export const UDP_HEAD_START_MS = 1_000;
// Browsers rank a relay they reach over UDP here or higher, and over TCP lower.
const UDP_RELAY_RANK = 2;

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

/* Every slot gets its own copy of the picture to encode, so an offer can't ask for more than the app's two. */
function hasTooManySlots(description: SignalDescription): boolean {
  return (description.sdp.match(/^m=(?:audio|video) /gm) ?? []).length > KINDS.length;
}

/* One connection to one other participant, through the relay only. The impolite side opens it with an
   audio and a video slot and the chat, so a new pair needs no settling; offers that cross later are settled by
   ignoresOffer. Turning a device off or switching it swaps the track and needs no new offer. When the
   path is lost (another network, a relay hiccup), the impolite side asks for a new one until there is one.
   When the line has no room for the picture, it stops for a while so the voice gets through. When the other
   side's picture freezes, it is received anew. */
export function createPeerLink(options: PeerLinkOptions): PeerLink {
  const connection = new RTCPeerConnection({ iceServers: options.iceServers, iceTransportPolicy: 'relay' });
  const localTracks = { ...options.localTracks };
  const remoteTracks: MediaStreamTrack[] = [];
  const pendingCandidates: SignalCandidate[] = [];
  let isMakingOffer = false;
  let isIgnoringOffer = false;
  let offerTimer: ReturnType<typeof setTimeout> | undefined;
  let pathTimer: ReturnType<typeof setTimeout> | undefined;
  let isPicturePaused = false;
  let isRestartingTheirs = false;
  let pictureLimitBps: number | null = null;
  let limiting = Promise.resolve();

  // The server drops what is sent to someone whose connection is down, so an offer goes out again until
  // it is answered.
  async function sendOffer() {
    await options.sendDescription(toSignal(connection.localDescription!));
    clearTimeout(offerTimer);
    offerTimer = setTimeout(() => {
      if (connection.signalingState === 'have-local-offer') void sendOffer();
    }, RETRY_EVERY_MS);
  }

  // A try made while the relay is away comes to nothing, so this goes on until there is a path. An offer
  // that still waits for its answer is such a try.
  function askForPath() {
    const isTrying = connection.signalingState !== 'stable' || connection.connectionState === 'connecting';
    if (!isTrying) connection.restartIce();
    pathTimer = setTimeout(askForPath, RETRY_EVERY_MS);
  }

  connection.onnegotiationneeded = async () => {
    isMakingOffer = true;
    try {
      await connection.setLocalDescription();
      void sendOffer();
    } finally {
      isMakingOffer = false;
    }
  };
  connection.onicecandidate = ({ candidate }) => {
    if (!candidate) return;
    const send = () => {
      if (connection.signalingState !== 'closed') options.sendCandidate(toCandidateSignal(candidate));
    };
    if (isOverTcp(candidate)) setTimeout(send, UDP_HEAD_START_MS);
    else send();
  };
  // A new stream for each new track, so a video element given it picks that track up for sure. A picture
  // back from a pause is a track it already has, and a new stream would cut the voice.
  connection.ontrack = ({ track }) => {
    if (remoteTracks.includes(track)) return;
    remoteTracks.push(track);
    options.onRemoteStream(new MediaStream(remoteTracks));
  };
  connection.onconnectionstatechange = () => {
    const state = connection.connectionState;
    options.onConnectionStateChange(state);
    if (options.isPolite) return;
    if (state === 'connected') {
      clearTimeout(pathTimer);
      pathTimer = undefined;
    } else {
      pathTimer ??= setTimeout(askForPath, ICE_RESTART_DELAY_MS);
    }
  };

  const pictureSlot = () => connection.getTransceivers().find((transceiver) => kindOf(transceiver) === 'video');

  const watchPicture = pictureWatcher((isPaused) => {
    isPicturePaused = isPaused;
    void sendLocalTracks();
    tellPicturePauses();
  });
  const watchVoice = voiceWatcher(options.onQualityChange);
  const watchTheirPicture = frozenPictureWatcher(() => {
    isRestartingTheirs = true;
    void sendLocalTracks();
  });
  const stopWatching = watchStats(connection, (stats) => {
    watchVoice(stats);
    watchTheirPicture(stats);
    if (localTracks.video !== null) watchPicture(stats);
  });

  function pictureDirection(): RTCRtpTransceiverDirection {
    // Unlike an inactive encoding, receiving only also drops what still waits to be sent.
    if (isPicturePaused) return isRestartingTheirs ? 'inactive' : 'recvonly';
    return isRestartingTheirs ? 'sendonly' : 'sendrecv';
  }

  // The browser builds a new decoder only when it stops receiving and starts again. A new picture from the
  // other side would go to the one that is stuck.
  async function finishRestart() {
    const agreed = pictureSlot()?.currentDirection;
    if (!isRestartingTheirs || (agreed !== 'sendonly' && agreed !== 'inactive')) return;
    isRestartingTheirs = false;
    await sendLocalTracks();
  }

  async function sendLocalTracks() {
    for (const transceiver of connection.getTransceivers()) {
      const kind = kindOf(transceiver);
      const direction = kind === 'video' ? pictureDirection() : 'sendrecv';
      if (transceiver.direction !== direction) transceiver.direction = direction;
      await transceiver.sender.replaceTrack(localTracks[kind]);
    }
    await applyPictureLimit();
  }

  // One after another, each with the newest limit: Chrome refuses a change that overlaps the one before.
  function applyPictureLimit(): Promise<void> {
    limiting = limiting.then(async () => {
      const sender = pictureSlot()?.sender;
      if (sender !== undefined && pictureLimitBps !== null) await limitBitrate(sender, pictureLimitBps);
    });
    return limiting;
  }

  function tellPicturePauses() {
    // Seen from this side: when it only sends, the other one has stopped.
    const agreed = pictureSlot()?.currentDirection;
    options.onPicturePauses({
      isOwnPaused: isPicturePaused,
      isTheirsPaused: !isRestartingTheirs && (agreed === 'sendonly' || agreed === 'inactive'),
    });
  }

  async function addCandidate(candidate: SignalCandidate) {
    try {
      await connection.addIceCandidate(candidate);
    } catch (error) {
      // Candidates for an offer this side ignored have nowhere to go; others still matter.
      if (!isIgnoringOffer) console.warn('Interview room: an ICE candidate was refused', error);
    }
  }

  const chat = chatChannel(options.onChatMessage);
  connection.ondatachannel = ({ channel }) => chat.use(channel);

  if (!options.isPolite) {
    chat.use(connection.createDataChannel('chat'));
    for (const kind of KINDS) connection.addTransceiver(kind, { direction: 'sendrecv' });
    void sendLocalTracks();
    pathTimer = setTimeout(askForPath, RETRY_EVERY_MS);
  }

  return {
    async acceptDescription(description) {
      if (hasTooManySlots(description)) {
        console.warn('Interview room: a description with too many slots was refused');
        return;
      }
      // An offer that went out twice may be answered twice.
      if (description.type === 'answer' && connection.signalingState !== 'have-local-offer') return;
      isIgnoringOffer = ignoresOffer(options.isPolite, description, isMakingOffer, connection.signalingState);
      if (isIgnoringOffer) return;
      await connection.setRemoteDescription(description);
      for (const candidate of pendingCandidates.splice(0)) await addCandidate(candidate);
      if (description.type === 'offer') {
        await sendLocalTracks();
        await connection.setLocalDescription();
        void options.sendDescription(toSignal(connection.localDescription!));
      }
      tellPicturePauses();
      await finishRestart();
    },
    async acceptCandidate(candidate) {
      // A candidate can outrun the description it belongs to; it waits for it.
      if (connection.remoteDescription === null) pendingCandidates.push(candidate);
      else await addCandidate(candidate);
    },
    async setLocalTrack(kind, track) {
      localTracks[kind] = track;
      for (const transceiver of connection.getTransceivers()) {
        if (kindOf(transceiver) === kind && transceiver.direction === 'sendrecv') {
          await transceiver.sender.replaceTrack(track);
        }
      }
    },
    async setPictureLimit(bitsPerSecond) {
      pictureLimitBps = bitsPerSecond;
      await applyPictureLimit();
    },
    sendChat: chat.send,
    close: () => {
      clearTimeout(offerTimer);
      clearTimeout(pathTimer);
      stopWatching();
      connection.close();
    },
  };
}

function watchStats(connection: RTCPeerConnection, onStats: (stats: RTCStatsReport) => void) {
  const timer = setInterval(async () => {
    const stats = await connection.getStats();
    if (connection.signalingState !== 'closed') onStats(stats);
  }, SAMPLE_EVERY_MS);
  return () => clearInterval(timer);
}

/* Says when the picture has to stop for the line's sake, and when it may be tried again. */
function pictureWatcher(onChange: (isPaused: boolean) => void) {
  let guard = NEW_PICTURE_GUARD;
  return (stats: RTCStatsReport) => {
    const wasPaused = guard.isPaused;
    guard = watchLine(guard, lineSampleOf(stats), performance.now());
    if (guard.isPaused !== wasPaused) onChange(guard.isPaused);
  };
}

function voiceWatcher(onChange: (quality: LineQuality) => void) {
  let samples: VoiceSample[] = [];
  let quality: LineQuality | null = null;
  return (stats: RTCStatsReport) => {
    samples = keepRecent(samples, voiceSampleOf(stats));
    const next = qualityOf(samples);
    if (next === null || next === quality) return;
    quality = next;
    onChange(next);
  };
}

async function limitBitrate(sender: RTCRtpSender, bitsPerSecond: number) {
  const parameters = sender.getParameters();
  for (const encoding of parameters.encodings) encoding.maxBitrate = bitsPerSecond;
  try {
    await sender.setParameters(parameters);
  } catch (error) {
    console.warn('Interview room: the picture could not be limited', error);
  }
}

/* Told by the top byte of the priority, the only sign of it that every browser gives. */
function isOverTcp({ priority }: RTCIceCandidate): boolean {
  return typeof priority === 'number' && priority >>> 24 < UDP_RELAY_RANK;
}

function kindOf(transceiver: RTCRtpTransceiver): MediaKind {
  return transceiver.receiver.track.kind as MediaKind;
}

function toSignal(description: RTCSessionDescription): SignalDescription {
  return { type: description.type as SignalDescription['type'], sdp: description.sdp };
}

function toCandidateSignal(candidate: RTCIceCandidate): SignalCandidate {
  const { candidate: line = '', sdpMid = null, sdpMLineIndex = null, usernameFragment = null } = candidate.toJSON();
  return { candidate: line, sdpMid, sdpMLineIndex, usernameFragment };
}
