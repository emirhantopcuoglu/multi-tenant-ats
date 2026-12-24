// @vitest-environment jsdom
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewRoomInfo, InterviewRoomState } from './interviewRoomApi';
import { InterviewRoomPage } from './InterviewRoomPage';

/* i18next is stubbed; `t` returns the key. The header widgets and the lobby checks have their own tests. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ isAuthenticated: true, isLoading: false }) }));
vi.mock('@/components/ThemeToggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('./lobby/DeviceTest', () => ({ DeviceTest: () => <p>device test</p> }));
vi.mock('./lobby/NetworkTest', () => ({ NetworkTest: () => <p>network test</p> }));
const callScreens = vi.hoisted(() => ({ mounts: 0 }));
vi.mock('./call/CallScreen', async () => {
  const { useEffect } = await import('react');
  return {
    CallScreen: ({
      isMovingHere,
      canEndForEveryone,
      onRejoin,
      onMoveHere,
      onLeave,
    }: {
      isMovingHere: boolean;
      canEndForEveryone: boolean;
      onRejoin(): void;
      onMoveHere(): void;
      onLeave(): void;
    }) => {
      useEffect(() => void callScreens.mounts++, []);
      return (
        <>
          <p>call screen</p>
          <p>{isMovingHere ? 'moving here' : 'joining'}</p>
          <p>{canEndForEveryone ? 'can end for everyone' : 'can only leave'}</p>
          <button onClick={onRejoin}>join again</button>
          <button onClick={onMoveHere}>move here</button>
          <button onClick={onLeave}>back to lobby</button>
        </>
      );
    },
  };
});
const devices = vi.hoisted(() => ({ isUsable: true }));
vi.mock('./lobby/mediaErrors', () => ({ canUseMediaDevices: () => devices.isUsable }));
const media = vi.hoisted(() => ({
  status: 'idle',
  resume: vi.fn(async () => true),
  stop: vi.fn(),
  tracks: { audio: null, video: null },
}));
vi.mock('./lobby/useLocalMedia', () => ({ useLocalMedia: () => media }));
const room = vi.hoisted(() => ({ state: 'Open' as InterviewRoomState, canEndForEveryone: false, isUnreachable: false }));
const getInterviewRoom = vi.hoisted(() => vi.fn());
vi.mock('./interviewRoomApi', () => ({ getInterviewRoom }));

async function readRoom(): Promise<InterviewRoomInfo> {
  if (room.isUnreachable) throw new Error('Network Error');
  return {
    interviewId: 'interview-1',
    jobTitle: 'Backend Engineer',
    type: 'Technical',
    scheduledAtUtc: '2026-12-22T10:00:00Z',
    durationMinutes: 60,
    state: room.state,
    opensAtUtc: '2026-12-22T09:50:00Z',
    canEndForEveryone: room.canEndForEveryone,
  };
}

function renderRoom(state: InterviewRoomState, canEndForEveryone = false) {
  room.state = state;
  room.canEndForEveryone = canEndForEveryone;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={['/interview-room/room-token']}>
        <Routes>
          <Route path="/interview-room/:roomToken" element={<InterviewRoomPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('InterviewRoomPage', () => {
  beforeEach(() => {
    devices.isUsable = true;
    room.isUnreachable = false;
    onlineManager.setOnline(true);
    getInterviewRoom.mockReset().mockImplementation(readRoom);
    media.resume.mockClear();
    media.stop.mockClear();
    callScreens.mounts = 0;
  });

  it.each<InterviewRoomState>(['TooEarly', 'Open'])('should offer the lobby checks when the room is %s', async (state) => {
    renderRoom(state);

    expect(await screen.findByText('device test')).toBeInTheDocument();
    expect(screen.getByText('network test')).toBeInTheDocument();
  });

  it.each<InterviewRoomState>(['Ended', 'Unavailable'])('should not offer them when the room is %s', async (state) => {
    renderRoom(state);

    expect(await screen.findByText(`interviewRoom.state.${state}`)).toBeInTheDocument();
    expect(screen.queryByText('device test')).toBeNull();
    expect(screen.queryByText('network test')).toBeNull();
  });

  it('should offer to join only once the room is open', async () => {
    renderRoom('TooEarly');

    expect(await screen.findByText('device test')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'interviewRoom.join' })).toBeNull();
  });

  it('should open the devices before joining the call', async () => {
    renderRoom('Open');

    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));

    expect(await screen.findByText('call screen')).toBeInTheDocument();
    expect(media.resume).toHaveBeenCalled();
  });

  it('should join without devices where the browser has no camera access', async () => {
    devices.isUsable = false;
    renderRoom('Open');

    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));

    expect(await screen.findByText('call screen')).toBeInTheDocument();
    expect(media.resume).not.toHaveBeenCalled();
  });

  it.each(['join again', 'move here'])('should open the devices again before the next call (%s)', async (button) => {
    // Arrange: the call that ended turned them off.
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    await waitFor(() => expect(callScreens.mounts).toBe(1));
    let finishOpening!: (areOpen: boolean) => void;
    media.resume.mockReturnValueOnce(new Promise((resolve) => (finishOpening = resolve)));

    // Act
    fireEvent.click(screen.getByRole('button', { name: button }));
    await Promise.resolve();
    expect(callScreens.mounts).toBe(1);
    finishOpening(true);

    // Assert
    await waitFor(() => expect(callScreens.mounts).toBe(2));
    expect(media.resume).toHaveBeenCalledTimes(2);
  });

  it('should not join when the person goes back to the lobby before the devices are open', async () => {
    // Arrange: the browser is still asking for the camera.
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    await screen.findByText('call screen');
    let finishOpening!: (areOpen: boolean) => void;
    media.resume.mockReturnValueOnce(new Promise((resolve) => (finishOpening = resolve)));
    fireEvent.click(screen.getByRole('button', { name: 'join again' }));

    // Act
    fireEvent.click(screen.getByRole('button', { name: 'back to lobby' }));
    await act(async () => finishOpening(false));

    // Assert
    expect(await screen.findByRole('button', { name: 'interviewRoom.join' })).toBeInTheDocument();
    expect(screen.queryByText('call screen')).toBeNull();
  });

  it('should start a new call that moves here when the person agrees', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    expect(await screen.findByText('joining')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'move here' }));

    expect(await screen.findByText('moving here')).toBeInTheDocument();
    await waitFor(() => expect(callScreens.mounts).toBe(2));
  });

  it.each([
    [true, 'can end for everyone'],
    [false, 'can only leave'],
  ])('should pass on whether the server lets this person end the call (%s)', async (canEnd, shown) => {
    renderRoom('Open', canEnd);

    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));

    expect(await screen.findByText(shown)).toBeInTheDocument();
  });

  it('should say so when the room cannot be read', async () => {
    room.isUnreachable = true;

    renderRoom('Open');

    expect(await screen.findByText('interviewRoom.errorTitle')).toBeInTheDocument();
  });

  it('should stay in the call when the room cannot be read again after a change of network', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    await screen.findByText('call screen');
    room.isUnreachable = true;

    act(() => onlineManager.setOnline(false));
    act(() => onlineManager.setOnline(true));
    await waitFor(() => expect(getInterviewRoom).toHaveBeenCalledTimes(2));
    await act(async () => undefined);

    expect(screen.getByText('call screen')).toBeInTheDocument();
    expect(callScreens.mounts).toBe(1);
  });

  it('should wait for the network on the way back to the lobby', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    await screen.findByText('call screen');
    act(() => onlineManager.setOnline(false));

    fireEvent.click(screen.getByRole('button', { name: 'back to lobby' }));
    expect(screen.queryByText('call screen')).toBeNull();
    act(() => onlineManager.setOnline(true));

    expect(await screen.findByRole('button', { name: 'interviewRoom.join' })).toBeInTheDocument();
  });

  it('should turn the devices off on the way back to the lobby', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));

    fireEvent.click(await screen.findByRole('button', { name: 'back to lobby' }));

    expect(media.stop).toHaveBeenCalled();
  });

  it('should read the room again on the way back, since the interview may have changed during the call', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    room.state = 'Unavailable';

    fireEvent.click(await screen.findByRole('button', { name: 'back to lobby' }));

    expect(await screen.findByText('interviewRoom.state.Unavailable')).toBeInTheDocument();
    expect(screen.queryByText('interviewRoom.state.Open')).toBeNull();
    expect(screen.queryByRole('button', { name: 'interviewRoom.join' })).toBeNull();
  });
});
