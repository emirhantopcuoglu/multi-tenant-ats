// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CandidateApplicationItem } from '../candidateApplicationsApi';
import { CandidateApplicationsPage } from './CandidateApplicationsPage';

/* i18next is stubbed; `t` returns the key. The layout and the banner have their own providers. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, values?: { count?: number }) => (values?.count === undefined ? key : `${key} ${values.count}`),
    i18n: { language: 'tr' },
  }),
}));
vi.mock('@/features/public/components/PublicLayout', () => ({
  PublicLayout: ({ description, children }: { description: ReactNode; children: ReactNode }) => (
    <>
      <p data-testid="summary">{description}</p>
      {children}
    </>
  ),
}));
vi.mock('../components/EmailVerificationBanner', () => ({ EmailVerificationBanner: () => null }));

const state = vi.hoisted(() => ({ items: [] as CandidateApplicationItem[], isError: false, activeJobIds: new Set<string>() }));
const refetch = vi.hoisted(() => vi.fn());
vi.mock('../useCandidateApplications', () => ({
  useCandidateApplications: () => ({
    isLoading: false,
    isError: state.isError,
    data: { items: state.items, totalCount: state.items.length, totalPages: 1 },
    refetch,
  }),
}));
vi.mock('../useAppliedJobIds', () => ({ useAppliedJobIds: () => ({ data: state.activeJobIds }) }));

function itemOf(overrides: Partial<CandidateApplicationItem>): CandidateApplicationItem {
  return {
    id: 'application-1',
    jobTitle: 'Veri Mühendisi',
    companyName: 'Defne Yazılım',
    companySlug: 'defne',
    companyLogoId: null,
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

beforeEach(() => {
  state.isError = false;
  state.activeJobIds = new Set();
});

describe('CandidateApplicationsPage', () => {
  it('should open the tracking page from anywhere on the row', () => {
    renderPage([itemOf({})]);

    expect(screen.getByRole('link', { name: /Veri Mühendisi.*Defne Yazılım.*stage\.Screening.*status\.Active/ })).toHaveAttribute(
      'href',
      '/candidate/applications/application-1',
    );
  });

  it('should sum up how many applications there are and how many are active', () => {
    state.activeJobIds = new Set(['job-1']);

    renderPage([itemOf({}), itemOf({ id: 'application-2', status: 'Rejected' })]);

    expect(screen.getByTestId('summary')).toHaveTextContent(
      'candidatePortal.applicationCount 2, candidatePortal.activeCount 1',
    );
  });

  it('should leave the active count out when nothing is active', () => {
    renderPage([itemOf({ status: 'Withdrawn' })]);

    expect(screen.getByTestId('summary').textContent).toBe('candidatePortal.applicationCount 1');
  });

  it('should lead to the jobs when there is no application', () => {
    renderPage([]);

    expect(screen.getByRole('link', { name: 'candidatePortal.exploreJobs' })).toHaveAttribute('href', '/');
    expect(screen.getByTestId('summary')).toBeEmptyDOMElement();
  });

  it('should offer to load again after an error', async () => {
    state.isError = true;
    renderPage([]);

    await userEvent.setup().click(screen.getByRole('button', { name: 'candidatePortal.retry' }));

    expect(refetch).toHaveBeenCalledOnce();
  });
});

describe('CandidateApplicationsPage: last interest', () => {
  it('should show when the company last looked at an active application', () => {
    renderPage([itemOf({ lastCompanyActivityAtUtc: '2026-12-13T10:00:00Z' })]);

    expect(screen.getByText('candidatePortal.lastInterest')).toBeInTheDocument();
  });

  it('should say so when the company has not opened it yet', () => {
    renderPage([itemOf({ lastCompanyActivityAtUtc: null })]);

    expect(screen.getByText('candidatePortal.notOpenedYet')).toBeInTheDocument();
  });

  it('should show the application date instead once the application is closed', () => {
    // The status already says how it ended.
    renderPage([itemOf({ status: 'Rejected', lastCompanyActivityAtUtc: '2026-12-13T10:00:00Z' })]);

    expect(screen.getByText('candidatePortal.appliedOn')).toBeInTheDocument();
    expect(screen.queryByText('candidatePortal.lastInterest')).not.toBeInTheDocument();
    expect(screen.queryByText('candidatePortal.notOpenedYet')).not.toBeInTheDocument();
  });
});
