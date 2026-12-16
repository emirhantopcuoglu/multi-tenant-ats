// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicCompanyProfile } from './publicCompanyApi';
import { PublicCareersPage } from './PublicCareersPage';

/* i18next is stubbed; `t` returns the key. Data hooks return canned results; the layout is bare. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('./components/PublicLayout', () => ({
  PublicLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
let company: PublicCompanyProfile;
vi.mock('./usePublicCompany', () => ({
  usePublicCompany: () => ({ isLoading: false, isError: false, data: company }),
}));
vi.mock('./usePublicJobs', () => ({
  usePublicJobs: () => ({ isLoading: false, isError: false, data: { items: [] } }),
}));

function bareCompany(): PublicCompanyProfile {
  return {
    companyName: 'Acme Inc',
    slug: 'acme',
    description: null,
    website: null,
    location: null,
    sector: null,
    employeeCount: null,
    foundedYear: null,
    linkedInUrl: null,
    instagramUrl: null,
    xUrl: null,
    gitHubUrl: null,
    benefits: [],
    logoId: null,
    openJobCount: 0,
    hasResponseBadge: false,
  };
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/acme']}>
      <Routes>
        <Route path="/:slug" element={<PublicCareersPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('PublicCareersPage', () => {
  beforeEach(() => {
    company = bareCompany();
  });

  it('should show the company details it filled in', () => {
    company = {
      ...bareCompany(),
      sector: 'Technology',
      employeeCount: 'From51To200',
      foundedYear: 2015,
      website: 'https://www.acme.example.com/about',
      linkedInUrl: 'https://www.linkedin.com/company/acme',
      gitHubUrl: 'https://github.com/acme',
      benefits: ['MealCard', 'FlexibleHours'],
    };

    renderPage();

    expect(screen.getByText('companySector.Technology')).toBeInTheDocument();
    expect(screen.getByText('employeeCountRange.From51To200')).toBeInTheDocument();
    expect(screen.getByText('public.careers.founded')).toBeInTheDocument();
    const links = within(screen.getByRole('list', { name: 'public.careers.links' }));
    expect(links.getByRole('link', { name: 'acme.example.com' })).toHaveAttribute(
      'href',
      'https://www.acme.example.com/about',
    );
    expect(links.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/company/acme',
    );
    expect(links.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
    expect(links.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
    const benefits = screen.getByRole('region', { name: 'public.careers.benefits' });
    expect(benefits).toHaveTextContent('benefit.MealCard');
    expect(benefits).toHaveTextContent('benefit.FlexibleHours');
  });

  it('should leave out the parts a company never filled in', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Acme Inc' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'public.careers.links' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'public.careers.benefits' })).not.toBeInTheDocument();
    expect(screen.queryByText(/companySector\./)).not.toBeInTheDocument();
  });
});
