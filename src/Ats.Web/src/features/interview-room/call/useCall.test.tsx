// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalMedia } from '../lobby/useLocalMedia';
import type { CallSessionDeps } from './callSession';
import { connectToRoom, type RoomHubEvents } from './roomHub';
import { useCall } from './useCall';

const sessions = vi.hoisted(() => {
  const created: { start: () => Promise<void>; leave: () => void; setLocalTrack: () => void; setSharedScreen: () => void; sendChat: () => void; args: unknown[] }[] = [];
  class FakeCallSession {
    start = vi.fn(async () => undefined);
    leave = vi.fn();
    setLocalTrack = vi.fn();
    setSharedScreen = vi.fn();
    sendChat = vi.fn();
    args: unknown[];
    constructor(...args: unknown[]) {
      this.args = args;
      created.push(this);
    }
  }
  return { created, FakeCallSession };
});

vi.mock('./callSession', () => ({ CallSession: sessions.FakeCallSession }));
vi.mock('./roomHub', () => ({ connectToRoom: vi.fn() }));
vi.mock('./peerLink', () => ({ createPeerLink: vi.fn() }));

const noTracks: LocalMedia['tracks'] = { audio: null, video: null };

beforeEach(() => {
  sessions.created.length = 0;
});

describe('useCall', () => {
  it('should start one call and leave it when the screen goes away', () => {
    const { unmount } = renderHook(() => useCall('room-1', noTracks, null));
    const [session] = sessions.created;
    expect(session.start).toHaveBeenCalledOnce();

    unmount();

    expect(session.leave).toHaveBeenCalled();
  });

  it('should hand device changes and a shared screen to the running call', () => {
    // Arrange
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const camera = { kind: 'video' } as MediaStreamTrack;
    const screen = { kind: 'video' } as MediaStreamTrack;
    const { rerender } = renderHook(({ tracks, screen }) => useCall('room-1', tracks, screen), {
      initialProps: { tracks: noTracks, screen: null as MediaStreamTrack | null },
    });

    // Act
    rerender({ tracks: { audio: microphone, video: camera }, screen });

    // Assert
    const [session] = sessions.created;
    expect(session.setLocalTrack).toHaveBeenCalledWith('audio', microphone);
    expect(session.setLocalTrack).toHaveBeenCalledWith('video', camera);
    expect(session.setSharedScreen).toHaveBeenLastCalledWith(screen);
    expect(sessions.created).toHaveLength(1);
  });

  it('should hand a chat message to the running call', () => {
    const { result } = renderHook(() => useCall('room-1', noTracks, null));

    result.current.sendChat('merhaba');

    expect(sessions.created[0].sendChat).toHaveBeenCalledWith('merhaba');
  });

  it('should hand the move choice to the call and what it claims to the connection', () => {
    renderHook(() => useCall('room-1', noTracks, null, true));
    const [session] = sessions.created;
    const [deps, , isMovingHere] = session.args as [CallSessionDeps, unknown, boolean];
    const events = {} as RoomHubEvents;
    const signal = new AbortController().signal;
    const claim = { resumeSessionId: null, isMovingHere: true };

    void deps.connect(events, signal, claim);

    expect(isMovingHere).toBe(true);
    expect(connectToRoom).toHaveBeenCalledWith('room-1', events, signal, claim);
  });
});
