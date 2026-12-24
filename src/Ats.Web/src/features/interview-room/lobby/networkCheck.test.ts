import { beforeEach, describe, expect, it, vi } from 'vitest';
import { checkNetwork, urlsForTransport, verdictOf } from './networkCheck';
import { pingThroughRelay } from './relayLoopback';

vi.mock('../interviewRoomApi', () => ({
  getNetworkCheckRelay: async () => ({
    urls: ['turn:turn.test:3478?transport=udp', 'turn:turn.test:3478?transport=tcp'],
    username: '1766400000:session',
    credential: 'signature',
  }),
}));
vi.mock('./relayLoopback', () => ({ pingThroughRelay: vi.fn() }));
const ping = vi.mocked(pingThroughRelay);

describe('urlsForTransport', () => {
  const urls = ['turn:turn.test:3478?transport=udp', 'turn:turn.test:3478?transport=tcp', 'turn:other.test:3478'];

  it('should pick the addresses for one transport', () => {
    expect(urlsForTransport(urls, 'tcp')).toEqual(['turn:turn.test:3478?transport=tcp']);
  });

  it('should count an address without a transport as UDP, as browsers do', () => {
    expect(urlsForTransport(urls, 'udp')).toEqual(['turn:turn.test:3478?transport=udp', 'turn:other.test:3478']);
  });
});

describe('verdictOf', () => {
  it('should halve the loopback time, since each ping crosses the relay twice', () => {
    expect(verdictOf([600, 590, 2000, 610, 580])).toBe('good');
    expect(verdictOf([620, 590, 2000, 610, 580])).toBe('slow');
  });

});

describe('checkNetwork', () => {
  beforeEach(() => ping.mockReset());

  it('should not try TCP when UDP gets through', async () => {
    ping.mockResolvedValueOnce([40, 40, 40]);

    const result = await checkNetwork('room-token');

    expect(result).toBe('good');
    expect(ping).toHaveBeenCalledOnce();
    expect(ping).toHaveBeenCalledWith({
      urls: ['turn:turn.test:3478?transport=udp'],
      username: '1766400000:session',
      credential: 'signature',
    });
  });

  it('should fall back to TCP when UDP is blocked', async () => {
    ping.mockResolvedValueOnce(null).mockResolvedValueOnce([60]);

    const result = await checkNetwork('room-token');

    expect(result).toBe('good');
    expect(ping).toHaveBeenLastCalledWith(expect.objectContaining({ urls: ['turn:turn.test:3478?transport=tcp'] }));
  });

  it('should report a network that reaches the relay on neither', async () => {
    ping.mockResolvedValue(null);

    expect(await checkNetwork('room-token')).toBe('blocked');
  });
});
