// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useScreenWakeLock } from './useScreenWakeLock';

const release = vi.fn(async () => undefined);
const request = vi.fn(async () => ({ release }));

/* The browser lets go of the lock itself whenever the page is hidden. */
async function pageBecomes(visibilityState: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibilityState);
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
}

describe('useScreenWakeLock', () => {
  beforeEach(() => {
    request.mockClear();
    release.mockClear();
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'wakeLock');
  });

  it('should keep the screen on only while it is asked to', async () => {
    const { rerender } = renderHook(({ isActive }) => useScreenWakeLock(isActive), {
      initialProps: { isActive: true },
    });
    await act(async () => undefined);
    expect(request).toHaveBeenCalledExactlyOnceWith('screen');
    expect(release).not.toHaveBeenCalled();

    rerender({ isActive: false });

    expect(release).toHaveBeenCalledOnce();
  });

  it('should ask again when the person comes back from another app', async () => {
    renderHook(() => useScreenWakeLock(true));

    await pageBecomes('hidden');
    expect(request).toHaveBeenCalledTimes(1);
    await pageBecomes('visible');

    expect(request).toHaveBeenCalledTimes(2);
  });

  it('should give back a lock that is granted after the call is over', async () => {
    let grant = () => {};
    request.mockReturnValueOnce(new Promise((resolve) => (grant = () => resolve({ release }))));
    const { unmount } = renderHook(() => useScreenWakeLock(true));

    unmount();
    await act(async () => grant());

    expect(release).toHaveBeenCalledOnce();
  });

  it('should stop asking once the call is over', async () => {
    const { unmount } = renderHook(() => useScreenWakeLock(true));

    unmount();
    await pageBecomes('visible');

    expect(request).toHaveBeenCalledOnce();
  });

  it('should carry on when the phone refuses, as it does to save battery', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    request.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));

    renderHook(() => useScreenWakeLock(true));
    await act(async () => undefined);

    expect(warn).toHaveBeenCalledOnce();
  });

  it('should do nothing in a browser without it', () => {
    Reflect.deleteProperty(navigator, 'wakeLock');

    expect(() => renderHook(() => useScreenWakeLock(true))).not.toThrow();
  });
});
