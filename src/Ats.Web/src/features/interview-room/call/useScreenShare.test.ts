// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useScreenShare } from './useScreenShare';

function fakeScreen() {
  return Object.assign(new EventTarget(), { kind: 'video', contentHint: '', stop: vi.fn() });
}

type FakeScreen = ReturnType<typeof fakeScreen>;

/* The browser's dialog, answered by the test. */
function installPicker() {
  const answers: { pick: (screen: FakeScreen) => void; fail: (name: string) => void }[] = [];
  const getDisplayMedia = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        answers.push({
          pick: (screen) => resolve({ getVideoTracks: () => [screen] }),
          fail: (name) => reject(new DOMException('', name)),
        });
      }),
  );
  Object.defineProperty(navigator, 'mediaDevices', { value: { getDisplayMedia }, configurable: true });
  return { getDisplayMedia, answers };
}

function setUp() {
  const picker = installPicker();
  const { result, unmount } = renderHook(() => useScreenShare());
  const open = () => act(async () => void result.current.start());
  const pick = (screen: FakeScreen) => act(async () => picker.answers.at(-1)!.pick(screen));
  const fail = (name: string) => act(async () => picker.answers.at(-1)!.fail(name));
  return { ...picker, result, unmount, open, pick, fail };
}

describe('useScreenShare', () => {
  afterEach(() => {
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });

  it.each([
    ['has no devices at all', undefined],
    ["can't show the screen, like a phone", { getUserMedia: vi.fn() }],
  ])('should not be offered where the browser %s', (_, mediaDevices) => {
    Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true });

    expect(renderHook(() => useScreenShare()).result.current.isSupported).toBe(false);
  });

  it('should share what the person picked, without its sound and with letters kept sharp', async () => {
    const share = setUp();
    const screen = fakeScreen();

    await share.open();
    await share.pick(screen);

    expect(share.result.current).toMatchObject({ isSupported: true, track: screen, hasFailed: false });
    expect(screen.contentHint).toBe('detail');
    expect(share.getDisplayMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: false }));
  });

  it('should let go of the screen when the person stops', async () => {
    const share = setUp();
    const screen = fakeScreen();
    await share.open();
    await share.pick(screen);

    act(() => share.result.current.stop());

    expect(screen.stop).toHaveBeenCalled();
    expect(share.result.current.track).toBeNull();
  });

  it("should notice when it is stopped from the browser's own bar", async () => {
    const share = setUp();
    const screen = fakeScreen();
    await share.open();
    await share.pick(screen);

    act(() => void screen.dispatchEvent(new Event('ended')));

    expect(share.result.current.track).toBeNull();
  });

  it('should let go of a screen that was picked after the call ended', async () => {
    const share = setUp();
    const screen = fakeScreen();
    await share.open();

    act(() => share.result.current.stop());
    await share.pick(screen);

    expect(screen.stop).toHaveBeenCalled();
    expect(share.result.current.track).toBeNull();
  });

  it('should let go of the screen when the page goes away', async () => {
    const share = setUp();
    const screen = fakeScreen();
    await share.open();
    await share.pick(screen);

    share.unmount();

    expect(screen.stop).toHaveBeenCalled();
  });

  it('should open the dialog only once at a time', async () => {
    const share = setUp();

    await share.open();
    await share.open();
    expect(share.getDisplayMedia).toHaveBeenCalledOnce();

    await share.fail('NotAllowedError');
    await share.open();
    expect(share.getDisplayMedia).toHaveBeenCalledTimes(2);
  });

  it('should stay quiet when the person closes the dialog without picking', async () => {
    const share = setUp();

    await share.open();
    await share.fail('NotAllowedError');

    expect(share.result.current).toMatchObject({ track: null, hasFailed: false });
  });

  it('should say when the screen could not be shared, until it is closed or tried again', async () => {
    const share = setUp();
    await share.open();
    await share.fail('NotReadableError');
    expect(share.result.current.hasFailed).toBe(true);

    act(() => share.result.current.dismissError());
    expect(share.result.current.hasFailed).toBe(false);

    await share.open();
    await share.fail('NotReadableError');
    await share.open();
    expect(share.result.current.hasFailed).toBe(false);
  });
});
