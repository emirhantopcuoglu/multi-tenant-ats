// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalMedia } from '../lobby/useLocalMedia';
import type { CallSessionDeps } from './callSession';
import { connectToRoom, type RoomHubEvents } from './roomHub';
import { useCall } from './useCall';

const sessions = vi.hoisted(() => {
  const created: { start: () => Promise<void>; leave: () => void; setLocalTrack: () => void; args: unknown[] }[] = [];
  class FakeCallSession {
    start = vi.fn(async () => undefined);
    leave = vi.fn();
    setLocalTrack = vi.fn();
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
    const { unmount } = renderHook(() => useCall('room-1', noTracks));
    const [session] = sessions.created;
    expect(session.start).toHaveBeenCalledOnce();

    unmount();

    expect(session.leave).toHaveBeenCalled();
  });

  it('should hand device changes to the running call', () => {
    // Arrange
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const camera = { kind: 'video' } as MediaStreamTrack;
    const { rerender } = renderHook(({ tracks }) => useCall('room-1', tracks), {
      initialProps: { tracks: noTracks },
    });

    // Act
    rerender({ tracks: { audio: microphone, video: camera } });

    // Assert
    const [session] = sessions.created;
    expect(session.setLocalTrack).toHaveBeenCalledWith('audio', microphone);
    expect(session.setLocalTrack).toHaveBeenCalledWith('video', camera);
    expect(sessions.created).toHaveLength(1);
  });

  it('should hand the move choice to the call and what it claims to the connection', () => {
    renderHook(() => useCall('room-1', noTracks, true));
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
