import { useCallback, useEffect, useRef, useState } from 'react';
import { playThrough } from '../lobby/speakerTest';
import { keepPlaying } from './keepPlaying';
import { watchPlayer } from './stuckPlayer';

interface StreamVideoProps {
  stream: MediaStream | null;
  speakerId: string | null;
  className: string;
}

export function StreamVideo(props: StreamVideoProps) {
  const [rebuilds, setRebuilds] = useState(0);
  const rebuild = useCallback(() => {
    console.warn('Interview room: a player got stuck and is built anew');
    setRebuilds((count) => count + 1);
  }, []);
  return <StreamPlayer key={rebuilds} {...props} onStuck={rebuild} />;
}

function StreamPlayer({ stream, speakerId, className, onStuck }: StreamVideoProps & { onStuck(): void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);
  useEffect(() => keepPlaying(videoRef.current!), []);
  useEffect(() => watchPlayer(videoRef.current!, onStuck), [onStuck]);
  useEffect(() => {
    playThrough(videoRef.current!, speakerId).catch((error) =>
      console.warn('Interview room: the chosen speaker could not be used', error),
    );
  }, [speakerId]);
  return <video ref={videoRef} autoPlay playsInline className={className} />;
}
