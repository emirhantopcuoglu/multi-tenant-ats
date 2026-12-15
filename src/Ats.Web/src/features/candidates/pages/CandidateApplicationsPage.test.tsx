// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CandidateApplicationItem } from '../candidateApplicationsApi';
import { CandidateApplicationsPage } from './CandidateApplicationsPage';

/* i18next is stubbed; `t` returns the key. The layout and the banner have their own providers. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'tr' } }),
}));
vi.mock('@/features/public/components/PublicLayout', () => ({
  PublicLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('../components/EmailVerificationBanner', () => ({ EmailVerificationBanner: () => null }));

const state = vi.hoisted(() => ({ items: [] as CandidateApplicationItem[] }));
vi.mock('../useCandidateApplications', () => ({
  useCandidateApplications: () => ({
    isLoading: false,
    isError: false,
    data: { items: state.items, totalPages: 1 },
    refetch: vi.fn(),
  }),
}));

function itemOf(overrides: Partial<CandidateApplicationItem>): CandidateApplicationItem {
  return {
    id: 'application-1',
    jobTitle: 'Veri Mühendisi',
    companyName: 'Defne Yazılım',
    companySlug: 'defne',
    jobSlug: 'veri-muhendisi',
    appliedAtUtc: '2026-12-01T09:00:00Z',
    status: 'Active',
    currentStageName: 'Screening',
    lastCompanyActivityAtUtc: null,
    ...overrides,
  };
}

function renderPage(items: CandidateApplicationItem[]) {
  state.items = items;
  render(
    <MemoryRouter>
      <CandidateApplicationsPage />
    </MemoryRouter>,
  );
}

describe('CandidateApplicationsPage — last interest', () => {
  it('should show when the company last looked at an active application', () => {
    renderPage([itemOf({ lastCompanyActivityAtUtc: '2026-12-13T10:00:00Z' })]);

    expect(screen.getByText('candidatePortal.lastInterest')).toBeInTheDocument();
  });

  it('should say so when the company has not opened it yet', () => {
    renderPage([itemOf({ lastCompanyActivityAtUtc: null })]);

    expect(screen.getByText('candidatePortal.notOpenedYet')).toBeInTheDocument();
  });

  it('should leave it out once the application is closed', () => {
    // The status already says how it ended.
    renderPage([itemOf({ status: 'Rejected', lastCompanyActivityAtUtc: '2026-12-13T10:00:00Z' })]);

    expect(screen.queryByText('candidatePortal.lastInterest')).not.toBeInTheDocument();
    expect(screen.queryByText('candidatePortal.notOpenedYet')).not.toBeInTheDocument();
  });
});
