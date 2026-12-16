import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { isLinkToSite } from '@/lib/validation';
import { serverFieldError } from './companyProfileSchema';

const t = ((key: string) => key) as unknown as TFunction;

describe('serverFieldError', () => {
  it('should put a social link error under that link', () => {
    expect(serverFieldError('tenant_profile.x_invalid', t)).toEqual({
      field: 'xUrl',
      message: 'settings.company.socialInvalid',
    });
  });

  it('should leave errors that belong to no field to the toast', () => {
    expect(serverFieldError('tenant_profile.not_found', t)).toBeNull();
    expect(serverFieldError(undefined, t)).toBeNull();
  });
});

describe('isLinkToSite', () => {
  it.each([
    'https://github.com/acme',
    'https://www.github.com/acme',
  ])('should accept %s', (url) => {
    expect(isLinkToSite(url, ['github.com'])).toBe(true);
  });

  it.each([
    'http://github.com/acme',
    'https://evilgithub.com/acme',
    'https://github.com.example.org/acme',
    'https://github.com@example.org/acme',
    'https://github.com:8443/acme',
    'github.com/acme',
  ])('should reject %s', (url) => {
    expect(isLinkToSite(url, ['github.com'])).toBe(false);
  });
});
