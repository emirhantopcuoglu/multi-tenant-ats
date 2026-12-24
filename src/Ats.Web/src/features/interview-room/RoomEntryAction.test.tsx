// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewRoomWindow } from '@/types/interview';
import { RoomEntryAction } from './RoomEntryAction';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const room: InterviewRoomWindow = {
  token: 'room-token',
  opensAtUtc: '2026-12-22T09:50:00.000Z',
  closesAtUtc: '2026-12-22T11:15:00.000Z',
};

function renderEntry() {
  render(
    <MemoryRouter initialEntries={['/candidate/interviews']}>
      <Routes>
        <Route path="/candidate/interviews" element={<RoomEntryAction room={room} status="Scheduled" />} />
        <Route path="/interview-room/:roomToken" element={<p>room page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RoomEntryAction', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should turn the countdown into a join button when the room opens, without a reload', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc) - 3_000);
    renderEntry();
    expect(screen.getByRole('timer')).toHaveTextContent('interviewRoom.entry.opensIn');

    // One tick per act: the next timer is set only after React re-renders.
    for (let second = 0; second < 3; second++) act(() => vi.advanceTimersByTime(1_000));

    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByRole('button', { name: 'interviewRoom.entry.join' })).toBeInTheDocument();
  });

  it('should take the user to the room page when they join', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc));
    renderEntry();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.entry.join' }));

    expect(screen.getByText('room page')).toBeInTheDocument();
  });

  it('should show the opening time, not a join button, while the room is far from opening', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc) - 2 * 60 * 60_000);
    renderEntry();

    expect(screen.getByText('interviewRoom.entry.opensAt')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'interviewRoom.entry.join' })).toBeNull();
  });

  it('should let the user test their devices in the lobby before the room opens', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc) - 2 * 60 * 60_000);
    renderEntry();

    fireEvent.click(screen.getByRole('button', { name: 'interviewRoom.entry.testDevices' }));

    expect(screen.getByText('room page')).toBeInTheDocument();
  });
});
