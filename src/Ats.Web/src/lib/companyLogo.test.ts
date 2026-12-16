import { describe, expect, it } from 'vitest';
import { companyInitials, initialsTileStyle } from './companyLogo';

describe('companyInitials', () => {
  it('should take the first letter of the first two words', () => {
    expect(companyInitials('Pergel Yazılım Teknoloji')).toBe('PY');
    expect(companyInitials('  Lodos  ')).toBe('L');
  });

  it('should uppercase Turkish letters the Turkish way', () => {
    expect(companyInitials('ilke ışık')).toBe('İI');
  });
});

describe('initialsTileStyle', () => {
  it('should give a name the same tile every time, whatever its spacing or case', () => {
    expect(initialsTileStyle('Defne Sağlık')).toEqual(initialsTileStyle('  defne sağlık '));
  });

  it('should spread different names over different tiles', () => {
    const names = ['Pergel', 'Lodos', 'Defne', 'Anka', 'Mavi', 'Çınar', 'Kuzey', 'Poyraz', 'Ege', 'Toros'];
    const tiles = new Set(names.map((name) => JSON.stringify(initialsTileStyle(name))));

    expect(tiles.size).toBeGreaterThan(5);
  });
});
