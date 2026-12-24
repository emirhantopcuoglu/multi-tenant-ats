import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chatChannel, FLOOD_WINDOW_MS, MAX_CHAT_LENGTH, MAX_MESSAGES_PER_WINDOW } from './chatChannel';

function fakeChannel(readyState: RTCDataChannelState = 'open') {
  const fake = { readyState, send: vi.fn(), close: vi.fn(), onopen: null as (() => void) | null, onmessage: null as ((event: { data: unknown }) => void) | null };
  return { ...fake, asChannel: () => fake as unknown as RTCDataChannel, fake };
}

function openChat() {
  const onMessage = vi.fn();
  const chat = chatChannel(onMessage);
  const { fake, asChannel } = fakeChannel();
  chat.use(asChannel());
  const receive = (data: unknown) => fake.onmessage!({ data });
  return { chat, fake, onMessage, receive };
}

describe('chatChannel', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should pass text on in both directions', () => {
    const { chat, fake, onMessage, receive } = openChat();

    chat.send('merhaba');
    receive('selam');

    expect(fake.send).toHaveBeenCalledWith('merhaba');
    expect(onMessage).toHaveBeenCalledWith('selam');
  });

  it('should keep what is written before the other side is connected, and send it in order once they are', () => {
    const chat = chatChannel(vi.fn());
    chat.send('first');
    const { fake, asChannel } = fakeChannel('connecting');
    chat.use(asChannel());
    chat.send('second');
    expect(fake.send).not.toHaveBeenCalled();

    fake.readyState = 'open';
    fake.onopen!();

    expect(fake.send.mock.calls).toEqual([['first'], ['second']]);
  });

  it('should send it at once over a channel that is already open', () => {
    const chat = chatChannel(vi.fn());
    chat.send('first');
    const { fake, asChannel } = fakeChannel();

    chat.use(asChannel());

    expect(fake.send).toHaveBeenCalledExactlyOnceWith('first');
  });

  it('should turn down a second channel from the same person', () => {
    const { chat, fake } = openChat();
    const second = fakeChannel();

    chat.use(second.asChannel());

    expect(second.fake.close).toHaveBeenCalled();
    expect(second.fake.onmessage).toBeNull();
    expect(fake.close).not.toHaveBeenCalled();
  });

  it('should drop what the page itself would never send', () => {
    const { onMessage, receive } = openChat();

    for (const data of ['', '  \n ', 'a'.repeat(MAX_CHAT_LENGTH + 1), new ArrayBuffer(8), null]) receive(data);
    expect(onMessage).not.toHaveBeenCalled();

    receive('a'.repeat(MAX_CHAT_LENGTH));
    expect(onMessage).toHaveBeenCalledOnce();
  });

  it('should drop a flood and listen again afterwards', () => {
    const { onMessage, receive } = openChat();

    for (let sent = 0; sent < 5 * MAX_MESSAGES_PER_WINDOW; sent++) receive('spam');
    expect(onMessage).toHaveBeenCalledTimes(MAX_MESSAGES_PER_WINDOW);

    vi.advanceTimersByTime(FLOOD_WINDOW_MS);
    receive('sorry');
    expect(onMessage).toHaveBeenLastCalledWith('sorry');
  });
});
