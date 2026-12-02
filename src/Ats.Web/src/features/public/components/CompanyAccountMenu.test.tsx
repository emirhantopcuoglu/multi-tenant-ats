// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { CompanyUser } from '@/types/auth';
import { PublicLayout } from './PublicLayout';

/* i18next is stubbed; `t` returns the key. Header widgets with their own providers are left out. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const logout = vi.fn();
const company: CompanyUser = {
  kind: 'company',
  id: 'user-1',
  firstName: 'Derya',
  lastName: 'Koç',
  email: 'derya@example.test',
  role: 'Admin',
  tenant: { companyName: 'Pergel', slug: 'pergel' },
};
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => ({ user: company, logout }) }));
vi.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
vi.mock('@/components/ThemeToggle', () => ({ ThemeToggle: () => null }));

describe('the public header for a company account', () => {
  it('should lead back to the app and offer sign out', async () => {
    render(
      <MemoryRouter>
        <PublicLayout>
          <p>page</p>
        </PublicLayout>
      </MemoryRouter>,
    );
    const user = userEvent.setup();

    expect(screen.getByRole('link', { name: 'public.companyDashboard' })).toHaveAttribute('href', '/dashboard');
    await user.click(screen.getByRole('button', { name: 'common.accountMenu' }));
    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'public.companyDashboard',
      'nav.jobs',
      'common.signOut',
    ]);
    await user.click(screen.getByRole('menuitem', { name: 'common.signOut' }));
    expect(logout).toHaveBeenCalled();
  });
});
