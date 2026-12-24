export const MAX_CHAT_LENGTH = 2_000;
// More than anyone types, so only a page made to flood the others reaches it.
export const MAX_MESSAGES_PER_WINDOW = 30;
export const FLOOD_WINDOW_MS = 10_000;

/* Text to and from one other participant, over the call's own connection: the server never sees it. */
export function chatChannel(onMessage: (text: string) => void) {
  const waiting: string[] = [];
  const isAllowed = messageGate();
  let channel: RTCDataChannel | null = null;

  function sendWaiting() {
    if (channel?.readyState !== 'open') return;
    for (const text of waiting.splice(0)) channel.send(text);
  }

  return {
    use(opened: RTCDataChannel) {
      if (channel !== null) {
        opened.close();
        return;
      }
      channel = opened;
      channel.onopen = sendWaiting;
      channel.onmessage = ({ data }) => {
        if (isAllowed(data)) onMessage(data);
      };
      sendWaiting();
    },
    // Someone who is still connecting gets it once they are.
    send(text: string) {
      waiting.push(text);
      sendWaiting();
    },
  };
}

/* The page at the other end may be changed by its user, so what it sends is checked here again. */
function messageGate() {
  let windowStartMs = 0;
  let messagesInWindow = 0;
  return (data: unknown): data is string => {
    const nowMs = performance.now();
    if (nowMs - windowStartMs >= FLOOD_WINDOW_MS) {
      windowStartMs = nowMs;
      messagesInWindow = 0;
    }
    messagesInWindow += 1;
    if (messagesInWindow > MAX_MESSAGES_PER_WINDOW) return false;
    return typeof data === 'string' && data.trim() !== '' && data.length <= MAX_CHAT_LENGTH;
  };
}
