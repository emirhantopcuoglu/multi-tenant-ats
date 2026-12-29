import { describe, expect, it } from 'vitest';
import { formatDay, formatDayAndTime, formatShortDay } from './formatDay';

const now = new Date('2026-12-29T12:00:00Z');

describe('formatDay', () => {
  it('should leave out the current year', () => {
    expect(formatDay('2026-12-28T12:00:00Z', 'tr', now)).toBe('28 Aralık');
  });

  it('should add the year for any other year', () => {
    expect(formatDay('2025-12-28T12:00:00Z', 'tr', now)).toBe('28 Aralık 2025');
  });
});

describe('formatShortDay', () => {
  it('should shorten the month', () => {
    expect(formatShortDay('2026-12-28T12:00:00Z', 'tr', now)).toBe('28 Ara');
  });
});

/* Built from local parts, so the tests don't depend on the machine's time zone. */
describe('formatDayAndTime', () => {
  const lateEvening = new Date(2026, 11, 29, 23, 50);
  const at = (day: number, hour: number, minute: number) => new Date(2026, 11, day, hour, minute).toISOString();

  it.each([
    [at(29, 14, 30), 'tr', 'Bugün 14:30'],
    [at(30, 0, 10), 'tr', 'Yarın 00:10'],
    [at(31, 10, 0), 'tr', '31 Aralık 10:00'],
    [at(28, 10, 0), 'tr', '28 Aralık 10:00'],
  ])('should name today and tomorrow by the calendar (%#)', (date, language, expected) => {
    expect(formatDayAndTime(date, language, lateEvening)).toBe(expected);
  });
});
