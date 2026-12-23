// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { LocalMedia } from '../lobby/useLocalMedia';
import type { CallEnd } from './callEnd';
import { CallScreen } from './CallScreen';
import type { CallPeer, CallState } from './callSession';
import { useCall } from './useCall';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('./useCall', () => ({ useCall: vi.fn() }));
vi.mock('../interviewRoomApi', () => ({ endRoomForEveryone: vi.fn() }));
const leave = vi.fn();

const peer = (changes: Partial<CallPeer> = {}): CallPeer => ({
  sessionId: 'a',
  role: 'Interviewer',
  isConnected: true,
  isCameraOn: true,
  stream: null,
  connectionState: 'connected',
  ...changes,
});
const joinedWith = (...peers: CallPeer[]): CallState => ({ status: 'joined', peers, isReconnecting: false });
const interviewerTile = () => screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' });

function renderCall(
  state: CallState,
  tracks: LocalMedia['tracks'] = { audio: null, video: null },
  canEndForEveryone = false,
) {
  vi.mocked(useCall).mockReturnValue({ state, leave });
  const media = { tracks, setEnabled: vi.fn(), stop: vi.fn() } as unknown as LocalMedia;
  const onLeave = vi.fn();
  const onRejoin = vi.fn();
  const onMoveHere = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <CallScreen
          roomToken="room-token"
          media={media}
          isMovingHere={false}
          canEndForEveryone={canEndForEveryone}
          onLeave={onLeave}
          onRejoin={onRejoin}
          onMoveHere={onMoveHere}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return { media, onLeave, onRejoin, onMoveHere };
}

describe('CallScreen', () => {
  beforeAll(() => {
    // jsdom has no MediaStream; the self view only wraps the track in one.
    globalThis.MediaStream ??= class {} as unknown as typeof MediaStream;
  });
  beforeEach(() => leave.mockReset());

  it('should say it is waiting while nobody else is in the room', () => {
    renderCall({ status: 'joined', peers: [], isReconnecting: false });

    expect(screen.getByText('interviewRoom.call.waiting')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('should show each other participant under their role', () => {
    renderCall(joinedWith(peer(), peer({ sessionId: 'b', role: 'Candidate', connectionState: 'connecting' })));

    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.call.peerConnecting');
    expect(screen.getByRole('region', { name: 'interviewRoom.call.role.Candidate' })).toHaveTextContent(
      'interviewRoom.call.peerConnecting',
    );
  });

  it("should play the other person's voice from their tile", () => {
    renderCall(joinedWith(peer()));

    expect(interviewerTile().querySelector('video')?.muted).toBe(false);
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.lobby.cameraOff');
  });

  it('should say a camera is off rather than show its last picture, and keep the voice', () => {
    renderCall(joinedWith(peer({ isCameraOn: false })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.lobby.cameraOff');
    expect(interviewerTile().querySelector('video')?.muted).toBe(false);
  });

  it('should only say it is connecting until the link is up', () => {
    renderCall(joinedWith(peer({ isCameraOn: false, connectionState: 'connecting' })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.call.peerConnecting');
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.lobby.cameraOff');
  });

  it('should keep the tile of someone whose connection dropped and say they are awaited', () => {
    renderCall(joinedWith(peer({ isConnected: false, connectionState: 'disconnected' })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.call.peerDropped');
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.call.peerConnecting');
  });

  it('should say when its own connection is coming back', () => {
    renderCall({ status: 'joined', peers: [], isReconnecting: true });

    expect(screen.getByRole('status')).toHaveTextContent('interviewRoom.call.reconnecting');
  });

  it('should leave the call and go back to the lobby', () => {
    const { onLeave } = renderCall(joinedWith());

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.leave' }));

    expect(leave).toHaveBeenCalled();
    expect(onLeave).toHaveBeenCalled();
  });

  it('should keep the devices on while the call is running', () => {
    const { media } = renderCall(joinedWith(peer()));

    expect(media.stop).not.toHaveBeenCalled();
  });

  it.each<CallEnd>(['ended', 'lost', 'elsewhere'])('should turn the devices off when the call ends (%s)', (reason) => {
    const { media } = renderCall({ status: 'ended', reason });

    expect(media.stop).toHaveBeenCalled();
  });

  it('should turn the microphone off from the call', () => {
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const { media } = renderCall({ status: 'joined', peers: [], isReconnecting: false }, { audio: microphone, video: null });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.micTurnOff' }));

    expect(media.setEnabled).toHaveBeenCalledWith('audio', false);
  });

  it('should let an interviewer end the call for everyone, after asking', () => {
    renderCall({ status: 'joined', peers: [], isReconnecting: false }, undefined, true);
    expect(screen.queryByText('interviewRoom.call.endDialog.title')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.endForEveryone' }));

    expect(screen.getByText('interviewRoom.call.endDialog.title')).toBeInTheDocument();
  });

  it('should not offer the candidate a way to end the call for the others', () => {
    renderCall({ status: 'joined', peers: [], isReconnecting: false });

    expect(screen.queryByRole('button', { name: 'interviewRoom.call.endForEveryone' })).toBeNull();
  });

  it('should explain why the call ended and offer to join again', () => {
    const { onRejoin } = renderCall({ status: 'ended', reason: 'full' });

    expect(screen.getByText('interviewRoom.call.ended.full')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.rejoin' }));
    expect(onRejoin).toHaveBeenCalled();
  });

  it('should offer to move the call here when it is open in another tab', () => {
    const { onRejoin, onMoveHere } = renderCall({ status: 'ended', reason: 'elsewhere' });

    expect(screen.getByText('interviewRoom.call.ended.elsewhere')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.moveHere' }));
    expect(onMoveHere).toHaveBeenCalled();
    expect(onRejoin).not.toHaveBeenCalled();
  });

  it('should say why the person was sent out and not offer a way back into the call', () => {
    const { onLeave } = renderCall({ status: 'ended', reason: 'cancelled' });

    expect(screen.getByText('interviewRoom.call.ended.cancelled')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'interviewRoom.call.rejoin' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.backToLobby' }));
    expect(onLeave).toHaveBeenCalled();
  });
});
