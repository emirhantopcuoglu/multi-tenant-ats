import { describe, expect, it } from 'vitest';
import en from '@/i18n/en.json';
import tr from '@/i18n/tr.json';
import i18n from '@/i18n';
import { COUNTRIES } from '@/types/location';
import { countryLabel, placeLabel } from './placeLabel';

const turkish = i18n.getFixedT('tr');
const english = i18n.getFixedT('en');

describe('countryLabel', () => {
  it('should name the country in the language of the page', () => {
    expect(countryLabel('Germany', turkish)).toBe('Almanya');
    expect(countryLabel('Germany', english)).toBe('Germany');
  });

  it('should show a country it does not know as stored', () => {
    expect(countryLabel('Portugal', turkish)).toBe('Portugal');
  });

  it('should have a name for every country in both languages', () => {
    expect(Object.keys(tr.country)).toEqual([...COUNTRIES]);
    expect(Object.keys(en.country)).toEqual([...COUNTRIES]);
  });
});

describe('placeLabel', () => {
  it('should put the city before the country', () => {
    expect(placeLabel('Madrid', 'Spain', turkish)).toBe('Madrid, İspanya');
  });

  it('should leave out what is missing', () => {
    expect(placeLabel('Madrid', null, turkish)).toBe('Madrid');
    expect(placeLabel(null, null, turkish)).toBe('');
  });
});
