// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketplaceJob } from '@/types/marketplace';
import { MarketplacePage } from './MarketplacePage';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('./components/PublicLayout', () => ({
  PublicLayout: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <>
      <h1>{title}</h1>
      {children}
    </>
  ),
}));
const home = vi.hoisted(() => ({ country: '' }));
vi.mock('./useDefaultCountry', () => ({ useDefaultCountry: () => ({ country: home.country, isLoading: false }) }));
const feed = vi.hoisted(() => ({ jobs: [] as MarketplaceJob[], requests: [] as unknown[], isPlaceholderData: false }));
vi.mock('./useMarketplaceJobs', () => ({
  useMarketplaceJobs: (page: number, filters: object) => {
    feed.requests.push({ page, ...filters });
    return { data: { items: feed.jobs, totalCount: feed.jobs.length, totalPages: 1 }, isError: false, isPlaceholderData: feed.isPlaceholderData };
  },
  useMarketplaceTotals: () => ({ data: { openJobs: 1, hiringCompanies: 1 }, isLoading: false }),
}));

const job: MarketplaceJob = {
  id: 'job-1',
  title: 'Backend Developer',
  companyName: 'Pergel Yazılım',
  companySlug: 'pergel-yazilim',
  city: 'İstanbul',
  country: 'Türkiye',
  employmentType: 'FullTime',
  experienceLevel: 'Mid',
  workArrangement: 'Hybrid',
  slug: 'backend-developer',
  publishedAtUtc: null,
  companyLogoId: null,
  companyHasResponseBadge: false,
};

function Address() {
  return <output>{useLocation().search}</output>;
}

const renderAt = (address: string) =>
  render(
    <MemoryRouter initialEntries={[address]}>
      <MarketplacePage />
      <Address />
    </MemoryRouter>,
  );

describe('MarketplacePage', () => {
  beforeEach(() => {
    feed.jobs = [job];
    feed.requests = [];
    feed.isPlaceholderData = false;
    home.country = '';
  });

  it('should keep text that was typed but not searched yet when a list choice changes', async () => {
    renderAt('/?page=3');

    await userEvent.type(screen.getByLabelText('public.marketplace.search'), ' backend ');
    await userEvent.selectOptions(screen.getByLabelText('public.marketplace.filterType'), 'FullTime');

    expect(screen.getByText('?q=backend&type=FullTime')).toBeInTheDocument();
    expect(feed.requests.at(-1)).toMatchObject({ page: 1, search: 'backend', employmentType: 'FullTime' });
  });

  it('should empty the boxes and keep the search in place when the filters are cleared', async () => {
    // The empty result stays on screen until the new one arrives.
    feed.jobs = [];
    feed.isPlaceholderData = true;
    renderAt('/?q=welder&country=Türkiye&city=Rize');

    await userEvent.click(screen.getByRole('button', { name: 'public.marketplace.clearFilters' }));

    expect(screen.getByLabelText('public.marketplace.search')).toHaveValue('');
    expect(screen.getByLabelText('public.marketplace.filterCountry')).toHaveValue('');
    expect(feed.requests.at(-1)).toMatchObject({ search: '', country: '', cities: [] });
  });

  it('should search in every picked city and find one typed with Turkish letters', async () => {
    renderAt('/?country=Türkiye');

    await userEvent.click(screen.getByRole('button', { name: /filterCity/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ankara' }));
    await userEvent.type(screen.getByLabelText('public.marketplace.citySearch'), 'İZM');
    await userEvent.click(screen.getByRole('checkbox', { name: 'İzmir' }));

    expect(screen.queryByRole('checkbox', { name: 'Ankara' })).not.toBeInTheDocument();
    expect(screen.getByText(encodeURI('?country=Türkiye&city=Ankara&city=İzmir'))).toBeInTheDocument();
    expect(feed.requests.at(-1)).toMatchObject({ country: 'Türkiye', cities: ['Ankara', 'İzmir'] });
  });

  it('should drop the picked cities when the country changes', async () => {
    renderAt('/?q=chef&country=Türkiye&city=Ankara');

    await userEvent.selectOptions(screen.getByLabelText('public.marketplace.filterCountry'), 'Germany');

    expect(screen.getByText('?q=chef&country=Germany')).toBeInTheDocument();
  });

  it('should start with the country of the candidate and let them leave it', async () => {
    home.country = 'Türkiye';
    renderAt('/');
    expect(feed.requests.at(-1)).toMatchObject({ country: 'Türkiye' });

    await userEvent.click(screen.getByRole('button', { name: 'public.marketplace.clearFilters' }));

    expect(screen.getByText('?country=all')).toBeInTheDocument();
    expect(feed.requests.at(-1)).toMatchObject({ country: '', cities: [] });
  });

  it('should leave the search out when nothing is published', () => {
    feed.jobs = [];
    renderAt('/');

    expect(screen.getByRole('heading', { name: 'public.marketplace.none' })).toBeInTheDocument();
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });

  it('should ignore values in the address that are not a choice', () => {
    renderAt('/?type=Bogus&page=abc');

    expect(feed.requests.at(-1)).toMatchObject({ page: 1, employmentType: '' });
    expect(screen.getByRole('link', { name: /Backend Developer/ })).toHaveAttribute(
      'href',
      '/pergel-yazilim/jobs/backend-developer',
    );
  });
});
