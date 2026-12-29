import { describe, expect, it } from 'vitest';
import { hasAnalysisTimedOut } from './cvAnalysis';

const NOW = new Date('2026-12-29T12:00:00Z').getTime();

describe('hasAnalysisTimedOut', () => {
  it('should keep waiting for a recent application', () => {
    expect(hasAnalysisTimedOut('2026-12-29T11:30:00Z', NOW)).toBe(false);
  });

  it('should give up on one sent more than an hour ago', () => {
    expect(hasAnalysisTimedOut('2026-12-29T10:59:00Z', NOW)).toBe(true);
  });
});
