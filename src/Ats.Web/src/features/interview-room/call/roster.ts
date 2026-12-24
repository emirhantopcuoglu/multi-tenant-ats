import type { RoomParticipant, RoomParticipants } from './roomHub';

export interface Roster {
  version: number;
  participants: RoomParticipant[];
  // Seen in the room, then gone. Every join gets a new session, so a message from one of these is late.
  departed: ReadonlySet<string>;
}

export const EMPTY_ROSTER: Roster = { version: -1, participants: [], departed: new Set() };

/* Lists can arrive out of order; only a newer one counts. */
export function applyRoster(current: Roster, room: RoomParticipants): Roster {
  if (room.version <= current.version) return current;
  const present = new Set(room.participants.map((participant) => participant.sessionId));
  const departed = new Set(current.departed);
  for (const { sessionId } of current.participants) {
    if (!present.has(sessionId)) departed.add(sessionId);
  }
  return { version: room.version, participants: room.participants, departed };
}

export function othersIn(roster: Roster, ownSessionId: string): RoomParticipant[] {
  return roster.participants.filter((participant) => participant.sessionId !== ownSessionId);
}

/* Both sides of a pair work this out the same way, so exactly one of them gives way when offers cross. */
export function isPolite(ownSessionId: string, peerSessionId: string): boolean {
  return ownSessionId < peerSessionId;
}
