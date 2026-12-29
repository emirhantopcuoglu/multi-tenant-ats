import { describe, expect, it } from 'vitest';
import { slugify, slugifyWhileTyping } from './slugify';

/* The field is rewritten after every key, so the result has to be typed the same way. */
function typed(text: string): string {
  return [...text].reduce((value, key) => slugifyWhileTyping(value + key), '');
}

describe('slugify', () => {
  it.each([
    ['Kervan Gıda', 'kervan-gida'],
    ['İzmir Çelik & Oğulları', 'izmir-celik-ogullari'],
    ['  --a--  ', 'a'],
  ])('should turn %j into %j', (value, slug) => {
    expect(slugify(value)).toBe(slug);
  });

  it.each([
    ['kervan-gida', 'kervan-gida'],
    ['Kervan Gıda', 'kervan-gida'],
  ])('should let %j be typed key by key', (text, slug) => {
    expect(typed(text)).toBe(slug);
  });
});
