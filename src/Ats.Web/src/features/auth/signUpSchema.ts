import type { TFunction } from 'i18next';
import { z } from 'zod';
import { slugify } from '@/lib/slugify';
import type { Audience } from './audience';
import { hasRequiredCharacters, PASSWORD_MIN_LENGTH } from './companyPassword';

/* Mirror SlugPolicy on the server. */
const SLUG_MIN_LENGTH = 2;
export const SLUG_MAX_LENGTH = 40;

/* Both sides share one form, so every field is always there; only the ones the side shows are checked. */
export function createSignUpSchema(t: TFunction, audience: Audience) {
  const isCompany = audience === 'company';
  const required = z.string().trim().min(1, t('validation.required'));
  const password = z
    .string()
    .min(PASSWORD_MIN_LENGTH, t('validation.passwordMin', { count: PASSWORD_MIN_LENGTH }));

  return z.object({
    email: z.string().email(t('validation.email')),
    password: isCompany ? password.refine(hasRequiredCharacters, t('validation.passwordCharacters')) : password,
    firstName: required,
    lastName: required,
    companyName: isCompany ? required : z.string(),
    slug: isCompany
      ? z
          .string()
          .transform(slugify)
          .pipe(
            z
              .string()
              .min(1, t('validation.required'))
              .min(SLUG_MIN_LENGTH, t('validation.minLength', { count: SLUG_MIN_LENGTH }))
              .max(SLUG_MAX_LENGTH, t('validation.maxLength', { count: SLUG_MAX_LENGTH })),
          )
      : z.string(),
    acceptedConsent: z.boolean().refine((accepted) => isCompany || accepted, t('signUp.consentRequired')),
  });
}

export type SignUpValues = z.infer<ReturnType<typeof createSignUpSchema>>;
