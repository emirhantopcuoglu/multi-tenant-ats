// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { InterviewRoomWindow } from '@/types/interview';
import { RoomLink } from './RoomLink';
import { RoomNote } from './RoomNote';
import { useRoomEntry } from './useRoomEntry';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

const room: InterviewRoomWindow = {
  token: 'room-token',
  opensAtUtc: '2026-12-22T09:50:00.000Z',
  closesAtUtc: '2026-12-22T11:15:00.000Z',
};

function Entry() {
  const entry = useRoomEntry(room, 'Scheduled');
  return (
    <>
      <RoomNote entry={entry} />
      <RoomLink entry={entry} />
    </>
  );
}

function renderEntry() {
  render(
    <MemoryRouter>
      <Entry />
    </MemoryRouter>,
  );
}

describe('RoomLink', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('should turn the countdown into a join link when the room opens, without a reload', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc) - 3_000);
    renderEntry();
    expect(screen.getByRole('timer')).toHaveTextContent('interviewRoom.entry.opensIn');

    // One tick per act: the next timer is set only after React re-renders.
    for (let second = 0; second < 3; second++) act(() => vi.advanceTimersByTime(1_000));

    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByRole('link', { name: 'interviewRoom.entry.join' })).toHaveAttribute(
      'href',
      '/interview-room/room-token',
    );
  });

  it('should lead to the device test long before the room opens', () => {
    vi.setSystemTime(Date.parse(room.opensAtUtc) - 2 * 60 * 60_000);
    renderEntry();

    expect(screen.getByText('candidatePortal.tracking.roomOpensAt')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'interviewRoom.entry.join' })).toBeNull();
    expect(screen.getByRole('link', { name: 'interviewRoom.entry.testDevices' })).toBeInTheDocument();
  });

  it('should be gone once the room has closed', () => {
    vi.setSystemTime(Date.parse(room.closesAtUtc) + 1_000);
    renderEntry();

    expect(screen.queryByRole('link')).toBeNull();
  });
});
