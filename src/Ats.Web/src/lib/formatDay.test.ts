import { describe, expect, it } from 'vitest';
import { formatDay } from './formatDay';

const now = new Date('2026-12-29T12:00:00Z');

describe('formatDay', () => {
  it('should leave out the current year', () => {
    expect(formatDay('2026-12-28T12:00:00Z', 'tr', now)).toBe('28 Aralık');
  });

  it('should add the year for any other year', () => {
    expect(formatDay('2025-12-28T12:00:00Z', 'tr', now)).toBe('28 Aralık 2025');
  });
});
