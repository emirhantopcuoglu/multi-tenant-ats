import { describe, expect, it } from 'vitest';
import type { InterviewRoomWindow } from '@/types/interview';
import { COUNTDOWN_WINDOW_MS, countdownParts, refreshDelayMs, roomEntryState } from './roomEntry';

const room: InterviewRoomWindow = {
  token: 'room-token',
  opensAtUtc: '2026-12-22T09:50:00.000Z',
  closesAtUtc: '2026-12-22T11:15:00.000Z',
};
const opensAtMs = Date.parse(room.opensAtUtc);
const closesAtMs = Date.parse(room.closesAtUtc);

describe('roomEntryState', () => {
  it('should treat a phone screen as having no room', () => {
    expect(roomEntryState(null, 'Scheduled', opensAtMs)).toEqual({ kind: 'phone' });
  });

  it('should open exactly at the opening time and stay open through the closing time', () => {
    // The server's window includes both ends; a stricter page would hide a join the server allows.
    expect(roomEntryState(room, 'Scheduled', opensAtMs)).toEqual({ kind: 'open', token: 'room-token' });
    expect(roomEntryState(room, 'Scheduled', closesAtMs)).toEqual({ kind: 'open', token: 'room-token' });
  });

  it('should close one moment after the closing time', () => {
    expect(roomEntryState(room, 'Scheduled', closesAtMs + 1)).toEqual({ kind: 'closed' });
  });

  it('should close a room whose interview is no longer scheduled, even inside its window', () => {
    expect(roomEntryState(room, 'Cancelled', opensAtMs)).toEqual({ kind: 'closed' });
    expect(roomEntryState(room, 'Completed', opensAtMs)).toEqual({ kind: 'closed' });
  });

  it('should count down from one hour before the opening time', () => {
    expect(roomEntryState(room, 'Scheduled', opensAtMs - 1)).toEqual({ kind: 'soon', msUntilOpen: 1, token: 'room-token' });
    expect(roomEntryState(room, 'Scheduled', opensAtMs - COUNTDOWN_WINDOW_MS)).toEqual({
      kind: 'soon',
      msUntilOpen: COUNTDOWN_WINDOW_MS,
      token: 'room-token',
    });
  });

  it('should show the opening time before the countdown starts', () => {
    expect(roomEntryState(room, 'Scheduled', opensAtMs - COUNTDOWN_WINDOW_MS - 1)).toEqual({
      kind: 'later',
      opensAtUtc: room.opensAtUtc,
      token: 'room-token',
    });
  });
});

describe('refreshDelayMs', () => {
  it('should tick every second only while counting down', () => {
    expect(refreshDelayMs({ kind: 'soon', msUntilOpen: 5_000, token: 'room-token' })).toBe(1_000);
    expect(refreshDelayMs({ kind: 'later', opensAtUtc: room.opensAtUtc, token: 'room-token' })).toBe(30_000);
    expect(refreshDelayMs({ kind: 'open', token: 'room-token' })).toBe(30_000);
  });

  it('should stop once the clock can no longer change anything', () => {
    expect(refreshDelayMs({ kind: 'phone' })).toBeNull();
    expect(refreshDelayMs({ kind: 'closed' })).toBeNull();
  });
});

describe('countdownParts', () => {
  it('should round up so the room never opens later than the page says', () => {
    expect(countdownParts(12 * 60_000 + 5_000)).toEqual({ value: 13, unit: 'minute' });
    expect(countdownParts(60_000 + 1)).toEqual({ value: 2, unit: 'minute' });
  });

  it('should switch to seconds in the last minute', () => {
    expect(countdownParts(60_000)).toEqual({ value: 60, unit: 'second' });
    expect(countdownParts(1)).toEqual({ value: 1, unit: 'second' });
  });
});
