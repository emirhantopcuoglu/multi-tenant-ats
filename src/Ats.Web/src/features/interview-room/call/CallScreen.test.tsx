// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalMedia } from '../lobby/useLocalMedia';
import { CallScreen } from './CallScreen';
import type { CallState } from './callSession';
import { useCall } from './useCall';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('./useCall', () => ({ useCall: vi.fn() }));
const leave = vi.fn();

function renderCall(state: CallState, tracks: LocalMedia['tracks'] = { audio: null, video: null }) {
  vi.mocked(useCall).mockReturnValue({ state, leave });
  const media = { tracks, setEnabled: vi.fn() } as unknown as LocalMedia;
  const onLeave = vi.fn();
  const onRejoin = vi.fn();
  const onMoveHere = vi.fn();
  render(
    <CallScreen
      roomToken="room-token"
      media={media}
      isMovingHere={false}
      onLeave={onLeave}
      onRejoin={onRejoin}
      onMoveHere={onMoveHere}
    />,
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
    renderCall({
      status: 'joined',
      peers: [
        { sessionId: 'a', role: 'Interviewer', isConnected: true, stream: null, connectionState: 'connected' },
        { sessionId: 'b', role: 'Candidate', isConnected: true, stream: null, connectionState: 'connecting' },
      ],
      isReconnecting: false,
    });

    expect(screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' })).not.toHaveTextContent(
      'interviewRoom.call.peerConnecting',
    );
    expect(screen.getByRole('region', { name: 'interviewRoom.call.role.Candidate' })).toHaveTextContent(
      'interviewRoom.call.peerConnecting',
    );
  });

  it("should play the other person's voice from their tile", () => {
    renderCall({
      status: 'joined',
      peers: [{ sessionId: 'a', role: 'Interviewer', isConnected: true, stream: null, connectionState: 'connected' }],
      isReconnecting: false,
    });

    const tile = screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' });
    expect(tile.querySelector('video')?.muted).toBe(false);
  });

  it('should keep the tile of someone whose connection dropped and say they are awaited', () => {
    renderCall({
      status: 'joined',
      peers: [{ sessionId: 'a', role: 'Interviewer', isConnected: false, stream: null, connectionState: 'disconnected' }],
      isReconnecting: false,
    });

    const tile = screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' });
    expect(tile).toHaveTextContent('interviewRoom.call.peerDropped');
    expect(tile).not.toHaveTextContent('interviewRoom.call.peerConnecting');
  });

  it('should say when its own connection is coming back', () => {
    renderCall({ status: 'joined', peers: [], isReconnecting: true });

    expect(screen.getByRole('status')).toHaveTextContent('interviewRoom.call.reconnecting');
  });

  it('should leave the call and go back to the lobby', () => {
    const { onLeave } = renderCall({ status: 'joined', peers: [], isReconnecting: false });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.leave' }));

    expect(leave).toHaveBeenCalled();
    expect(onLeave).toHaveBeenCalled();
  });

  it('should turn the microphone off from the call', () => {
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const { media } = renderCall({ status: 'joined', peers: [], isReconnecting: false }, { audio: microphone, video: null });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.micTurnOff' }));

    expect(media.setEnabled).toHaveBeenCalledWith('audio', false);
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
