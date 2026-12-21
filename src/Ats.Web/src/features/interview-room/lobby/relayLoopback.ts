const CONNECT_TIMEOUT_MS = 8000;
const PING_TIMEOUT_MS = 2000;
const PING_COUNT = 5;

export function canUseRelay(): boolean {
  return typeof RTCPeerConnection === 'function';
}

/* Two connections in this page, both forced through the relay, so the data takes the path a call would.
   Resolves with each ping's time there and back, or null if they never connect. */
export async function pingThroughRelay(server: RTCIceServer): Promise<number[] | null> {
  const config: RTCConfiguration = { iceServers: [server], iceTransportPolicy: 'relay' };
  const sender = new RTCPeerConnection(config);
  const echo = new RTCPeerConnection(config);
  try {
    echo.ondatachannel = ({ channel }) => {
      channel.onmessage = ({ data }) => channel.send(data);
    };
    const channel = sender.createDataChannel('network-check');
    const isOpen = waitForOpen(channel);
    await connect(sender, echo);
    if (!(await isOpen)) return null;
    const times = await pingTimes(channel);
    return times.length > 0 ? times : null;
  } finally {
    // Closing while the credential is still valid also frees the relay's slot right away.
    sender.close();
    echo.close();
  }
}

/* A candidate can arrive before the other side has the description it belongs to, so it waits for it. */
async function connect(sender: RTCPeerConnection, echo: RTCPeerConnection) {
  const echoHasOffer = deferred();
  const senderHasAnswer = deferred();
  forwardCandidates(sender, echo, echoHasOffer.promise);
  forwardCandidates(echo, sender, senderHasAnswer.promise);

  await sender.setLocalDescription();
  await echo.setRemoteDescription(sender.localDescription!);
  echoHasOffer.resolve();
  await echo.setLocalDescription();
  await sender.setRemoteDescription(echo.localDescription!);
  senderHasAnswer.resolve();
}

function forwardCandidates(from: RTCPeerConnection, to: RTCPeerConnection, isReady: Promise<void>) {
  from.onicecandidate = ({ candidate }) => {
    if (candidate === null) return;
    void isReady.then(() => (to.signalingState === 'closed' ? undefined : to.addIceCandidate(candidate)));
  };
}

function waitForOpen(channel: RTCDataChannel): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(false), CONNECT_TIMEOUT_MS);
    channel.onopen = () => {
      clearTimeout(timer);
      resolve(true);
    };
  });
}

/* Stops at the first lost ping; what came back before it still counts. */
async function pingTimes(channel: RTCDataChannel): Promise<number[]> {
  const times: number[] = [];
  for (let index = 0; index < PING_COUNT; index++) {
    const sentAt = performance.now();
    const isEchoed = await new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), PING_TIMEOUT_MS);
      channel.onmessage = () => {
        clearTimeout(timer);
        resolve(true);
      };
      channel.send(String(index));
    });
    if (!isEchoed) break;
    times.push(performance.now() - sentAt);
  }
  return times;
}

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((settle) => (resolve = settle));
  return { promise, resolve };
}
