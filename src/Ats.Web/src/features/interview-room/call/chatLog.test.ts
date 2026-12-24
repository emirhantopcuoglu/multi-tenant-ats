import { describe, expect, it } from 'vitest';
import { addMessage, countUnread, KEPT_MESSAGES, type ChatMessage } from './chatLog';

const interviewer = { name: 'Selin Kaya', role: 'Interviewer' as const };
const say = (messages: ChatMessage[], sender: ChatMessage['sender']) =>
  addMessage(messages, { sender, text: 'text', at: new Date(0) });

describe('chatLog', () => {
  it('should keep only the newest messages, each with its own id', () => {
    let messages: ChatMessage[] = [];
    for (let count = 0; count < KEPT_MESSAGES + 5; count++) messages = say(messages, interviewer);

    expect(messages).toHaveLength(KEPT_MESSAGES);
    expect([messages[0].id, messages.at(-1)!.id]).toEqual([6, KEPT_MESSAGES + 5]);
  });

  it('should count only what others wrote since the last look', () => {
    const messages = [interviewer, interviewer, null, interviewer].reduce(say, [] as ChatMessage[]);

    expect(countUnread(messages, 0)).toBe(3);
    expect(countUnread(messages, 2)).toBe(1);
    expect(countUnread(messages, 4)).toBe(0);
  });
});
