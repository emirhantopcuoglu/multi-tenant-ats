// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResponseRate } from '@/types/dashboard';
import { ResponseRateSection } from './ResponseRateSection';
import { useResponseRate } from './useResponseRate';

/* i18next is stubbed; `t` returns the key, with the count when there is one. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) => (options?.count === undefined ? key : `${key} ${options.count}`),
    i18n: { language: 'en' },
  }),
}));
vi.mock('./useResponseRate', () => ({ useResponseRate: vi.fn() }));

const RULE = { minimumApplications: 20, requiredPercent: 75, windowMonths: 12, countedAfterDays: 14 };

function showRate(rate: Partial<ResponseRate> | undefined) {
  vi.mocked(useResponseRate).mockReturnValue({
    isLoading: false,
    data: rate && { ...RULE, state: 'Earned', countedApplications: 0, answeredApplications: 0, ratePercent: null, ...rate },
  } as ReturnType<typeof useResponseRate>);
  render(<ResponseRateSection />);
}

describe('ResponseRateSection', () => {
  beforeEach(() => vi.mocked(useResponseRate).mockReset());

  it('should show the rate against the target once enough applications count', () => {
    showRate({ state: 'BelowTarget', countedApplications: 25, answeredApplications: 15, ratePercent: 60 });

    const bar = screen.getByRole('progressbar', { name: 'overview.responseRate.title' });
    expect(bar).toHaveAttribute('aria-valuenow', '60');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(screen.getByRole('heading')).toHaveTextContent('60%');
  });

  it.each([
    // 75% of 25 is 18.75, so 19 answers are needed.
    { counted: 25, answered: 15, missing: 4 },
    { counted: 40, answered: 29, missing: 1 },
  ])('should say that $missing answers are missing with $answered of $counted', ({ counted, answered, missing }) => {
    showRate({ state: 'BelowTarget', countedApplications: counted, answeredApplications: answered, ratePercent: 60 });

    expect(screen.getByText(`overview.responseRate.belowTarget ${missing}`)).toBeInTheDocument();
  });

  it('should count towards the minimum before there is a rate to judge', () => {
    showRate({ state: 'NotEnoughApplications', countedApplications: 11, answeredApplications: 11, ratePercent: 100 });

    const bar = screen.getByRole('progressbar', { name: 'overview.responseRate.countLabel' });
    expect(bar).toHaveAttribute('aria-valuenow', '11');
    expect(bar).toHaveAttribute('aria-valuemax', '20');
    expect(screen.getByRole('heading')).not.toHaveTextContent('100%');
  });

  it('should not draw an empty bar when nothing counts yet', () => {
    showRate({ state: 'NotEnoughApplications' });

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('overview.responseRate.nothingCounted')).toBeInTheDocument();
  });

  it('should say so when the figures could not be loaded', () => {
    showRate(undefined);

    expect(screen.getByText('overview.responseRate.loadError')).toBeInTheDocument();
  });
});
