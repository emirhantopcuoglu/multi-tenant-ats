import type { TFunction } from 'i18next';
import { z } from 'zod';
import type { Audience } from './audience';

export const PASSWORD_MIN_LENGTH = 8;

/* Mirrors ASP.NET Identity's rules, which only company accounts have. */
const REQUIRED_CHARACTERS = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/];

function hasRequiredCharacters(password: string): boolean {
  return REQUIRED_CHARACTERS.every((pattern) => pattern.test(password));
}

export function createPasswordSchema(t: TFunction, audience: Audience) {
  const password = z
    .string()
    .min(PASSWORD_MIN_LENGTH, t('validation.passwordMin', { count: PASSWORD_MIN_LENGTH }));

  return audience === 'company' ? password.refine(hasRequiredCharacters, t('validation.passwordCharacters')) : password;
}
