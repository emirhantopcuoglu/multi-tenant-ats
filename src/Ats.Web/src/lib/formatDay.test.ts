import { describe, expect, it } from 'vitest';
import { daysFromToday, formatDay, formatDayAndTime, formatDayInline, formatShortDay, formatUpcomingDay } from './formatDay';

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
    [at(28, 10, 0), 'tr', 'Dün 10:00'],
    [at(27, 10, 0), 'tr', '27 Aralık 10:00'],
  ])('should name the days next to today by the calendar (%#)', (date, language, expected) => {
    expect(formatDayAndTime(date, language, lateEvening)).toBe(expected);
  });
});

describe('formatUpcomingDay', () => {
  it('should add the day of the week from the day after tomorrow on', () => {
    expect(formatUpcomingDay('2026-12-30T12:00:00Z', 'tr', now)).toBe('Yarın');
    expect(formatUpcomingDay('2027-01-04T12:00:00Z', 'tr', now)).toBe('4 Ocak Pazartesi');
  });
});

describe('formatDayInline', () => {
  it('should keep a relative day in lower case', () => {
    expect(formatDayInline('2026-12-29T12:00:00Z', 'tr', now)).toBe('bugün');
    expect(formatDayInline('2027-01-04T12:00:00Z', 'tr', now)).toBe('4 Ocak Pazartesi');
  });
});

describe('daysFromToday', () => {
  it('should count calendar days, not 24 hours', () => {
    const lateEvening = new Date(2026, 11, 29, 23, 50);

    expect(daysFromToday(new Date(2026, 11, 30, 0, 10).toISOString(), lateEvening)).toBe(1);
    expect(daysFromToday(new Date(2026, 11, 28, 23, 55).toISOString(), lateEvening)).toBe(-1);
  });
});
