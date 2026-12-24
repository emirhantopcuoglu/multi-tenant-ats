import { HttpTransportType, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { issueRoomTicket, type RelayCredential } from '../interviewRoomApi';

export type RoomRole = 'Candidate' | 'Interviewer';

export interface RoomParticipant {
  sessionId: string;
  role: RoomRole;
  // Chosen by the person, and may be empty; the role comes from the server.
  name: string;
  // False while the server holds the seat for someone whose connection dropped.
  isConnected: boolean;
  isCameraOn: boolean;
  // Their screen then comes in place of their camera.
  isSharingScreen: boolean;
}

/* Everyone in the room, the receiver included. A list with a lower version than one already seen is old. */
export interface RoomParticipants {
  version: number;
  participants: RoomParticipant[];
}

export interface SignalDescription {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface SignalCandidate {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment: string | null;
}

// Why the server sent this person out of the call: their interview changed.
export type RoomRemoval = 'Cancelled' | 'Rescheduled' | 'Ended' | 'RemovedFromPanel';

export interface RoomHubEvents {
  joined(sessionId: string, room: RoomParticipants, relay: RelayCredential): void;
  participantsChanged(room: RoomParticipants): void;
  descriptionReceived(fromSessionId: string, description: SignalDescription): void;
  iceCandidateReceived(fromSessionId: string, candidate: SignalCandidate): void;
  removed(reason: RoomRemoval): void;
  closed(errorCode: string | null): void;
}

/* How a connection relates to a seat its caller may already have. */
export interface SeatClaim {
  resumeSessionId: string | null;
  // The person agreed to move the call here from their other tab or device.
  isMovingHere: boolean;
}

export const NEW_SEAT: SeatClaim = { resumeSessionId: null, isMovingHere: false };

export interface RoomHub {
  sendDescription(toSessionId: string, description: SignalDescription): Promise<void>;
  sendIceCandidate(toSessionId: string, candidate: SignalCandidate): Promise<void>;
  setCameraOn(isCameraOn: boolean): Promise<void>;
  setSharingScreen(isSharingScreen: boolean): Promise<void>;
  renewAccess(): Promise<boolean>;
  leave(): Promise<void>;
  stop(): Promise<void>;
}

const HUB_PATH = '/hubs/interview-room';
const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/* The ticket rides in the query string, since a browser can't set headers on a WebSocket. Plain ws:// is
   refused beyond this machine, so the ticket never crosses a network unencrypted. */
export function hubUrl(apiBaseUrl: string, ticket: string, claim: SeatClaim = NEW_SEAT): string {
  const url = new URL(HUB_PATH, apiBaseUrl);
  if (url.protocol !== 'https:' && !LOCAL_HOSTS.includes(url.hostname)) {
    throw new Error(`The call needs HTTPS, but the API is at ${url.origin}.`);
  }
  url.searchParams.set('ticket', ticket);
  if (claim.resumeSessionId !== null) url.searchParams.set('resume', claim.resumeSessionId);
  if (claim.isMovingHere) url.searchParams.set('moveHere', 'true');
  return url.href;
}

/* The server refuses with a HubException whose message is the error code; SignalR passes it on. */
export function closeReasonCode(error: Error | undefined): string | null {
  return error?.message.match(/interview\.[a-z_]+/)?.[0] ?? null;
}

/* Rejects with an AbortError, without connecting, if `signal` fires while the ticket is on its way.
   Naming the session this browser had keeps it, if the server still holds its seat. */
export async function connectToRoom(
  roomToken: string,
  events: RoomHubEvents,
  signal: AbortSignal,
  claim: SeatClaim = NEW_SEAT,
): Promise<RoomHub> {
  const ticket = await issueRoomTicket(roomToken);
  signal.throwIfAborted();
  const connection = new HubConnectionBuilder()
    // WebSockets straight away: negotiation would be a second request, and the ticket is good for one.
    .withUrl(hubUrl(import.meta.env.VITE_API_BASE_URL, ticket, claim), {
      skipNegotiation: true,
      transport: HttpTransportType.WebSockets,
    })
    .configureLogging(LogLevel.Warning)
    .build();
  connection.on('Joined', events.joined);
  connection.on('ParticipantsChanged', events.participantsChanged);
  connection.on('DescriptionReceived', events.descriptionReceived);
  connection.on('IceCandidateReceived', events.iceCandidateReceived);
  connection.on('Removed', events.removed);
  connection.onclose((error) => events.closed(closeReasonCode(error)));
  await connection.start();
  return {
    sendDescription: (toSessionId, description) => connection.invoke('SendDescription', toSessionId, description),
    sendIceCandidate: (toSessionId, candidate) => connection.invoke('SendIceCandidate', toSessionId, candidate),
    setCameraOn: (isCameraOn) => connection.invoke('SetCameraOn', isCameraOn),
    setSharingScreen: (isSharingScreen) => connection.invoke('SetSharingScreen', isSharingScreen),
    renewAccess: async () => connection.invoke<boolean>('RenewAccess', await issueRoomTicket(roomToken)),
    leave: () => connection.invoke('Leave'),
    stop: () => connection.stop(),
  };
}
