import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORK_ARRANGEMENTS } from '@/types/enums';
import type { MarketplaceJobFilters } from './marketplaceApi';

export type JobSearch = Required<MarketplaceJobFilters>;

/* Names in the address, also used as the form field names. */
export const JOB_SEARCH_PARAMS: Record<keyof JobSearch, string> = {
  search: 'q',
  location: 'loc',
  workArrangement: 'arrangement',
  employmentType: 'type',
  experienceLevel: 'level',
};

/* Unknown values in the address become "no filter". */
function readChoice(params: URLSearchParams, name: string, choices: readonly string[]): string {
  const value = params.get(name) ?? '';
  return choices.includes(value) ? value : '';
}

export function readJobSearch(params: URLSearchParams): JobSearch {
  return {
    search: params.get(JOB_SEARCH_PARAMS.search) ?? '',
    location: params.get(JOB_SEARCH_PARAMS.location) ?? '',
    workArrangement: readChoice(params, JOB_SEARCH_PARAMS.workArrangement, WORK_ARRANGEMENTS),
    employmentType: readChoice(params, JOB_SEARCH_PARAMS.employmentType, EMPLOYMENT_TYPES),
    experienceLevel: readChoice(params, JOB_SEARCH_PARAMS.experienceLevel, EXPERIENCE_LEVELS),
  };
}

/* Leaves the page out, so a new search starts on page 1. */
export function jobSearchParams(form: FormData): URLSearchParams {
  const params = new URLSearchParams();
  for (const name of Object.values(JOB_SEARCH_PARAMS)) {
    const value = String(form.get(name) ?? '').trim();
    if (value) params.set(name, value);
  }
  return params;
}

export function readPage(params: URLSearchParams): number {
  const page = Number.parseInt(params.get('page') ?? '', 10);
  return page > 0 ? page : 1;
}
