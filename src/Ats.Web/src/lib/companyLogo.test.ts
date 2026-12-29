import { describe, expect, it } from 'vitest';
import { companyInitials } from './companyLogo';

describe('companyInitials', () => {
  it('should take the first letter of the first two words', () => {
    expect(companyInitials('Pergel Yazılım Teknoloji')).toBe('PY');
    expect(companyInitials('  Lodos  ')).toBe('L');
  });

  it('should uppercase Turkish letters the Turkish way', () => {
    expect(companyInitials('ilke ışık')).toBe('İI');
  });
});
