// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { InterviewRoomInfo } from '../interviewRoomApi';
import type { LocalMedia } from '../lobby/useLocalMedia';
import type { CallEnd } from './callEnd';
import { CallScreen } from './CallScreen';
import type { CallPeer, CallState } from './callSession';
import type { ChatMessage } from './chatLog';
import { RESUME_AFTER_MS } from './keepPlaying';
import { CHECK_EVERY_MS, STUCK_CHECKS } from './stuckPlayer';
import { useCall } from './useCall';
import { useScreenShare, type ScreenShare } from './useScreenShare';
import { useScreenWakeLock } from './useScreenWakeLock';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/components/layout/FrameHeader', () => ({ FrameHeader: () => null }));
vi.mock('./useCall', () => ({ useCall: vi.fn() }));
vi.mock('./useScreenShare', () => ({ useScreenShare: vi.fn() }));
vi.mock('./useScreenWakeLock', () => ({ useScreenWakeLock: vi.fn() }));
vi.mock('../interviewRoomApi', () => ({ endRoomForEveryone: vi.fn() }));
const leave = vi.fn();
const sendChat = vi.fn();

const peer = (changes: Partial<CallPeer> = {}): CallPeer => ({
  sessionId: 'a',
  role: 'Interviewer',
  name: 'Selin Kaya',
  isConnected: true,
  isCameraOn: true,
  isSharingScreen: false,
  stream: null,
  connectionState: 'connected',
  isPicturePaused: false,
  isOwnPicturePaused: false,
  quality: 'good',
  ...changes,
});
const joinedWith = (...peers: CallPeer[]): CallState => ({ status: 'joined', peers, messages: [], isReconnecting: false });
const shareWith = (changes: Partial<ScreenShare> = {}): ScreenShare => ({
  isSupported: true,
  track: null,
  hasFailed: false,
  start: vi.fn(async () => undefined),
  stop: vi.fn(),
  dismissError: vi.fn(),
  ...changes,
});
const interviewerTile = () =>
  screen.getByRole('region', { name: 'Selin Kaya (interviewRoom.call.role.Interviewer)' });
const camera = { kind: 'video' } as MediaStreamTrack;

const room: InterviewRoomInfo = {
  interviewId: 'interview-1',
  jobTitle: 'Backend Engineer',
  type: 'Technical',
  scheduledAtUtc: '2026-12-22T10:00:00Z',
  durationMinutes: 60,
  state: 'Open',
  opensAtUtc: '2026-12-22T09:50:00Z',
  canEndForEveryone: false,
};

function renderCall(
  state: CallState,
  tracks: LocalMedia['tracks'] = { audio: null, video: null },
  canEndForEveryone = false,
  devices: Partial<LocalMedia> = {},
) {
  vi.mocked(useCall).mockReturnValue({ state, leave, sendChat });
  const media = {
    tracks,
    errors: { audio: null, video: null },
    speakerId: null,
    setEnabled: vi.fn(),
    dismissError: vi.fn(),
    stop: vi.fn(),
    ...devices,
  } as unknown as LocalMedia;
  const onLeave = vi.fn();
  const onRejoin = vi.fn();
  const onMoveHere = vi.fn();
  const queryClient = new QueryClient();
  const callScreen = () => (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <CallScreen
            roomToken="room-token"
            media={media}
            isMovingHere={false}
            room={{ ...room, canEndForEveryone }}
            onLeave={onLeave}
            onRejoin={onRejoin}
            onMoveHere={onMoveHere}
          />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(callScreen());
  const rerenderCall = (nextState: CallState) => {
    vi.mocked(useCall).mockReturnValue({ state: nextState, leave, sendChat });
    rerender(callScreen());
  };
  return { media, onLeave, onRejoin, onMoveHere, rerenderCall };
}

describe('CallScreen', () => {
  beforeAll(() => {
    // jsdom has no MediaStream; the self view only wraps the track in one.
    globalThis.MediaStream ??= class {} as unknown as typeof MediaStream;
  });
  beforeEach(() => {
    leave.mockReset();
    sendChat.mockReset();
    vi.mocked(useScreenShare).mockReturnValue(shareWith());
  });

  it('should say it is waiting while nobody else is in the room', () => {
    renderCall({ status: 'joined', peers: [], messages: [], isReconnecting: false });

    expect(screen.getByText('interviewRoom.call.waiting')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  describe('ten minutes after the start', () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: new Date('2026-12-22T10:10:00Z') });
      return () => vi.useRealTimers();
    });
    const hint = () => screen.queryByText('interviewRoom.call.noShowHint');

    it('should tell a waiting interviewer what to do about a candidate who never came', () => {
      renderCall(joinedWith(), undefined, true);
      expect(hint()).toBeInTheDocument();
    });

    it('should not say so to the candidate', () => {
      renderCall(joinedWith());
      expect(hint()).toBeNull();
    });

    it('should not say so once somebody was there', () => {
      const { rerenderCall } = renderCall(joinedWith(peer()), undefined, true);
      rerenderCall(joinedWith());
      expect(hint()).toBeNull();
    });
  });

  it('should show each other participant under their name and role', () => {
    renderCall(
      joinedWith(
        peer(),
        peer({ sessionId: 'b', name: 'Deniz Aksoy', role: 'Candidate', connectionState: 'connecting' }),
      ),
    );

    const candidateTile = screen.getByRole('region', { name: 'Deniz Aksoy (interviewRoom.call.role.Candidate)' });
    expect(within(interviewerTile()).getByText('Selin Kaya')).toBeVisible();
    expect(within(interviewerTile()).getByText('interviewRoom.call.role.Interviewer')).toBeVisible();
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.call.peerConnecting');
    expect(candidateTile).toHaveTextContent('interviewRoom.call.peerConnecting');
  });

  it("should show the server's role for someone whose own name claims another one", () => {
    renderCall(joinedWith(peer({ role: 'Candidate', name: 'Interviewer' })));

    const tile = screen.getByRole('region', { name: 'Interviewer (interviewRoom.call.role.Candidate)' });
    expect(within(tile).getByText('interviewRoom.call.role.Candidate')).toBeVisible();
  });

  it('should show just the role of someone without a name', () => {
    renderCall(joinedWith(peer({ name: '' })));

    expect(screen.getByRole('region', { name: 'interviewRoom.call.role.Interviewer' })).toBeInTheDocument();
  });

  it("should play the other person's voice from their tile", () => {
    renderCall(joinedWith(peer()));

    expect(interviewerTile().querySelector('video')?.muted).toBe(false);
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.lobby.cameraOff');
  });

  it('should start it again when the browser pauses it', () => {
    vi.useFakeTimers();
    renderCall(joinedWith(peer()));
    const video = interviewerTile().querySelector('video')!;
    video.play = vi.fn(async () => undefined);

    fireEvent.pause(video);
    vi.advanceTimersByTime(RESUME_AFTER_MS);

    expect(video.play).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('should build a player that got stuck anew, with the same stream', () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stream = new MediaStream();
    renderCall(joinedWith(peer({ stream })));
    const stuck = interviewerTile().querySelector('video')!;
    Object.assign(stuck, { getVideoPlaybackQuality: () => ({ totalVideoFrames: 0 }) });
    Object.defineProperty(stuck, 'readyState', { value: 4 });

    act(() => void vi.advanceTimersByTime(STUCK_CHECKS * CHECK_EVERY_MS));

    const rebuilt = interviewerTile().querySelector('video')!;
    expect(rebuilt).not.toBe(stuck);
    expect(rebuilt.srcObject).toBe(stream);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('should play it through the speaker chosen in the lobby', () => {
    const setSinkId = vi.fn(async () => undefined);
    Object.defineProperty(HTMLMediaElement.prototype, 'setSinkId', { value: setSinkId, configurable: true });

    renderCall(joinedWith(peer()), undefined, false, { speakerId: 'headset' });

    expect(setSinkId).toHaveBeenLastCalledWith('headset');
    expect(setSinkId.mock.contexts).toContain(interviewerTile().querySelector('video'));
    Reflect.deleteProperty(HTMLMediaElement.prototype, 'setSinkId');
  });

  it('should say why the own camera did not open, until the person closes the note', () => {
    const { media } = renderCall(joinedWith(peer()), undefined, false, { errors: { audio: null, video: 'inUse' } });
    const note = screen.getByRole('alert');
    expect(note).toHaveTextContent('interviewRoom.lobby.error.inUse.title');

    fireEvent.click(within(note).getByRole('button', { name: 'common.close' }));

    expect(media.dismissError).toHaveBeenCalledWith('video');
  });

  it('should keep the screen on during the call and let it go dark afterwards', () => {
    renderCall(joinedWith(peer()));
    expect(useScreenWakeLock).toHaveBeenLastCalledWith(true);

    renderCall({ status: 'ended', reason: 'ended' });
    expect(useScreenWakeLock).toHaveBeenLastCalledWith(false);
  });

  it('should say a camera is off rather than show its last picture, and keep the voice', () => {
    renderCall(joinedWith(peer({ isCameraOn: false })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.lobby.cameraOff');
    expect(interviewerTile().querySelector('video')?.muted).toBe(false);
  });

  it('should say the picture is paused rather than look frozen, and keep the voice', () => {
    renderCall(joinedWith(peer({ isPicturePaused: true })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.call.picturePaused');
    expect(interviewerTile().querySelector('video')?.muted).toBe(false);
  });

  it('should say the camera is off when it is, even if the picture was paused before', () => {
    renderCall(joinedWith(peer({ isPicturePaused: true, isCameraOn: false })));

    expect(interviewerTile()).toHaveTextContent('interviewRoom.lobby.cameraOff');
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.call.picturePaused');
  });

  it('should show a good connection as a sign, and say in words when it is not', () => {
    const { rerenderCall } = renderCall(joinedWith(peer()));
    expect(within(interviewerTile()).getByRole('img', { name: 'interviewRoom.call.quality.good' })).toBeVisible();

    for (const quality of ['weak', 'bad'] as const) {
      rerenderCall(joinedWith(peer({ quality })));
      expect(within(interviewerTile()).getByText(`interviewRoom.call.quality.${quality}`)).toBeVisible();
      expect(within(interviewerTile()).queryByRole('img')).toBeNull();
    }
  });

  it.each<[string, Partial<CallPeer>]>([
    ['before it knows', { quality: null }],
    ['while there is no link', { quality: 'bad', connectionState: 'disconnected' }],
  ])('should say nothing about the connection %s', (_, changes) => {
    renderCall(joinedWith(peer(changes)));

    expect(within(interviewerTile()).queryByRole('img')).toBeNull();
    expect(interviewerTile()).not.toHaveTextContent('interviewRoom.call.quality');
  });

  it('should tell the person when nobody gets their picture', () => {
    renderCall(joinedWith(peer({ isOwnPicturePaused: true })), { audio: null, video: camera });

    expect(screen.getByRole('status')).toHaveTextContent('interviewRoom.call.ownPicturePaused');
  });

  it.each<[string, CallPeer[], MediaStreamTrack | null]>([
    ['someone still sees them', [peer({ isOwnPicturePaused: true }), peer({ sessionId: 'b' })], camera],
    ['their camera is off', [peer({ isOwnPicturePaused: true })], null],
    ['they are alone', [], camera],
  ])('should not say so while %s', (_, peers, video) => {
    renderCall(joinedWith(...peers), { audio: null, video });

    expect(screen.queryByText('interviewRoom.call.ownPicturePaused')).toBeNull();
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
    renderCall({ status: 'joined', peers: [], messages: [], isReconnecting: true });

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

  describe('sharing a screen', () => {
    const useShare = (changes: Partial<ScreenShare>) => {
      const share = shareWith(changes);
      vi.mocked(useScreenShare).mockReturnValue(share);
      return share;
    };
    const button = (name: string) => screen.getByRole('button', { name: `interviewRoom.call.${name}` });

    it('should start and stop with the same button, and hand the screen to the call', () => {
      const share = useShare({});
      const { rerenderCall } = renderCall(joinedWith(peer()), { audio: null, video: camera });
      fireEvent.click(button('share'));
      expect(share.start).toHaveBeenCalled();

      const track = { kind: 'video' } as MediaStreamTrack;
      const sharing = useShare({ track });
      rerenderCall(joinedWith(peer()));
      expect(vi.mocked(useCall).mock.lastCall?.[2]).toBe(track);
      expect(screen.getByText('interviewRoom.call.ownSharing')).toBeVisible();

      fireEvent.click(button('stopSharing'));
      expect(sharing.stop).toHaveBeenCalled();
    });

    it('should not be offered where the browser has no way to do it', () => {
      useShare({ isSupported: false });
      renderCall(joinedWith(peer()));

      expect(screen.queryByRole('button', { name: 'interviewRoom.call.share' })).toBeNull();
    });

    it('should wait while someone else is sharing', () => {
      renderCall(joinedWith(peer({ isSharingScreen: true })));

      expect(button('otherSharing')).toBeDisabled();
    });

    it('should show the screen of someone whose camera is off, and say what it is', () => {
      renderCall(joinedWith(peer({ isSharingScreen: true, isCameraOn: false })));

      expect(interviewerTile()).toHaveTextContent('interviewRoom.call.peerSharing');
      expect(interviewerTile()).not.toHaveTextContent('interviewRoom.lobby.cameraOff');
    });

    it('should keep every voice playing while the tiles change places', () => {
      const other = peer({ sessionId: 'b', name: 'Deniz Aksoy', role: 'Candidate' });
      const { rerenderCall } = renderCall(joinedWith(peer(), other));
      const videosBefore = [...document.querySelectorAll('video')];

      rerenderCall(joinedWith(peer(), { ...other, isSharingScreen: true }));

      expect([...document.querySelectorAll('video')]).toEqual(videosBefore);
      expect(videosBefore.every((video) => video.isConnected)).toBe(true);
    });

    it('should say when it failed, until the person closes the note', () => {
      const share = useShare({ hasFailed: true });
      renderCall(joinedWith(peer()));
      const note = screen.getByRole('alert');
      expect(note).toHaveTextContent('interviewRoom.call.shareFailed');

      fireEvent.click(within(note).getByRole('button', { name: 'common.close' }));

      expect(share.dismissError).toHaveBeenCalled();
    });

    it('should stop when the call ends', () => {
      const share = useShare({ track: { kind: 'video' } as MediaStreamTrack });
      renderCall({ status: 'ended', reason: 'ended' });

      expect(share.stop).toHaveBeenCalled();
    });
  });

  it('should turn the microphone off from the call', () => {
    const microphone = { kind: 'audio' } as MediaStreamTrack;
    const { media } = renderCall({ status: 'joined', peers: [], messages: [], isReconnecting: false }, { audio: microphone, video: null });

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.lobby.micTurnOff' }));

    expect(media.setEnabled).toHaveBeenCalledWith('audio', false);
  });

  describe('the chat', () => {
    const chat = {
      button: (name: 'open' | 'openUnread' | 'close') =>
        screen.getByRole('button', { name: `interviewRoom.call.chat.${name}` }),
      field: () => screen.getByRole('textbox', { name: 'interviewRoom.call.chat.write' }),
      write: (text: string) => fireEvent.change(chat.field(), { target: { value: text } }),
    };
    const from = (id: number, text: string, sender: ChatMessage['sender'] = { name: 'Selin Kaya', role: 'Interviewer' }) =>
      ({ id, sender, text, at: new Date(2026, 0, 5, 14, 30) }) satisfies ChatMessage;
    const callWith = (...messages: ChatMessage[]): CallState =>
      ({ status: 'joined', peers: [peer()], messages, isReconnecting: false });

    it('should count what others wrote while it was closed, until it is opened', () => {
      const { rerenderCall } = renderCall(callWith(from(1, 'merhaba'), from(2, 'selam', null)));
      expect(chat.button('openUnread')).toHaveTextContent('1');

      fireEvent.click(chat.button('openUnread'));
      rerenderCall(callWith(from(1, 'merhaba'), from(2, 'selam', null), from(3, 'görüldü')));
      expect(chat.button('close')).not.toHaveTextContent('1');
      fireEvent.click(chat.button('close'));
      expect(chat.button('open')).not.toHaveTextContent('1');

      rerenderCall(callWith(from(3, 'görüldü'), from(4, 'yeni')));
      expect(chat.button('openUnread')).toHaveTextContent('1');
    });

    it('should show who wrote what, with the role the server gave them', () => {
      renderCall(callWith(from(1, 'merhaba', { name: 'Interviewer', role: 'Candidate' }), from(2, 'selam', null)));
      fireEvent.click(chat.button('openUnread'));

      const [theirs, own] = within(screen.getByRole('log')).getAllByRole('listitem');
      expect(theirs).toHaveTextContent(/^InterviewerinterviewRoom\.call\.role\.Candidate.*merhaba$/);
      expect(own).toHaveTextContent(/^interviewRoom\.call\.you.*selam$/);
    });

    it('should send with Enter or the button, trimmed, and empty the field', () => {
      renderCall(callWith());
      fireEvent.click(chat.button('open'));

      chat.write('  merhaba ');
      fireEvent.keyDown(chat.field(), { key: 'Enter' });
      expect(sendChat).toHaveBeenLastCalledWith('merhaba');
      expect(chat.field()).toHaveValue('');

      chat.write('selam');
      fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.chat.send' }));
      expect(sendChat).toHaveBeenLastCalledWith('selam');
    });

    it('should not send on a new line, while a word is still being composed, or when there is nothing to send', () => {
      renderCall(callWith());
      fireEvent.click(chat.button('open'));

      chat.write('   ');
      fireEvent.keyDown(chat.field(), { key: 'Enter' });
      chat.write('merhaba');
      fireEvent.keyDown(chat.field(), { key: 'Enter', shiftKey: true });
      fireEvent.keyDown(chat.field(), { key: 'Enter', isComposing: true });

      expect(sendChat).not.toHaveBeenCalled();
    });

    it('should keep a half-written message when nobody is there to read it or the chat is closed', () => {
      const { rerenderCall } = renderCall(callWith());
      fireEvent.click(chat.button('open'));
      chat.write('merhaba');

      rerenderCall({ status: 'joined', peers: [], messages: [], isReconnecting: false });
      fireEvent.keyDown(chat.field(), { key: 'Enter' });
      expect(sendChat).not.toHaveBeenCalled();

      fireEvent.click(chat.button('close'));
      fireEvent.click(chat.button('open'));
      expect(chat.field()).toHaveValue('merhaba');
    });
  });

  it('should let an interviewer end the call for everyone, after asking', () => {
    renderCall({ status: 'joined', peers: [], messages: [], isReconnecting: false }, undefined, true);
    expect(screen.queryByText('interviewRoom.call.endDialog.title')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.endForEveryone' }));

    expect(screen.getByText('interviewRoom.call.endDialog.title')).toBeInTheDocument();
  });

  it('should not offer the candidate a way to end the call for the others', () => {
    renderCall({ status: 'joined', peers: [], messages: [], isReconnecting: false });

    expect(screen.queryByRole('button', { name: 'interviewRoom.call.endForEveryone' })).toBeNull();
  });

  it('should explain why the call ended and offer to join again', () => {
    const { onRejoin } = renderCall({ status: 'ended', reason: 'full' });

    expect(screen.getByText('interviewRoom.call.ended.full.title')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.rejoin' }));
    expect(onRejoin).toHaveBeenCalled();
  });

  it('should offer to move the call here when it is open in another tab', () => {
    const { onRejoin, onMoveHere } = renderCall({ status: 'ended', reason: 'elsewhere' });

    expect(screen.getByText('interviewRoom.call.ended.elsewhere.title')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.moveHere' }));
    expect(onMoveHere).toHaveBeenCalled();
    expect(onRejoin).not.toHaveBeenCalled();
  });

  it.each([
    [true, 'interviewRoom.call.writeFeedback', '/interviews/interview-1'],
    [false, 'interviewRoom.call.viewApplications', '/candidate/applications'],
  ])('should send people on once the interview is over (interviewer: %s)', (isInterviewer, name, href) => {
    renderCall({ status: 'ended', reason: 'ended' }, undefined, isInterviewer);

    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    expect(screen.queryByRole('button', { name: 'interviewRoom.call.rejoin' })).toBeNull();
  });

  it('should say why the person was sent out and not offer a way back into the call', () => {
    const { onLeave } = renderCall({ status: 'ended', reason: 'cancelled' });

    expect(screen.getByText('interviewRoom.call.ended.cancelled.title')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'interviewRoom.call.rejoin' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.call.backToLobby' }));
    expect(onLeave).toHaveBeenCalled();
  });
});
