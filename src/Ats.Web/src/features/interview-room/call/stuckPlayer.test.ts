import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECK_EVERY_MS, STUCK_CHECKS, watchPlayer } from './stuckPlayer';

interface FakePlayer {
  paused: boolean;
  readyState: number;
  currentTime: number;
  frames: number;
}

const HAVE_ENOUGH_DATA = 4;
let stop: () => void;

function watch(everySecond: Partial<FakePlayer> | ((player: FakePlayer) => void), start: Partial<FakePlayer> = {}) {
  const player = { paused: false, readyState: HAVE_ENOUGH_DATA, currentTime: 0, frames: 0, ...start };
  const video = Object.assign(player, { getVideoPlaybackQuality: () => ({ totalVideoFrames: player.frames }) });
  const onStuck = vi.fn();
  stop = watchPlayer(video as unknown as HTMLVideoElement, onStuck);
  const pass = (checks: number) => {
    for (let check = 0; check < checks; check++) {
      if (typeof everySecond === 'function') everySecond(player);
      vi.advanceTimersByTime(CHECK_EVERY_MS);
    }
  };
  return { player, onStuck, pass };
}

const getFrames = (player: FakePlayer) => void (player.frames += 20);
const play = (player: FakePlayer) => {
  getFrames(player);
  player.currentTime += 1;
};

describe('watchPlayer', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));
  afterEach(() => {
    stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  beforeEach(() => vi.stubGlobal('document', { hidden: false }));

  it('should tell when pictures come in and the player stands still', () => {
    const { onStuck, pass } = watch(getFrames);

    pass(STUCK_CHECKS - 1);
    expect(onStuck).not.toHaveBeenCalled();
    pass(1);
    expect(onStuck).toHaveBeenCalledOnce();
  });

  it('should tell when it never started, also without a picture', () => {
    const { onStuck, pass } = watch({}, { paused: true });

    pass(STUCK_CHECKS);

    expect(onStuck).toHaveBeenCalledOnce();
  });

  it('should leave a player alone that plays, or that has only a voice to play', () => {
    const playing = watch(play);
    playing.pass(20);
    stop();
    const voiceOnly = watch({});
    voiceOnly.pass(20);

    expect(playing.onStuck).not.toHaveBeenCalled();
    expect(voiceOnly.onStuck).not.toHaveBeenCalled();
  });

  it('should wait while nothing has arrived yet', () => {
    const { onStuck, pass } = watch({}, { paused: true, readyState: 0 });

    pass(20);

    expect(onStuck).not.toHaveBeenCalled();
  });

  it('should start counting again once it moved', () => {
    let second = 0;
    const { onStuck, pass } = watch((player) => (++second % STUCK_CHECKS === 0 ? play(player) : getFrames(player)));

    pass(20);

    expect(onStuck).not.toHaveBeenCalled();
  });

  // A phone stops the picture while the person is in another app.
  it('should not judge while the page is not on screen', () => {
    vi.stubGlobal('document', { hidden: true });
    const { onStuck, pass } = watch(getFrames);

    pass(20);

    expect(onStuck).not.toHaveBeenCalled();
  });
});
