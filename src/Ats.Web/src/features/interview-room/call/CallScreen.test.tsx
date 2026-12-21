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
  render(<CallScreen roomToken="room-token" media={media} onLeave={onLeave} onRejoin={onRejoin} />);
  return { media, onLeave, onRejoin };
}

describe('CallScreen', () => {
  beforeAll(() => {
    // jsdom has no MediaStream; the self view only wraps the track in one.
    globalThis.MediaStream ??= class {} as unknown as typeof MediaStream;
  });
  beforeEach(() => leave.mockReset());

  it('should say it is waiting while nobody else is in the room', () => {
    renderCall({ status: 'joined', peers: [] });

    expect(screen.getByText('interviewRoom.call.waiting')).toBeInTheDocument();
  });

  it('should show each other participant under their role', () => {
    renderCall({
      status: 'joined',
      peers: [
        { sessionId: 'a', role: 'Interviewer', stream: null, connectionState: 'connected' },
        { sessionId: 'b', role: 'Candidate', stream: null, connectionState: 'connecting' },
      ],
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
      peers: [{ sessionId: 'a', role: 'Interviewer', stream: null, connectionState: 'connected' }],
    });

    const tile = screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' });
    expect(tile.querySelector('video')?.muted).toBe(false);
  });

  it('should leave the call and go back to the lobby', () => {
    const { onLeave } = renderCall({ status: 'joined', peers: [] });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.leave' }));

    expect(leave).toHaveBeenCalled();
    expect(onLeave).toHaveBeenCalled();
  });

  it('should turn the microphone off from the call', () => {
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const { media } = renderCall({ status: 'joined', peers: [] }, { audio: microphone, video: null });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.micTurnOff' }));

    expect(media.setEnabled).toHaveBeenCalledWith('audio', false);
  });

  it('should explain why the call ended and offer to join again', () => {
    const { onRejoin } = renderCall({ status: 'ended', reason: 'full' });

    expect(screen.getByText('interviewRoom.call.ended.full')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.rejoin' }));
    expect(onRejoin).toHaveBeenCalled();
  });
});
