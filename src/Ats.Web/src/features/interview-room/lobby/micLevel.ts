// Time-domain bytes are centred on 128, silence.
const SILENCE = 128;
// Speech rarely goes past a quarter of full scale, so the bar would barely move without this.
const SPEECH_GAIN = 4;
// Steps the bar can show; a level inside the same step doesn't re-render.
export const LEVEL_STEPS = 20;

/* RMS of one analyser frame, scaled for speech and rounded to a bar step, from 0 to 1. */
export function levelFromSamples(samples: Uint8Array): number {
  if (samples.length === 0) return 0;

  let sumOfSquares = 0;
  for (const sample of samples) {
    const centred = (sample - SILENCE) / SILENCE;
    sumOfSquares += centred * centred;
  }
  const rms = Math.sqrt(sumOfSquares / samples.length);
  const scaled = Math.min(1, rms * SPEECH_GAIN);
  return Math.round(scaled * LEVEL_STEPS) / LEVEL_STEPS;
}
