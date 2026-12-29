// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CurrentUser } from '@/types/auth';
import { PublicLayout } from './PublicLayout';
import { PublicNotFound } from './PublicNotFound';

/* i18next is stubbed; `t` returns the key. Header widgets with their own providers are left out. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const auth = vi.hoisted(() => ({ user: null as CurrentUser | null }));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ user: auth.user, logout: vi.fn() }) }));
vi.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('@/components/ThemeToggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/features/notifications/components/CandidateNotificationBell', () => ({
  CandidateNotificationBell: () => null,
}));

const candidate: CurrentUser = {
  kind: 'candidate',
  id: 'candidate-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.test',
  status: 'Active',
  deletionDueAtUtc: null,
  isEmailVerified: true,
};

const renderAt = (path: string, page = <PublicLayout>page</PublicLayout>) =>
  render(<MemoryRouter initialEntries={[path]}>{page}</MemoryRouter>);

describe('PublicLayout', () => {
  beforeEach(() => {
    auth.user = null;
  });

  it('should offer sign in and the footer to a visitor', () => {
    renderAt('/');

    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'candidateAuth.publicSignIn' })).toHaveAttribute('href', '/candidate/login');
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'common.mainMenu' })).not.toBeInTheDocument();
  });

  it('should mark the open page in the header and the phone tab bar for a candidate', () => {
    auth.user = candidate;

    renderAt('/candidate/applications');

    // CSS shows one of the two; jsdom renders both.
    const [headerNav, tabBar] = screen.getAllByRole('navigation', { name: 'common.mainMenu' });
    for (const nav of [headerNav, tabBar]) {
      expect(within(nav).getByRole('link', { current: 'page' })).toHaveAttribute('href', '/candidate/applications');
    }
    expect(within(tabBar).getByRole('link', { name: 'candidateProfile.title' })).toHaveAttribute('href', '/candidate/profile');
  });

  it('should lead back to the open positions from an unknown address', () => {
    renderAt('/bilinmeyen/adres', <PublicNotFound />);

    expect(screen.getByRole('heading', { name: '404' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'public.notFound.backToJobs' })).toHaveAttribute('href', '/');
  });
});
