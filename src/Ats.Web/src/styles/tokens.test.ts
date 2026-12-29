import { describe, expect, it } from 'vitest';
import css from './tokens.css?raw';

function readPalette(selector: string): Record<string, string> {
  const block = css.split(`${selector} {`)[1].split('}')[0];
  return Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map((match) => [match[1], match[2]]));
}

/* WCAG relative luminance. */
function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

const MINIMUM_TEXT_CONTRAST = 4.5;
const MINIMUM_EDGE_CONTRAST = 3;

const TEXT_ON_SURFACE = [
  ...['bg', 'card', 'elevated', 'divider', 'accent-subtle'].flatMap((surface) => [
    ['text', surface],
    ['text-muted', surface],
    ['accent', surface],
  ]),
  ...['success', 'warning', 'danger', 'info'].flatMap((status) => [
    [status, 'bg'],
    [status, 'elevated'],
    [status, `${status}-bg`],
    ['status-fg', status],
  ]),
  ['accent-fg', 'accent'],
  ['accent-fg', 'accent-hover'],
  ['primary-fg', 'primary'],
  ['primary-fg', 'primary-hover'],
  ['highlight-fg', 'highlight'],
];

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('%s palette', (_theme, selector) => {
  // The dark block only lists what differs.
  const palette = { ...readPalette(':root'), ...readPalette(selector) };

  it.each(TEXT_ON_SURFACE)('keeps %s readable on %s', (text, surface) => {
    expect(contrast(palette[text], palette[surface])).toBeGreaterThanOrEqual(MINIMUM_TEXT_CONTRAST);
  });

  it.each(['text', 'text-muted', 'highlight'])('keeps %s readable on the dark frame', (text) => {
    const darkPalette = { ...readPalette(':root'), ...readPalette('.dark') };

    expect(contrast(darkPalette[text], palette.frame)).toBeGreaterThanOrEqual(MINIMUM_TEXT_CONTRAST);
  });

  it('keeps the edge of form fields visible', () => {
    expect(contrast(palette.field, palette.bg)).toBeGreaterThanOrEqual(MINIMUM_EDGE_CONTRAST);
  });
});
