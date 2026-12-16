// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { useInterviews } from '@/features/interviews/useInterviews';
import { OverviewPage } from './OverviewPage';

/* i18next is stubbed; `t` returns the key. The data hooks stay loading. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('./useDashboardStats', () => ({ useDashboardStats: () => ({ isLoading: true }) }));
vi.mock('./useResponseRate', () => ({ useResponseRate: () => ({ isLoading: true }) }));
vi.mock('@/features/applications/useApplications', () => ({
  useApplications: () => ({ isLoading: true }),
}));
vi.mock('@/features/interviews/useInterviews', () => ({
  useInterviews: vi.fn(() => ({ isLoading: true })),
}));

describe('OverviewPage', () => {
  it('should ask only for interviews that are still scheduled', () => {
    render(
      <MemoryRouter>
        <OverviewPage />
      </MemoryRouter>,
    );

    expect(useInterviews).toHaveBeenCalledWith(expect.objectContaining({ filter: 'Upcoming' }));
  });
});
