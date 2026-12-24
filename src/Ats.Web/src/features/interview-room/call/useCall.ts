import { useEffect, useRef, useState } from 'react';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CallSession, type CallState } from './callSession';
import { createPeerLink } from './peerLink';
import { connectToRoom } from './roomHub';

/* One attempt per mount: a new attempt means a new key on the component that uses this. */
export function useCall(
  roomToken: string,
  tracks: LocalMedia['tracks'],
  sharedScreen: MediaStreamTrack | null,
  isMovingHere = false,
) {
  const [state, setState] = useState<CallState>({ status: 'connecting' });
  const sessionRef = useRef<CallSession | null>(null);
  const initialTracksRef = useRef(tracks);

  useEffect(() => {
    const session = new CallSession(
      {
        connect: (events, signal, claim) => connectToRoom(roomToken, events, signal, claim),
        createLink: createPeerLink,
        onChange: setState,
      },
      initialTracksRef.current,
      isMovingHere,
    );
    sessionRef.current = session;
    void session.start();
    return () => session.leave();
  }, [roomToken, isMovingHere]);

  useEffect(() => sessionRef.current?.setLocalTrack('audio', tracks.audio), [tracks.audio]);
  useEffect(() => sessionRef.current?.setLocalTrack('video', tracks.video), [tracks.video]);
  useEffect(() => sessionRef.current?.setSharedScreen(sharedScreen), [sharedScreen]);

  return {
    state,
    leave: () => sessionRef.current?.leave(),
    sendChat: (text: string) => sessionRef.current?.sendChat(text),
  };
}
