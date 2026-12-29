// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { CandidateSettingsPage } from './CandidateSettingsPage';

/* i18next is stubbed; `t` returns the key. Header widgets with their own providers are left out. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/app/auth/auth-context', () => ({
  useAuth: () => ({
    user: { kind: 'candidate', firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.test' },
    logout: vi.fn(),
  }),
}));
vi.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('@/components/ThemeToggle', () => ({ ThemeToggle: () => null }));
vi.mock('@/features/notifications/components/CandidateNotificationBell', () => ({
  CandidateNotificationBell: () => null,
}));

describe('CandidateSettingsPage', () => {
  it('should keep the candidate menu in the header', () => {
    render(
      <MemoryRouter initialEntries={['/candidate/settings/security']}>
        <Routes>
          <Route path="/candidate/settings/*" element={<CandidateSettingsPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'candidateAuth.myApplications' })).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'candidateAuth.myInterviews' })).toBeInTheDocument();
  });
});
