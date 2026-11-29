// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/app/auth/auth-context';
import { CandidateRegisterPage } from './CandidateRegisterPage';

/* i18next is stubbed; `t` returns the key. The layout is stubbed too: its theme and language
   controls need providers this page doesn't. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));

vi.mock('@/features/auth/components/AuthLayout', () => ({
  AuthLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

function renderPage() {
  const candidateRegister = vi.fn().mockResolvedValue(undefined);
  render(
    <AuthContext.Provider value={{ candidateRegister } as unknown as AuthContextValue}>
      <MemoryRouter>
        <CandidateRegisterPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return candidateRegister;
}

async function fillTheForm() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('auth.firstName'), 'Ece');
  await user.type(screen.getByLabelText('auth.lastName'), 'Tan');
  await user.type(screen.getByLabelText('auth.email'), 'ece.tan@example.test');
  await user.type(screen.getByLabelText('auth.password'), 'a-long-test-password');
  return user;
}

describe('CandidateRegisterPage', () => {
  it('does not sign up until the consent box is ticked', async () => {
    const candidateRegister = renderPage();
    const user = await fillTheForm();

    await user.click(screen.getByRole('button', { name: 'candidateAuth.createBtn' }));

    expect(await screen.findByText('candidateAuth.consentRequired')).toBeInTheDocument();
    expect(candidateRegister).not.toHaveBeenCalled();
  });

  it('sends the consent with the sign-up', async () => {
    const candidateRegister = renderPage();
    const user = await fillTheForm();

    await user.click(screen.getByRole('checkbox', { name: 'candidateAuth.consent' }));
    await user.click(screen.getByRole('button', { name: 'candidateAuth.createBtn' }));

    expect(candidateRegister).toHaveBeenCalledWith(expect.objectContaining({ acceptedConsent: true }));
  });
});
