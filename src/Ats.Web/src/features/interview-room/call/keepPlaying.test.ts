// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { keepPlaying, RESUME_AFTER_MS } from './keepPlaying';

const play = vi.fn<() => Promise<void>>();

function videoPausedByTheBrowser() {
  const video = document.createElement('video');
  video.play = play;
  const stop = keepPlaying(video);
  video.dispatchEvent(new Event('pause'));
  return { stop };
}

describe('keepPlaying', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    play.mockReset();
    play.mockResolvedValue();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('should start again after a pause, but leave the browser a moment', async () => {
    videoPausedByTheBrowser();

    await vi.advanceTimersByTimeAsync(RESUME_AFTER_MS - 1);
    expect(play).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    expect(play).toHaveBeenCalledOnce();
  });

  it('should go on trying until the browser lets it play', async () => {
    play.mockRejectedValueOnce(new DOMException('', 'NotAllowedError'));
    videoPausedByTheBrowser();

    await vi.advanceTimersByTimeAsync(10 * RESUME_AFTER_MS);

    expect(play).toHaveBeenCalledTimes(2);
  });

  it('should leave it alone once the call is over', async () => {
    const { stop } = videoPausedByTheBrowser();

    stop();
    await vi.advanceTimersByTimeAsync(RESUME_AFTER_MS);

    expect(play).not.toHaveBeenCalled();
  });

  it('should not try again when the call ends during a try', async () => {
    let refuse!: (reason: unknown) => void;
    play.mockReturnValueOnce(new Promise((_, reject) => (refuse = reject)));
    const { stop } = videoPausedByTheBrowser();
    await vi.advanceTimersByTimeAsync(RESUME_AFTER_MS);

    stop();
    refuse(new DOMException('', 'AbortError'));
    await vi.advanceTimersByTimeAsync(10 * RESUME_AFTER_MS);

    expect(play).toHaveBeenCalledOnce();
  });
});
