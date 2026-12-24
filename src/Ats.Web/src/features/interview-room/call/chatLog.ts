import type { RoomParticipant } from './roomHub';

export interface ChatMessage {
  id: number;
  // Null for this person's own. Kept with the message, since the sender may leave.
  sender: Pick<RoomParticipant, 'name' | 'role'> | null;
  text: string;
  at: Date;
}

export const KEPT_MESSAGES = 200;

export function addMessage(messages: ChatMessage[], message: Omit<ChatMessage, 'id'>): ChatMessage[] {
  const id = (messages.at(-1)?.id ?? 0) + 1;
  return [...messages, { ...message, id }].slice(-KEPT_MESSAGES);
}

export function countUnread(messages: ChatMessage[], lastSeenId: number): number {
  return messages.filter(({ id, sender }) => id > lastSeenId && sender !== null).length;
}
