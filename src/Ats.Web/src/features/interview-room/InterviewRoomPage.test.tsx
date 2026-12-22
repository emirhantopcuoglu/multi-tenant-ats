// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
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
      onMoveHere,
      onLeave,
    }: {
      isMovingHere: boolean;
      onMoveHere(): void;
      onLeave(): void;
    }) => {
      useEffect(() => void callScreens.mounts++, []);
      return (
        <>
          <p>call screen</p>
          <p>{isMovingHere ? 'moving here' : 'joining'}</p>
          <button onClick={onMoveHere}>move here</button>
          <button onClick={onLeave}>back to lobby</button>
        </>
      );
    },
  };
});
const devices = vi.hoisted(() => ({ isUsable: true }));
vi.mock('./lobby/mediaErrors', () => ({ canUseMediaDevices: () => devices.isUsable }));
const media = vi.hoisted(() => ({ status: 'idle', start: vi.fn(async () => undefined), tracks: { audio: null, video: null } }));
vi.mock('./lobby/useLocalMedia', () => ({ useLocalMedia: () => media }));
const room = vi.hoisted(() => ({ state: 'Open' as InterviewRoomState }));
vi.mock('./interviewRoomApi', () => ({
  getInterviewRoom: async (): Promise<InterviewRoomInfo> => ({
    interviewId: 'interview-1',
    jobTitle: 'Backend Engineer',
    type: 'Technical',
    scheduledAtUtc: '2026-12-22T10:00:00Z',
    durationMinutes: 60,
    state: room.state,
    opensAtUtc: '2026-12-22T09:50:00Z',
  }),
}));

function renderRoom(state: InterviewRoomState) {
  room.state = state;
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
    media.start.mockClear();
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
    expect(media.start).toHaveBeenCalled();
  });

  it('should join without devices where the browser has no camera access', async () => {
    devices.isUsable = false;
    renderRoom('Open');

    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));

    expect(await screen.findByText('call screen')).toBeInTheDocument();
    expect(media.start).not.toHaveBeenCalled();
  });

  it('should start a new call that moves here when the person agrees', async () => {
    renderRoom('Open');
    fireEvent.click(await screen.findByRole('button', { name: 'interviewRoom.join' }));
    expect(await screen.findByText('joining')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'move here' }));

    expect(await screen.findByText('moving here')).toBeInTheDocument();
    expect(callScreens.mounts).toBe(2);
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
