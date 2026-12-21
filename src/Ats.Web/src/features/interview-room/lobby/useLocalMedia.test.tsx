// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installFakeMediaDevices, removeFakeMediaDevices, type FakeTrack } from '@/test/fakeMediaDevices';
import { useLocalMedia } from './useLocalMedia';

async function started() {
  const hook = renderHook(() => useLocalMedia());
  await act(() => hook.result.current.start());
  return hook;
}

describe('useLocalMedia', () => {
  // Unmounted first: a page never outlives navigator.mediaDevices, and a late effect would find it gone.
  afterEach(() => {
    cleanup();
    removeFakeMediaDevices();
  });

  it('should not touch the camera until the user asks', () => {
    const devices = installFakeMediaDevices();

    renderHook(() => useLocalMedia());

    expect(devices.getUserMedia).not.toHaveBeenCalled();
  });

  it('should ask for camera and microphone in a single prompt', async () => {
    const devices = installFakeMediaDevices();

    const { result } = await started();

    expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
    expect(devices.getUserMedia).toHaveBeenCalledWith({ video: true, audio: true });
    expect(result.current.tracks.video).not.toBeNull();
    expect(result.current.tracks.audio).not.toBeNull();
    expect(result.current.status).toBe('ready');
  });

  it('should stop every track when the page is left, so the camera light goes out', async () => {
    const devices = installFakeMediaDevices();
    const { unmount } = await started();

    unmount();

    expect(devices.opened).toHaveLength(2);
    expect(devices.opened.every((track) => track.isStopped)).toBe(true);
  });

  it('should stop a track that arrives after the page was left', async () => {
    // Arrange: the user leaves while the permission prompt is still open.
    const devices = installFakeMediaDevices();
    const { result, unmount } = renderHook(() => useLocalMedia());
    const starting = result.current.start();

    // Act
    unmount();
    await act(() => starting);

    // Assert
    expect(devices.opened.every((track) => track.isStopped)).toBe(true);
  });

  it('should stop the camera track when the camera is turned off', async () => {
    const devices = installFakeMediaDevices();
    const { result } = await started();
    const camera = devices.opened.find((track) => track.kind === 'video') as FakeTrack;

    await act(() => result.current.setEnabled('video', false));

    expect(camera.isStopped).toBe(true);
    expect(result.current.tracks.video).toBeNull();
  });

  it('should reopen the chosen camera when it is turned back on', async () => {
    const devices = installFakeMediaDevices();
    const { result } = await started();
    await act(() => result.current.selectDevice('video', 'camera-2'));
    await act(() => result.current.setEnabled('video', false));

    await act(() => result.current.setEnabled('video', true));

    expect(devices.getUserMedia).toHaveBeenLastCalledWith({ video: { deviceId: { exact: 'camera-2' } } });
    expect(result.current.tracks.video?.getSettings().deviceId).toBe('camera-2');
  });

  it('should stop the old microphone before opening the new one', async () => {
    // Some phones refuse a second device of the same kind while the first is still open.
    const devices = installFakeMediaDevices();
    const { result } = await started();
    const oldMic = devices.opened.find((track) => track.kind === 'audio') as FakeTrack;

    await act(() => result.current.selectDevice('audio', 'mic-2'));

    expect(devices.runningAtEachCall.at(-1)).not.toContain(oldMic);
    expect(result.current.tracks.audio?.getSettings().deviceId).toBe('mic-2');
  });

  it('should keep the microphone working when there is no camera', async () => {
    installFakeMediaDevices({ video: 'NotFoundError' });

    const { result } = await started();

    expect(result.current.tracks.video).toBeNull();
    expect(result.current.errors.video).toBe('notFound');
    expect(result.current.tracks.audio).not.toBeNull();
    expect(result.current.errors.audio).toBeNull();
  });

  it('should not ask again after the user refused', async () => {
    const devices = installFakeMediaDevices({ video: 'NotAllowedError', audio: 'NotAllowedError' });

    const { result } = await started();

    expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
    expect(result.current.errors).toEqual({ video: 'denied', audio: 'denied' });
  });

  it('should show an unplugged camera as missing', async () => {
    const devices = installFakeMediaDevices();
    const { result } = await started();
    const camera = devices.opened.find((track) => track.kind === 'video') as FakeTrack;

    act(() => camera.unplug());

    expect(result.current.tracks.video).toBeNull();
    expect(result.current.errors.video).toBe('notFound');
  });
});
