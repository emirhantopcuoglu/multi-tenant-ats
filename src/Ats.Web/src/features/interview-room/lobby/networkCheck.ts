import { getNetworkCheckRelay } from '../interviewRoomApi';
import { pingThroughRelay } from './relayLoopback';

export type RelayTransport = 'udp' | 'tcp';
export type NetworkVerdict = 'good' | 'slow' | 'tcpOnly' | 'blocked';

export interface NetworkCheckResult {
  verdict: NetworkVerdict;
  roundTripMs: number | null;
}

// UDP first: it is what a call uses when it can. TCP gets through more firewalls but lags more.
const TRANSPORTS: RelayTransport[] = ['udp', 'tcp'];

// Past this, people start talking over each other.
export const SLOW_ROUND_TRIP_MS = 300;

// Browsers treat a turn: address without a transport as UDP.
export function urlsForTransport(urls: string[], transport: RelayTransport): string[] {
  return urls.filter((url) => (new URLSearchParams(url.split('?')[1]).get('transport') ?? 'udp') === transport);
}

export function verdictOf(transport: RelayTransport, loopbackTimesMs: number[]): NetworkCheckResult {
  // Each ping goes to the relay and back twice: once out to the echo side, once on the way home.
  const roundTripMs = Math.round(medianOf(loopbackTimesMs) / 2);
  if (transport === 'tcp') return { verdict: 'tcpOnly', roundTripMs };
  return { verdict: roundTripMs > SLOW_ROUND_TRIP_MS ? 'slow' : 'good', roundTripMs };
}

/* TCP is tried only when UDP fails, since a call would use UDP whenever it works. */
export async function checkNetwork(roomToken: string): Promise<NetworkCheckResult> {
  const relay = await getNetworkCheckRelay(roomToken);
  for (const transport of TRANSPORTS) {
    const urls = urlsForTransport(relay.urls, transport);
    if (urls.length === 0) continue;
    const times = await pingThroughRelay({ urls, username: relay.username, credential: relay.credential });
    if (times !== null) return verdictOf(transport, times);
  }
  return { verdict: 'blocked', roundTripMs: null };
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
