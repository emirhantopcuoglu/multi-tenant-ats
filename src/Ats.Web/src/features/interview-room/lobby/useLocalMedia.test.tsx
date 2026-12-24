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
    installFakeMediaDevices();
    const { result } = await started();
    await act(() => result.current.selectDevice('video', 'camera-2'));
    await act(() => result.current.setEnabled('video', false));

    await act(() => result.current.setEnabled('video', true));

    expect(result.current.tracks.video?.getSettings().deviceId).toBe('camera-2');
  });

  it('should turn on another microphone when the chosen one was unplugged', async () => {
    // A headset that dies in the middle of a call, where there is no device list.
    const devices = installFakeMediaDevices();
    const { result } = await started();
    await act(() => result.current.selectDevice('audio', 'mic-2'));
    devices.unplugged.add('mic-2');
    act(() => devices.opened.at(-1)!.unplug());
    expect(result.current.errors.audio).toBe('notFound');

    await act(() => result.current.setEnabled('audio', true));

    expect(result.current.tracks.audio?.getSettings().deviceId).toBe('mic-1');
    expect(result.current.errors.audio).toBeNull();
  });

  it('should stop the old microphone before opening the new one', async () => {
    // Some phones refuse a second device of the same kind while the first is still open.
    const devices = installFakeMediaDevices();
    const { result } = await started();
    const oldMic = devices.opened.find((track) => track.kind === 'audio') as FakeTrack;

    await act(() => result.current.selectDevice('audio', 'mic-2'));

    expect(devices.getUserMedia).toHaveBeenLastCalledWith({ audio: { deviceId: { exact: 'mic-2' } } });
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

  it('should turn everything off on stop, so the camera light goes out', async () => {
    const devices = installFakeMediaDevices();
    const { result } = await started();

    act(() => result.current.stop());

    expect(devices.opened.every((track) => track.isStopped)).toBe(true);
    expect(result.current.tracks).toEqual({ video: null, audio: null });
    expect(result.current.status).toBe('idle');
  });

  it('should close a camera that opens after everything was turned off', async () => {
    // The call ends while the person is just turning their camera on.
    const devices = installFakeMediaDevices();
    const { result } = await started();
    await act(() => result.current.setEnabled('video', false));

    await act(async () => {
      const turningOn = result.current.setEnabled('video', true);
      result.current.stop();
      await turningOn;
    });

    expect(devices.opened).toHaveLength(3);
    expect(devices.opened.every((track) => track.isStopped)).toBe(true);
    expect(result.current.tracks.video).toBeNull();
  });

  it('should stay off when it is stopped while the devices are still opening', async () => {
    const devices = installFakeMediaDevices();
    const { result } = renderHook(() => useLocalMedia());

    let isOpen: boolean | undefined;
    await act(async () => {
      const opening = result.current.resume();
      result.current.stop();
      isOpen = await opening;
    });

    expect(isOpen).toBe(false);
    expect(devices.opened).toHaveLength(2);
    expect(devices.opened.every((track) => track.isStopped)).toBe(true);
    expect(result.current.status).toBe('idle');
    expect(result.current.tracks).toEqual({ video: null, audio: null });
  });

  it('should keep the same stop, so an effect that calls it does not turn the devices off again', async () => {
    installFakeMediaDevices();
    const { result } = renderHook(() => useLocalMedia());
    const { stop } = result.current;

    await act(() => result.current.start());

    expect(result.current.stop).toBe(stop);
  });

  describe('resume', () => {
    it('should open both the first time', async () => {
      const devices = installFakeMediaDevices();
      const { result } = renderHook(() => useLocalMedia());

      const isOpen = await act(() => result.current.resume());

      expect(isOpen).toBe(true);
      expect(devices.getUserMedia).toHaveBeenCalledExactlyOnceWith({ video: true, audio: true });
    });

    it('should open the devices chosen before, or others if those are gone', async () => {
      const devices = installFakeMediaDevices();
      const { result } = await started();
      await act(() => result.current.selectDevice('video', 'camera-2'));
      act(() => result.current.stop());

      await act(() => result.current.resume());

      expect(devices.getUserMedia).toHaveBeenLastCalledWith({
        video: { deviceId: { ideal: 'camera-2' } },
        audio: { deviceId: { ideal: 'mic-1' } },
      });
      expect(result.current.tracks.video?.getSettings().deviceId).toBe('camera-2');
      expect(result.current.status).toBe('ready');
    });

    it('should leave off what the person had turned off', async () => {
      const devices = installFakeMediaDevices();
      const { result } = await started();
      await act(() => result.current.setEnabled('video', false));
      act(() => result.current.stop());

      await act(() => result.current.resume());

      expect(devices.getUserMedia).toHaveBeenLastCalledWith({ audio: { deviceId: { ideal: 'mic-1' } } });
      expect(result.current.tracks.video).toBeNull();
      expect(result.current.tracks.audio).not.toBeNull();
    });

    it('should ask for nothing when both were turned off', async () => {
      const devices = installFakeMediaDevices();
      const { result } = await started();
      await act(() => result.current.setEnabled('video', false));
      await act(() => result.current.setEnabled('audio', false));
      act(() => result.current.stop());

      await act(() => result.current.resume());

      expect(devices.getUserMedia).toHaveBeenCalledTimes(1);
      expect(result.current.status).toBe('ready');
    });

    it('should open both again once the person has tested both again', async () => {
      installFakeMediaDevices();
      const { result } = await started();
      await act(() => result.current.setEnabled('video', false));
      act(() => result.current.stop());
      await act(() => result.current.start());
      expect(result.current.tracks.video).not.toBeNull();
      act(() => result.current.stop());

      await act(() => result.current.resume());

      expect(result.current.tracks.video).not.toBeNull();
      expect(result.current.tracks.audio).not.toBeNull();
    });
  });

  it('should use the chosen speaker while it is plugged in, and the default one otherwise', async () => {
    const devices = installFakeMediaDevices();
    const { result } = await started();
    const plugOrUnplug = async () => {
      const [, listener] = devices.addEventListener.mock.calls.find(([type]) => type === 'devicechange')!;
      await act(async () => listener());
    };
    const all = await devices.enumerateDevices();
    expect(result.current.speakerId).toBeNull();

    act(() => result.current.selectSpeaker('speaker-2'));
    expect(result.current.speakerId).toBe('speaker-2');

    devices.enumerateDevices.mockResolvedValue(all.filter((device) => device.deviceId !== 'speaker-2'));
    await plugOrUnplug();
    expect(result.current.speakerId).toBeNull();

    devices.enumerateDevices.mockResolvedValue(all);
    await plugOrUnplug();
    expect(result.current.speakerId).toBe('speaker-2');
  });

  it('should say again why a device does not open on every try, also after the note was closed', async () => {
    installFakeMediaDevices({ video: 'NotReadableError' });
    const { result } = await started();
    expect(result.current.errors.video).toBe('inUse');

    act(() => result.current.dismissError('video'));
    expect(result.current.errors).toEqual({ video: null, audio: null });

    await act(() => result.current.setEnabled('video', true));
    expect(result.current.errors.video).toBe('inUse');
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
