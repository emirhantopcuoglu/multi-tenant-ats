import type { RelayCredential } from '../interviewRoomApi';
import type { MediaKind } from '../lobby/deviceChoice';
import { addMessage, type ChatMessage } from './chatLog';
import { callEndOf, callEndOfRemoval, errorCodeOf, isWorthRetrying, type CallEnd } from './callEnd';
import type { LineQuality } from './lineQuality';
import type { PeerLink, PeerLinkOptions } from './peerLink';
import type { RoomHub, RoomHubEvents, RoomParticipant, RoomParticipants, SeatClaim } from './roomHub';
import { applyRoster, EMPTY_ROSTER, isPolite, othersIn, type Roster } from './roster';

export interface CallPeer extends RoomParticipant {
  stream: MediaStream | null;
  connectionState: RTCPeerConnectionState;
  // Stopped for now because the line between the two has no room for it: theirs, and ours to them.
  isPicturePaused: boolean;
  isOwnPicturePaused: boolean;
  // Null in the first seconds, before there is enough to judge by.
  quality: LineQuality | null;
}

type LinkMedia = Omit<CallPeer, keyof RoomParticipant>;

const NEW_LINK_MEDIA: LinkMedia = {
  stream: null,
  connectionState: 'new',
  isPicturePaused: false,
  isOwnPicturePaused: false,
  quality: null,
};

export type CallState =
  | { status: 'connecting' }
  | { status: 'joined'; peers: CallPeer[]; messages: ChatMessage[]; isReconnecting: boolean }
  | { status: 'ended'; reason: CallEnd };

export interface CallSessionDeps {
  connect(events: RoomHubEvents, signal: AbortSignal, claim: SeatClaim): Promise<RoomHub>;
  createLink(options: PeerLinkOptions): PeerLink;
  onChange(state: CallState): void;
}

type LocalTracks = Record<MediaKind, MediaStreamTrack | null>;

// The server closes a connection 15 minutes after its last renewal, so one late renewal is survivable.
export const RENEW_INTERVAL_MS = 10 * 60_000;
export const RENEW_RETRY_MS = 60_000;
// About as long as the server holds a dropped seat; a return after that is a new join.
export const RECONNECT_DELAYS_MS = [0, 1_000, 2_000, 4_000, 8_000, 15_000];
// With the voices, keeps what a phone uploads to a full room under about 1.5 Mbps.
export const PICTURE_UPLOAD_BPS = 1_200_000;

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs));

/* One attempt at being in the call: the signaling connection plus one link per other participant.
   A dropped signaling connection is opened again without touching the links; once the call ends, it
   stays ended, and rejoining starts a new one. */
export class CallSession {
  private readonly deps: CallSessionDeps;
  private readonly localTracks: LocalTracks;
  private sharedScreen: MediaStreamTrack | null = null;
  private readonly isMovingHere: boolean;
  private readonly links = new Map<string, PeerLink>();
  private readonly media = new Map<string, LinkMedia>();
  private readonly abort = new AbortController();
  // Kept as a promise: Joined can arrive before connect() has returned, and the first offer goes out then.
  private hub: Promise<RoomHub> | null = null;
  private ownSessionId: string | null = null;
  private relay: RelayCredential | null = null;
  private roster: Roster = EMPTY_ROSTER;
  private messages: ChatMessage[] = [];
  private renewTimer: ReturnType<typeof setTimeout> | undefined;
  private connectAttempt = 0;
  // Since the last Joined, so a connection that opens and drops again can't retry for ever.
  private reconnectAttempts = 0;
  private isReconnecting = false;
  private hasEnded = false;

  constructor(deps: CallSessionDeps, localTracks: LocalTracks, isMovingHere = false) {
    this.deps = deps;
    this.localTracks = { ...localTracks };
    this.isMovingHere = isMovingHere;
    this.watchCamera(localTracks.video);
  }

  async start() {
    this.deps.onChange({ status: 'connecting' });
    this.hub = this.connect();
    try {
      await this.hub;
    } catch (error) {
      this.end(callEndOf(errorCodeOf(error)));
    }
  }

  leave() {
    this.end('left');
  }

  setLocalTrack(kind: MediaKind, track: MediaStreamTrack | null) {
    this.localTracks[kind] = track;
    this.sendTrack(kind);
    if (kind !== 'video') return;
    this.watchCamera(track);
    this.tellCameraState();
  }

  setSharedScreen(track: MediaStreamTrack | null) {
    this.sharedScreen = track;
    this.sendTrack('video');
    this.tellSharingScreen();
  }

  sendChat(text: string) {
    for (const link of this.links.values()) link.sendChat(text);
    this.addToChat(null, text);
  }

  private addToChat(sender: ChatMessage['sender'], text: string) {
    this.messages = addMessage(this.messages, { sender, text, at: new Date() });
    this.publish();
  }

  private sendTrack(kind: MediaKind) {
    const track = this.sentTracks()[kind];
    for (const link of this.links.values()) void link.setLocalTrack(kind, track);
  }

  // One picture per person: a second one would halve what the upload leaves for each.
  private sentTracks(): LocalTracks {
    return { ...this.localTracks, video: this.sharedScreen ?? this.localTracks.video };
  }

  // Each connection gets its own handlers, so a late close from one that was replaced changes nothing.
  // Only the first one moves the call here: a return after that must not take it back from another tab.
  private connect(): Promise<RoomHub> {
    const attempt = ++this.connectAttempt;
    const isCurrent = () => attempt === this.connectAttempt && !this.hasEnded;
    const claim = { resumeSessionId: this.ownSessionId, isMovingHere: this.isMovingHere && this.ownSessionId === null };
    return this.deps.connect(this.eventsFor(isCurrent), this.abort.signal, claim);
  }

  private eventsFor(isCurrent: () => boolean): RoomHubEvents {
    return {
      joined: (sessionId, room, relay) => {
        if (isCurrent()) this.onJoined(sessionId, room, relay);
      },
      participantsChanged: (room) => {
        if (isCurrent()) this.updateRoster(room);
      },
      descriptionReceived: (fromSessionId, description) => {
        if (!isCurrent()) return;
        this.linkFor(fromSessionId)
          ?.acceptDescription(description)
          .catch((error) => console.error(`Interview room: a description from ${fromSessionId} failed`, error));
      },
      iceCandidateReceived: (fromSessionId, candidate) => {
        if (isCurrent()) void this.linkFor(fromSessionId)?.acceptCandidate(candidate);
      },
      // Ended here, so the close the server sends right after is not taken for a drop.
      removed: (reason) => {
        if (isCurrent()) this.end(callEndOfRemoval(reason));
      },
      closed: (errorCode) => {
        if (!isCurrent()) return;
        if (errorCode === null && this.ownSessionId !== null) this.reconnect();
        else this.end(callEndOf(errorCode));
      },
    };
  }

  private onJoined(sessionId: string, room: RoomParticipants, relay: RelayCredential) {
    // The seat was given up meanwhile, so this is a new session and every link starts again.
    if (this.ownSessionId !== null && sessionId !== this.ownSessionId) this.startOver();
    this.ownSessionId = sessionId;
    this.relay = relay;
    this.isReconnecting = false;
    this.reconnectAttempts = 0;
    this.updateRoster(room);
    this.scheduleRenewal(RENEW_INTERVAL_MS);
    this.tellCameraState();
    this.tellSharingScreen();
  }

  // A phone stops the camera while the person is in another app, and starts it again later.
  private watchCamera(track: MediaStreamTrack | null) {
    track?.addEventListener('mute', this.tellCameraState);
    track?.addEventListener('unmute', this.tellCameraState);
  }

  // WebRTC doesn't tell the others that a camera went off: they would keep looking at its last picture.
  private readonly tellCameraState = () => {
    const { video } = this.localTracks;
    const isCameraOn = video !== null && !video.muted;
    this.tellOthers((hub) => hub.setCameraOn(isCameraOn));
  };

  private tellSharingScreen() {
    const isSharingScreen = this.sharedScreen !== null;
    this.tellOthers((hub) => hub.setSharingScreen(isSharingScreen));
  }

  private tellOthers(message: (hub: RoomHub) => Promise<void>) {
    if (this.ownSessionId === null || this.hasEnded) return;
    void this.hub
      ?.then(message)
      .catch((error) => console.warn('Interview room: the others were not told about the picture', error));
  }

  // Only the connection to the server dropped: the links and their media carry on while it comes back,
  // and what they send meanwhile waits for the new connection.
  private reconnect() {
    this.isReconnecting = true;
    clearTimeout(this.renewTimer);
    this.publish();
    this.hub = this.connectAgain();
    // A last failure has already ended the call.
    this.hub.catch(() => undefined);
  }

  private async connectAgain(): Promise<RoomHub> {
    while (this.reconnectAttempts < RECONNECT_DELAYS_MS.length) {
      await wait(RECONNECT_DELAYS_MS[this.reconnectAttempts++]);
      if (this.hasEnded) break;
      try {
        return await this.connect();
      } catch (error) {
        const code = errorCodeOf(error);
        if (!isWorthRetrying(code)) {
          this.end(callEndOf(code));
          throw error;
        }
      }
    }
    this.end('lost');
    throw new Error('The connection to the call could not be restored.');
  }

  // A new session after an old list was kept: the server may have restarted and counts versions anew.
  private startOver() {
    for (const sessionId of [...this.links.keys()]) this.closeLink(sessionId);
    this.roster = EMPTY_ROSTER;
  }

  private updateRoster(room: RoomParticipants) {
    this.roster = applyRoster(this.roster, room);
    if (this.ownSessionId === null || this.hasEnded) return;
    for (const { sessionId } of othersIn(this.roster, this.ownSessionId)) this.linkFor(sessionId);
    for (const sessionId of this.roster.departed) this.closeLink(sessionId);
    this.shareUpload();
    this.publish();
  }

  // Each link sends its own copy of the picture, so together they stay within what one person may upload.
  private shareUpload() {
    const limit = Math.floor(PICTURE_UPLOAD_BPS / this.links.size);
    for (const link of this.links.values()) void link.setPictureLimit(limit);
  }

  // A message can come before the list that has its sender in it, so the link is made on demand.
  private linkFor(sessionId: string): PeerLink | null {
    if (this.ownSessionId === null || this.hasEnded) return null;
    if (sessionId === this.ownSessionId || this.roster.departed.has(sessionId)) return null;
    const existing = this.links.get(sessionId);
    if (existing) return existing;
    const link = this.deps.createLink(this.linkOptions(this.ownSessionId, sessionId));
    this.links.set(sessionId, link);
    return link;
  }

  private linkOptions(ownSessionId: string, sessionId: string): PeerLinkOptions {
    const report = (error: unknown) => console.warn(`Interview room: a message to ${sessionId} failed`, error);
    return {
      iceServers: [this.relay!],
      isPolite: isPolite(ownSessionId, sessionId),
      localTracks: this.sentTracks(),
      sendDescription: async (description) =>
        this.hub?.then((hub) => hub.sendDescription(sessionId, description)).catch(report),
      sendCandidate: (candidate) =>
        void this.hub?.then((hub) => hub.sendIceCandidate(sessionId, candidate)).catch(report),
      onRemoteStream: (stream) => this.updateMedia(sessionId, { stream }),
      onConnectionStateChange: (connectionState) => this.updateMedia(sessionId, { connectionState }),
      onPicturePauses: ({ isOwnPaused, isTheirsPaused }) =>
        this.updateMedia(sessionId, { isPicturePaused: isTheirsPaused, isOwnPicturePaused: isOwnPaused }),
      onQualityChange: (quality) => this.updateMedia(sessionId, { quality }),
      onChatMessage: (text) => this.receiveChat(sessionId, text),
    };
  }

  // Named by whose link it came through, so nobody can write as someone else.
  private receiveChat(sessionId: string, text: string) {
    const sender = othersIn(this.roster, this.ownSessionId!).find((other) => other.sessionId === sessionId);
    if (sender) this.addToChat({ name: sender.name, role: sender.role }, text);
  }

  private closeLink(sessionId: string) {
    this.links.get(sessionId)?.close();
    this.links.delete(sessionId);
    this.media.delete(sessionId);
  }

  private updateMedia(sessionId: string, change: Partial<LinkMedia>) {
    if (!this.links.has(sessionId)) return;
    this.media.set(sessionId, { ...(this.media.get(sessionId) ?? NEW_LINK_MEDIA), ...change });
    this.publish();
  }

  private publish() {
    if (this.ownSessionId === null || this.hasEnded) return;
    const peers = othersIn(this.roster, this.ownSessionId).map((participant) => ({
      ...participant,
      ...(this.media.get(participant.sessionId) ?? NEW_LINK_MEDIA),
    }));
    this.deps.onChange({ status: 'joined', peers, messages: this.messages, isReconnecting: this.isReconnecting });
  }

  // A refused renewal closes the connection from the server side; a failed request is tried again soon.
  private scheduleRenewal(delayMs: number) {
    this.renewTimer = setTimeout(async () => {
      const isRenewed = await this.hub!.then((hub) => hub.renewAccess()).catch(() => false);
      if (!this.hasEnded) this.scheduleRenewal(isRenewed ? RENEW_INTERVAL_MS : RENEW_RETRY_MS);
    }, delayMs);
  }

  private end(reason: CallEnd) {
    if (this.hasEnded) return;
    this.hasEnded = true;
    this.abort.abort();
    clearTimeout(this.renewTimer);
    for (const sessionId of [...this.links.keys()]) this.closeLink(sessionId);
    // Also closes a connection that opens after leaving. A failed connect was handled where it failed.
    void this.hub?.then((hub) => this.close(hub, reason)).catch(() => undefined);
    this.deps.onChange({ status: 'ended', reason });
  }

  // Leaving says so first, so the server frees the seat now instead of holding it for a return.
  private async close(hub: RoomHub, reason: CallEnd) {
    if (reason === 'left') {
      await hub.leave().catch((error) => console.warn('Interview room: the server did not hear the leave', error));
    }
    await hub.stop();
  }
}
