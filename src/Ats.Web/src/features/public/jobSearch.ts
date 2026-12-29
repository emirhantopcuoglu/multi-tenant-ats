import { CITIES_BY_COUNTRY, COUNTRIES, type Country } from '@/types/location';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_ARRANGEMENTS } from '@/types/enums';
import type { MarketplaceJobFilters } from './marketplaceApi';

export interface JobSearch extends Required<MarketplaceJobFilters> {
  country: Country | '';
}

/* Names in the address, also used as the form field names. */
export const JOB_SEARCH_PARAMS: Record<keyof JobSearch, string> = {
  search: 'q',
  country: 'country',
  cities: 'city',
  workArrangement: 'arrangement',
  employmentType: 'type',
  experienceLevel: 'level',
};

/* In the address when a candidate asks for every country instead of their own. */
const ALL_COUNTRIES = 'all';

/* Unknown values in the address become "no filter". */
function asChoice<Value extends string>(value: string | null, choices: readonly Value[]): Value | '' {
  return choices.find((choice) => choice === value) ?? '';
}

/* Cities of another country are dropped, so changing the country starts with all of its cities. */
function citiesIn(country: Country | '', cities: string[]): string[] {
  return country ? CITIES_BY_COUNTRY[country].filter((city) => cities.includes(city)) : [];
}

/* The default country counts until the address names one. */
export function readJobSearch(params: URLSearchParams, defaultCountry: Country | '' = ''): JobSearch {
  const country = params.has(JOB_SEARCH_PARAMS.country)
    ? asChoice(params.get(JOB_SEARCH_PARAMS.country), COUNTRIES)
    : defaultCountry;

  return {
    search: params.get(JOB_SEARCH_PARAMS.search) ?? '',
    country,
    cities: citiesIn(country, params.getAll(JOB_SEARCH_PARAMS.cities)),
    workArrangement: asChoice(params.get(JOB_SEARCH_PARAMS.workArrangement), WORK_ARRANGEMENTS),
    employmentType: asChoice(params.get(JOB_SEARCH_PARAMS.employmentType), EMPLOYMENT_TYPES),
    experienceLevel: asChoice(params.get(JOB_SEARCH_PARAMS.experienceLevel), EXPERIENCE_LEVELS),
  };
}

/* Leaves the page out, so a new search starts on page 1. */
export function jobSearchParams(form: FormData, defaultCountry: Country | '' = ''): URLSearchParams {
  const { cities: cityParam, ...singleParams } = JOB_SEARCH_PARAMS;
  const params = new URLSearchParams();
  for (const name of Object.values(singleParams)) {
    const value = String(form.get(name) ?? '').trim();
    if (value) params.set(name, value);
  }

  const country = asChoice(params.get(JOB_SEARCH_PARAMS.country), COUNTRIES);
  if (!country) return defaultCountry ? withAllCountries(params) : params;
  for (const city of citiesIn(country, form.getAll(cityParam).map(String))) params.append(cityParam, city);
  return params;
}

function withAllCountries(params: URLSearchParams): URLSearchParams {
  params.set(JOB_SEARCH_PARAMS.country, ALL_COUNTRIES);
  return params;
}

/* Every job, also for a candidate whose own country is the default. */
export function allJobsParams(defaultCountry: Country | ''): URLSearchParams {
  return jobSearchParams(new FormData(), defaultCountry);
}

export function countFilters({ search: _search, cities, ...choices }: JobSearch): number {
  return Object.values(choices).filter(Boolean).length + (cities.length > 0 ? 1 : 0);
}

export function readPage(params: URLSearchParams): number {
  const page = Number.parseInt(params.get('page') ?? '', 10);
  return page > 0 ? page : 1;
}
