import { z } from 'zod';
import type { TFunction } from 'i18next';
import { SOCIAL_LINK_FIELDS, SOCIAL_PLATFORMS, type SocialPlatform } from '@/lib/socialLinks';
import { isAbsoluteHttpUrl, isLinkToSite } from '@/lib/validation';
import {
  BENEFITS,
  COMPANY_SECTORS,
  EMPLOYEE_COUNT_RANGES,
  type Benefit,
  type CompanySector,
  type EmployeeCountRange,
} from '@/types/enums';
import type { CompanyProfile, UpdateCompanyProfileRequest } from './companyProfileApi';

/* Mirror the Tenant constants on the backend. */
const DESCRIPTION_MAX_LENGTH = 2000;
const WEBSITE_MAX_LENGTH = 300;
const LOCATION_MAX_LENGTH = 200;
const SOCIAL_LINK_MAX_LENGTH = 300;
const EARLIEST_FOUNDED_YEAR = 1800;

/* Strings, '' when empty, the way inputs and selects report them. toRequest turns '' into null. */
export interface CompanyProfileFormValues {
  description: string;
  website: string;
  location: string;
  sector: CompanySector | '';
  employeeCount: EmployeeCountRange | '';
  foundedYear: string;
  linkedInUrl: string;
  instagramUrl: string;
  xUrl: string;
  gitHubUrl: string;
  benefits: Benefit[];
}

export function buildCompanyProfileSchema(t: TFunction) {
  const thisYear = new Date().getFullYear();

  return z.object({
    description: z
      .string()
      .trim()
      .max(DESCRIPTION_MAX_LENGTH, t('validation.maxLength', { count: DESCRIPTION_MAX_LENGTH })),
    website: z
      .string()
      .trim()
      .max(WEBSITE_MAX_LENGTH, t('validation.maxLength', { count: WEBSITE_MAX_LENGTH }))
      .refine((value) => value === '' || isAbsoluteHttpUrl(value), t('validation.url')),
    location: z
      .string()
      .trim()
      .max(LOCATION_MAX_LENGTH, t('validation.maxLength', { count: LOCATION_MAX_LENGTH })),
    sector: z.enum(['', ...COMPANY_SECTORS]),
    employeeCount: z.enum(['', ...EMPLOYEE_COUNT_RANGES]),
    foundedYear: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || isYearBetween(value, EARLIEST_FOUNDED_YEAR, thisYear),
        foundedYearMessage(t),
      ),
    linkedInUrl: socialLink(t, SOCIAL_PLATFORMS.linkedInUrl),
    instagramUrl: socialLink(t, SOCIAL_PLATFORMS.instagramUrl),
    xUrl: socialLink(t, SOCIAL_PLATFORMS.xUrl),
    gitHubUrl: socialLink(t, SOCIAL_PLATFORMS.gitHubUrl),
    benefits: z.array(z.enum(BENEFITS)),
  });
}

function socialLink(t: TFunction, platform: SocialPlatform) {
  return z
    .string()
    .trim()
    .refine(
      (value) => value === '' || (value.length <= SOCIAL_LINK_MAX_LENGTH && isLinkToSite(value, platform.hosts)),
      t('settings.company.socialInvalid', { site: platform.name }),
    );
}

function foundedYearMessage(t: TFunction) {
  return t('settings.company.foundedYearRange', { min: EARLIEST_FOUNDED_YEAR, max: new Date().getFullYear() });
}

function isYearBetween(value: string, min: number, max: number): boolean {
  if (!/^\d{4}$/.test(value)) return false;
  const year = Number(value);
  return year >= min && year <= max;
}

export function toFormValues(profile: CompanyProfile): CompanyProfileFormValues {
  return {
    description: profile.description ?? '',
    website: profile.website ?? '',
    location: profile.location ?? '',
    sector: profile.sector ?? '',
    employeeCount: profile.employeeCount ?? '',
    foundedYear: profile.foundedYear?.toString() ?? '',
    linkedInUrl: profile.linkedInUrl ?? '',
    instagramUrl: profile.instagramUrl ?? '',
    xUrl: profile.xUrl ?? '',
    gitHubUrl: profile.gitHubUrl ?? '',
    benefits: profile.benefits,
  };
}

/* The form checks the same rules first, so these come back only when the two drift apart. */
export function serverFieldError(
  code: string | undefined,
  t: TFunction,
): { field: keyof CompanyProfileFormValues; message: string } | null {
  if (code === 'tenant_profile.website_invalid') return { field: 'website', message: t('validation.url') };
  if (code === 'tenant_profile.founded_year_invalid') return { field: 'foundedYear', message: foundedYearMessage(t) };

  const socialField = SOCIAL_LINK_FIELDS.find((field) => SOCIAL_PLATFORMS[field].errorCode === code);
  return socialField
    ? { field: socialField, message: t('settings.company.socialInvalid', { site: SOCIAL_PLATFORMS[socialField].name }) }
    : null;
}

/* The API uses null for cleared. */
export function toRequest(form: CompanyProfileFormValues, version: number): UpdateCompanyProfileRequest {
  return {
    description: form.description || null,
    website: form.website || null,
    location: form.location || null,
    sector: form.sector || null,
    employeeCount: form.employeeCount || null,
    foundedYear: form.foundedYear ? Number(form.foundedYear) : null,
    linkedInUrl: form.linkedInUrl || null,
    instagramUrl: form.instagramUrl || null,
    xUrl: form.xUrl || null,
    gitHubUrl: form.gitHubUrl || null,
    benefits: form.benefits,
    version,
  };
}
