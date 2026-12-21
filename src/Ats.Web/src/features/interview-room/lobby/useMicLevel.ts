import { useEffect, useState } from 'react';
import { levelFromSamples } from './micLevel';

const FFT_SIZE = 512;

/* Live microphone level from 0 to 1, read once per animation frame. 0 while there is no track. */
export function useMicLevel(track: MediaStreamTrack | null): number {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    if (track === null || typeof AudioContext === 'undefined') return;

    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = FFT_SIZE;
    context.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);

    let frame = requestAnimationFrame(function read() {
      analyser.getByteTimeDomainData(samples);
      setLevel(levelFromSamples(samples));
      frame = requestAnimationFrame(read);
    });

    return () => {
      cancelAnimationFrame(frame);
      setLevel(0);
      void context.close();
    };
  }, [track]);

  return level;
}
