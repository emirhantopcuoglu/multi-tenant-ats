import dgram from 'node:dgram';
import { networkInterfaces } from 'node:os';

// Where docker-compose.yml publishes the relay.
const RELAY = { host: '127.0.0.1', port: 3478 };
// Packets wait this long for their turn before the line drops them, much like in a home router.
const LONGEST_WAIT_MS = 400;

/* Not localhost: with camera access, Chrome on Windows can't reach that over UDP. */
function ownAddress(): string {
  const addresses = Object.values(networkInterfaces()).flatMap((list) => list ?? []);
  return addresses.find(({ family, internal }) => family === 'IPv4' && !internal)!.address;
}

/* Carries one person's media between their browser and the relay, so a test can narrow their upload. */
export async function openSlowLine() {
  const host = ownAddress();
  const browserSide = dgram.createSocket('udp4');
  // The relay tells its clients apart by address, so each of the browser's sockets gets its own.
  const relaySides = new Map<string, dgram.Socket>();
  let uploadKbps = Infinity;
  let freeAt = 0;
  let isClosed = false;

  function relaySideFor({ address, port }: dgram.RemoteInfo): dgram.Socket {
    const existing = relaySides.get(`${address}:${port}`);
    if (existing) return existing;
    const relaySide = dgram.createSocket('udp4');
    relaySide.on('message', (packet) => browserSide.send(packet, port, address));
    relaySides.set(`${address}:${port}`, relaySide);
    return relaySide;
  }

  browserSide.on('message', (packet, sender) => {
    const now = performance.now();
    const startsAt = Math.max(now, freeAt);
    if (startsAt - now > LONGEST_WAIT_MS) return;
    freeAt = startsAt + (packet.length * 8) / uploadKbps;
    const relaySide = relaySideFor(sender);
    setTimeout(() => {
      if (!isClosed) relaySide.send(packet, RELAY.port, RELAY.host);
    }, freeAt - now);
  });
  await new Promise<void>((resolve) => browserSide.bind(0, host, resolve));
  const { port } = browserSide.address();

  return {
    /* Passes a hub message on, with this line in place of the relay's address. */
    reroute: (message: string | Buffer) =>
      String(message).replace(/"urls":\[[^\]]*\]/, `"urls":["turn:${host}:${port}?transport=udp"]`),
    limitUpload: (kbps: number) => {
      uploadKbps = kbps;
    },
    close: () => {
      isClosed = true;
      for (const socket of [browserSide, ...relaySides.values()]) socket.close();
    },
  };
}
