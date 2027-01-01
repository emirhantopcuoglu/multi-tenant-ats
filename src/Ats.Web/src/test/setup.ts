import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

/* Registers jest-dom matchers and unmounts after each test. RTL only does the cleanup itself when
   Vitest globals are on, and they are off here. */
afterEach(cleanup);

/* Every test runs on the same day, or one that expects "5 Dec" without a year breaks at New Year. Set
   here too, for test files that read the date while loading. */
const TEST_NOW = new Date('2026-12-15T09:00:00Z');
vi.setSystemTime(TEST_NOW);
beforeEach(() => void vi.setSystemTime(TEST_NOW));

/* jsdom has no ResizeObserver. It does no layout either, so there is nothing to report. */
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
