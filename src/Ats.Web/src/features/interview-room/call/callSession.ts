import type { RelayCredential } from '../interviewRoomApi';
import type { MediaKind } from '../lobby/deviceChoice';
import { callEndOf, errorCodeOf, type CallEnd } from './callEnd';
import type { PeerLink, PeerLinkOptions } from './peerLink';
import type { RoomHub, RoomHubEvents, RoomParticipants, RoomRole } from './roomHub';
import { applyRoster, EMPTY_ROSTER, isPolite, othersIn, type Roster } from './roster';

export interface CallPeer {
  sessionId: string;
  role: RoomRole;
  stream: MediaStream | null;
  connectionState: RTCPeerConnectionState;
}

export type CallState =
  | { status: 'connecting' }
  | { status: 'joined'; peers: CallPeer[] }
  | { status: 'ended'; reason: CallEnd };

export interface CallSessionDeps {
  connect(events: RoomHubEvents, signal: AbortSignal): Promise<RoomHub>;
  createLink(options: PeerLinkOptions): PeerLink;
  onChange(state: CallState): void;
}

type LocalTracks = Record<MediaKind, MediaStreamTrack | null>;

// The server closes a connection 15 minutes after its last renewal, so one late renewal is survivable.
export const RENEW_INTERVAL_MS = 10 * 60_000;
export const RENEW_RETRY_MS = 60_000;

/* One attempt at being in the call: the signaling connection plus one link per other participant.
   Once it ends, it stays ended; rejoining starts a new one. */
export class CallSession {
  private readonly deps: CallSessionDeps;
  private readonly localTracks: LocalTracks;
  private readonly links = new Map<string, PeerLink>();
  private readonly media = new Map<string, Pick<CallPeer, 'stream' | 'connectionState'>>();
  private readonly abort = new AbortController();
  // Kept as a promise: Joined can arrive before connect() has returned, and the first offer goes out then.
  private hub: Promise<RoomHub> | null = null;
  private ownSessionId: string | null = null;
  private relay: RelayCredential | null = null;
  private roster: Roster = EMPTY_ROSTER;
  private renewTimer: ReturnType<typeof setTimeout> | undefined;
  private hasEnded = false;

  constructor(deps: CallSessionDeps, localTracks: LocalTracks) {
    this.deps = deps;
    this.localTracks = { ...localTracks };
  }

  async start() {
    this.deps.onChange({ status: 'connecting' });
    this.hub = this.deps.connect(this.events, this.abort.signal);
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
    for (const link of this.links.values()) void link.setLocalTrack(kind, track);
  }

  private readonly events: RoomHubEvents = {
    joined: (sessionId, room, relay) => {
      this.ownSessionId = sessionId;
      this.relay = relay;
      this.updateRoster(room);
      this.scheduleRenewal(RENEW_INTERVAL_MS);
    },
    participantsChanged: (room) => this.updateRoster(room),
    descriptionReceived: (fromSessionId, description) => {
      this.linkFor(fromSessionId)
        ?.acceptDescription(description)
        .catch((error) => console.error(`Interview room: a description from ${fromSessionId} failed`, error));
    },
    iceCandidateReceived: (fromSessionId, candidate) => {
      void this.linkFor(fromSessionId)?.acceptCandidate(candidate);
    },
    closed: (errorCode) => this.end(callEndOf(errorCode)),
  };

  private updateRoster(room: RoomParticipants) {
    this.roster = applyRoster(this.roster, room);
    if (this.ownSessionId === null || this.hasEnded) return;
    for (const { sessionId } of othersIn(this.roster, this.ownSessionId)) this.linkFor(sessionId);
    for (const sessionId of this.roster.departed) this.closeLink(sessionId);
    this.publish();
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
      localTracks: { ...this.localTracks },
      sendDescription: (description) =>
        void this.hub?.then((hub) => hub.sendDescription(sessionId, description)).catch(report),
      sendCandidate: (candidate) =>
        void this.hub?.then((hub) => hub.sendIceCandidate(sessionId, candidate)).catch(report),
      onRemoteStream: (stream) => this.updateMedia(sessionId, { stream }),
      onConnectionStateChange: (connectionState) => this.updateMedia(sessionId, { connectionState }),
    };
  }

  private closeLink(sessionId: string) {
    this.links.get(sessionId)?.close();
    this.links.delete(sessionId);
    this.media.delete(sessionId);
  }

  private updateMedia(sessionId: string, change: Partial<Pick<CallPeer, 'stream' | 'connectionState'>>) {
    if (!this.links.has(sessionId)) return;
    const current = this.media.get(sessionId) ?? { stream: null, connectionState: 'new' };
    this.media.set(sessionId, { ...current, ...change });
    this.publish();
  }

  private publish() {
    if (this.ownSessionId === null || this.hasEnded) return;
    const peers = othersIn(this.roster, this.ownSessionId).map(({ sessionId, role }) => ({
      sessionId,
      role,
      ...(this.media.get(sessionId) ?? { stream: null, connectionState: 'new' as const }),
    }));
    this.deps.onChange({ status: 'joined', peers });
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
    // Also closes a connection that opens after leaving. A failed connect was handled in start().
    void this.hub?.then((hub) => hub.stop()).catch(() => undefined);
    this.deps.onChange({ status: 'ended', reason });
  }
}
