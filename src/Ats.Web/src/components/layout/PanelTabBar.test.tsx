// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { Role } from '@/types/enums';
import { PanelTabBar } from './PanelTabBar';

/* i18next is stubbed; `t` returns the key. */
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
const auth = vi.hoisted(() => ({ role: 'Admin' as Role }));
vi.mock('@/app/auth/auth-context', () => ({ useAuth: () => auth }));

async function openMenu(role: Role) {
  auth.role = role;
  render(
    <MemoryRouter initialEntries={['/jobs']}>
      <PanelTabBar />
    </MemoryRouter>,
  );
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'nav.menu' }));
  return { user, menu: within(screen.getByRole('dialog')) };
}

describe('PanelTabBar', () => {
  it('should keep the pages that do not fit in the menu and close it after a choice', async () => {
    const { user, menu } = await openMenu('Admin');

    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual(['nav.candidates', 'nav.settings']);
    await user.click(menu.getByRole('link', { name: 'nav.candidates' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('should hide the settings from a role that cannot open them', async () => {
    const { menu } = await openMenu('Recruiter');

    expect(menu.getAllByRole('link').map((link) => link.textContent)).toEqual(['nav.candidates']);
  });
});
