import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { fromIsoMonth, monthYearError, resumeTextError, toIsoMonth } from './resumeRules';

/* Returns the key, so the assertions name the rule that failed. */
const t = ((key: string) => key) as unknown as TFunction;

describe('resumeTextError', () => {
  it.each(['Yapı Kredi A.Ş.', 'AT&T', 'C# ile .NET (ileri)', 'Microsoft Certified: Azure', 'O’Reilly / Safari'])(
    'should accept %s',
    (value) => {
      expect(resumeTextError(value, 100, t)).toBeNull();
    },
  );

  it.each([
    ['   ', 'validation.required'],
    ['A', 'validation.minLength'],
    ['<b>Acme</b>', 'validation.resumeCharacters'],
    ['Acme 😀', 'validation.resumeCharacters'],
    ['1234', 'validation.needsLetter'],
  ])('should reject %j with %s', (value, error) => {
    expect(resumeTextError(value, 100, t)).toBe(error);
  });

  it('should measure the text after spaces are collapsed', () => {
    expect(resumeTextError(`a${' '.repeat(200)}b`, 100, t)).toBeNull();
  });
});

describe('monthYearError', () => {
  const now = new Date(2026, 4, 15);

  it('should accept the current month but not the next one', () => {
    expect(monthYearError({ month: '5', year: '2026' }, t, now)).toBeNull();
    expect(monthYearError({ month: '6', year: '2026' }, t, now)).toBe('validation.futureMonth');
  });

  it('should accept seventy years back but not a month more', () => {
    expect(monthYearError({ month: '5', year: '1956' }, t, now)).toBeNull();
    expect(monthYearError({ month: '4', year: '1956' }, t, now)).toBe('validation.tooOld');
  });

  it('should need both the month and the year', () => {
    expect(monthYearError({ month: '5', year: '' }, t, now)).toBe('validation.monthYearRequired');
  });
});

describe('month conversion', () => {
  it('should round-trip through the API format', () => {
    expect(toIsoMonth({ month: '3', year: '2021' })).toBe('2021-03-01');
    expect(fromIsoMonth('2021-03-01')).toEqual({ month: '3', year: '2021' });
  });
});
