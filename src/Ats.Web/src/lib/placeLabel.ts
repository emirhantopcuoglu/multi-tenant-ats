import type { TFunction } from 'i18next';
import { COUNTRIES, type Country } from '@/types/location';

function isKnownCountry(name: string): name is Country {
  return (COUNTRIES as readonly string[]).includes(name);
}

/* Countries are stored by one fixed name; only what is shown follows the language. */
export function countryLabel(country: string, t: TFunction): string {
  return isKnownCountry(country) ? t(`country.${country}`) : country;
}

/* Empty when neither is known. */
export function placeLabel(city: string | null, country: string | null, t: TFunction): string {
  return [city, country && countryLabel(country, t)].filter(Boolean).join(', ');
}
