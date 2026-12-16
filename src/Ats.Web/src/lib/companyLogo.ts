import type { CSSProperties } from 'react';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

/* The id changes with every upload, so the browser can keep each URL cached for good. */
export function companyLogoUrl(slug: string, logoId: string): string {
  return `${apiBaseUrl}/public/companies/${encodeURIComponent(slug)}/logo/${encodeURIComponent(logoId)}`;
}

/* tr, so "ilker" starts with İ. Array.from keeps a letter outside the BMP in one piece. */
export function companyInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr');
}

/* Earthy tones, each with a darker shade for the cut. Every one keeps white letters above 4.5:1. */
const PALETTE = [
  { base: '#B5532F', shade: '#8F3F22' }, // terracotta
  { base: '#66762B', shade: '#4E5B1F' }, // olive
  { base: '#2C6675', shade: '#1F4D59' }, // petrol blue
  { base: '#8F6B12', shade: '#6E520C' }, // mustard
  { base: '#7A4568', shade: '#5E3350' }, // plum
  { base: '#3B7254', shade: '#2B5740' }, // forest
  { base: '#8A5A3C', shade: '#6B442C' }, // clay
  { base: '#4F5D73', shade: '#3B4658' }, // slate
] as const;

const CUTS = [
  (base: string, shade: string) => `linear-gradient(135deg, ${base} 0 56%, ${shade} 56% 100%)`,
  (base: string, shade: string) => `radial-gradient(circle at 100% 100%, ${shade} 0 46%, ${base} 46% 100%)`,
  (base: string, shade: string) => `linear-gradient(45deg, ${shade} 0 38%, ${base} 38% 100%)`,
] as const;

/* Same name, same tile, on every page and every visit. */
export function initialsTileStyle(name: string): CSSProperties {
  const hash = fnv1a(name.trim().toLocaleLowerCase('tr'));
  const { base, shade } = PALETTE[hash % PALETTE.length];
  const cut = CUTS[Math.floor(hash / PALETTE.length) % CUTS.length];
  return { backgroundColor: base, backgroundImage: cut(base, shade) };
}

/* FNV-1a: tiny, and spreads similar names apart. */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (const character of text) {
    hash ^= character.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}
