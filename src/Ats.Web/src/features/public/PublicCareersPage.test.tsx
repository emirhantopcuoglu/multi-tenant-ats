// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PublicJob } from '@/types/job';
import type { PublicCompanyProfile } from './publicCompanyApi';
import { PublicCareersPage } from './PublicCareersPage';

/* i18next is stubbed; `t` returns the key. Data hooks return canned results; the layout is bare. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('./components/PublicLayout', () => ({
  PublicLayout: ({ heading, children }: { heading: ReactNode; children: ReactNode }) => (
    <>
      {heading}
      {children}
    </>
  ),
}));
let company: PublicCompanyProfile;
let jobs: PublicJob[];
vi.mock('./usePublicCompany', () => ({
  usePublicCompany: () => ({ isLoading: false, isError: false, data: company }),
}));
vi.mock('./usePublicJobs', () => ({
  usePublicJobs: () => ({ isLoading: false, isError: false, data: { items: jobs } }),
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
    jobs = [];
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
    expect(screen.getByText('2015')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'acme.example.com' })).toHaveAttribute(
      'href',
      'https://www.acme.example.com/about',
    );
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://www.linkedin.com/company/acme',
    );
    expect(screen.getByRole('link', { name: 'GitHub' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
    const benefits = screen.getByRole('region', { name: 'public.careers.benefits' });
    expect(benefits).toHaveTextContent('benefit.MealCard');
    expect(benefits).toHaveTextContent('benefit.FlexibleHours');
  });

  it('should leave out the parts a company never filled in', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Acme Inc' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'public.careers.about' })).not.toBeInTheDocument();
    expect(screen.queryByText(/companySector\./)).not.toBeInTheDocument();
  });

  it('should lead to other companies when there are no open positions', () => {
    renderPage();

    expect(screen.getByRole('link', { name: 'public.careers.browseOthers' })).toHaveAttribute('href', '/');
  });

  it('should list the open positions with the day they were published', () => {
    jobs = [
      {
        id: 'job-1',
        title: 'Backend Developer',
        department: 'Engineering',
        city: 'İstanbul',
        country: 'Türkiye',
        employmentType: 'FullTime',
        experienceLevel: 'Mid',
        workArrangement: 'Hybrid',
        status: 'Published',
        slug: 'backend-developer',
        createdAtUtc: '2024-03-01T12:00:00Z',
        publishedAtUtc: '2024-03-05T12:00:00Z',
        expiresAtUtc: null,
        closeReason: null,
        canBeRepublished: false,
      },
    ];

    renderPage();

    const link = screen.getByRole('link', { name: /Backend Developer/ });
    expect(link).toHaveAttribute('href', '/acme/jobs/backend-developer');
    expect(link).toHaveTextContent('March 5, 2024');
  });
});
