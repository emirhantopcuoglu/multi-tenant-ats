import dgram from 'node:dgram';
import { networkInterfaces } from 'node:os';
import type { Page, WebSocketRoute } from '@playwright/test';

// Where docker-compose.yml publishes the relay.
const RELAY = { host: '127.0.0.1', port: 3478 };
// Packets wait this long for their turn before the line drops them, much like in a home router.
const LONGEST_WAIT_MS = 400;
const TICKET_REQUESTS = '**/interview-room/*/ticket';

/* Not localhost: with camera access, Chrome on Windows can't reach that over UDP. */
function ownAddress(): string {
  const addresses = Object.values(networkInterfaces()).flatMap((list) => list ?? []);
  return addresses.find(({ family, internal }) => family === 'IPv4' && !internal)!.address;
}

/* Carries one person's media between their browser and the relay. */
async function openMediaLine() {
  const host = ownAddress();
  const browserSide = dgram.createSocket('udp4');
  // The relay tells its clients apart by address, so each of the browser's sockets gets its own.
  const relaySides = new Map<string, dgram.Socket>();
  // What the browser had open on a network it has left; none of it works on the next one.
  const leftBehind = new Set<string>();
  let uploadKbps = Infinity;
  let freeAt = 0;
  let isAway = false;
  let isClosed = false;

  const addressOf = ({ address, port }: dgram.RemoteInfo) => `${address}:${port}`;
  const isCutOff = (browserAddress: string) => isAway || leftBehind.has(browserAddress);

  function relaySideFor(browser: dgram.RemoteInfo): dgram.Socket {
    const existing = relaySides.get(addressOf(browser));
    if (existing) return existing;
    const relaySide = dgram.createSocket('udp4');
    relaySide.on('message', (packet) => {
      if (!isCutOff(addressOf(browser))) browserSide.send(packet, browser.port, browser.address);
    });
    relaySides.set(addressOf(browser), relaySide);
    return relaySide;
  }

  browserSide.on('message', (packet, sender) => {
    if (isCutOff(addressOf(sender))) return;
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
    leaveNetwork: () => {
      isAway = true;
      for (const browserAddress of relaySides.keys()) leftBehind.add(browserAddress);
    },
    joinAnotherNetwork: () => {
      isAway = false;
    },
    close: () => {
      isClosed = true;
      for (const socket of [browserSide, ...relaySides.values()]) socket.close();
    },
  };
}

/* Puts one person's network in the test's hands: their media and their connection to the server. To be called
   before they open the room. */
export async function putOnOwnLine(page: Page) {
  const media = await openMediaLine();
  let hubConnection: WebSocketRoute | undefined;
  let offersSent = 0;
  let isAway = false;

  await page.routeWebSocket(/\/hubs\/interview-room/, (connection) => {
    const server = connection.connectToServer();
    hubConnection = connection;
    connection.onMessage((message) => {
      if (String(message).includes('"type":"offer"')) offersSent++;
      server.send(message);
    });
    server.onMessage((message) => connection.send(media.reroute(message)));
    // A network that goes away tells nobody: the server goes on sending to this connection.
    connection.onClose((code, reason) => {
      if (!isAway) void server.close({ code, reason });
    });
  });

  return {
    offersSent: () => offersSent,
    limitUpload: media.limitUpload,
    leaveNetwork: async () => {
      isAway = true;
      media.leaveNetwork();
      await page.route(TICKET_REQUESTS, (route) => route.abort());
      await hubConnection?.close();
    },
    joinAnotherNetwork: async () => {
      isAway = false;
      media.joinAnotherNetwork();
      await page.unroute(TICKET_REQUESTS);
    },
    close: media.close,
  };
}
