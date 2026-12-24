const TONE_HZ = 440;
const TONE_SECONDS = 0.8;
const TONE_VOLUME = 0.2;
const DEFAULT_SPEAKER = '';

/* Safari and older Firefox can't pick an output, so the speaker list is hidden there. */
export function canChooseSpeaker(): boolean {
  return typeof HTMLMediaElement !== 'undefined' && 'setSinkId' in HTMLMediaElement.prototype;
}

/* Null is the system's default output. */
export async function playThrough(element: HTMLMediaElement, speakerId: string | null): Promise<void> {
  if (canChooseSpeaker()) await element.setSinkId(speakerId ?? DEFAULT_SPEAKER);
}

/* A short tone, generated here so the page needs no sound file. It goes through an audio element
   because that is where the chosen output can be set. */
export async function playTestTone(speakerId: string | null): Promise<void> {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const output = context.createMediaStreamDestination();
  oscillator.frequency.value = TONE_HZ;
  gain.gain.setValueAtTime(TONE_VOLUME, context.currentTime);
  // Faded out, so the tone doesn't end with a click.
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + TONE_SECONDS);
  oscillator.connect(gain).connect(output);

  const audio = new Audio();
  audio.srcObject = output.stream;
  try {
    await playThrough(audio, speakerId);
    await audio.play();
    oscillator.start();
    oscillator.stop(context.currentTime + TONE_SECONDS);
    await new Promise((resolve) => oscillator.addEventListener('ended', resolve, { once: true }));
  } finally {
    audio.srcObject = null;
    await context.close();
  }
}
