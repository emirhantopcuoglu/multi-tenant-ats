// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { acceptInvitation } from '../authApi';
import { AcceptInvitationPage } from './AcceptInvitationPage';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { resolvedLanguage: 'en' } }),
}));
vi.mock('../components/AuthLayout', () => ({
  AuthLayout: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock('../authApi', () => ({ acceptInvitation: vi.fn() }));

function renderAt(address: string) {
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
          <Route path="/login" element={<p>sign-in page</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
  return userEvent.setup();
}

async function accept(user: UserEvent, password = 'Test-Password-2026') {
  await user.type(screen.getByLabelText('auth.firstName'), 'Ece');
  await user.type(screen.getByLabelText('auth.lastName'), 'Tan');
  await user.type(screen.getByLabelText('auth.password'), password);
  await user.click(screen.getByRole('button', { name: 'invitation.accept' }));
}

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

beforeEach(() => {
  vi.mocked(acceptInvitation).mockReset().mockResolvedValue(undefined);
});

describe('AcceptInvitationPage', () => {
  it('should create the account and go to sign in', async () => {
    const user = renderAt('/accept-invitation?token=t1');

    await accept(user);

    expect(acceptInvitation).toHaveBeenCalledWith({
      token: 't1',
      firstName: 'Ece',
      lastName: 'Tan',
      password: 'Test-Password-2026',
      preferredLanguage: 'en',
    });
    expect(await screen.findByText('sign-in page')).toBeInTheDocument();
  });

  it('should check the company password rules before sending', async () => {
    const user = renderAt('/accept-invitation?token=t1');

    await accept(user, 'only-lower-case');

    expect(await screen.findByText('validation.passwordCharacters')).toBeInTheDocument();
    expect(acceptInvitation).not.toHaveBeenCalled();
  });

  it('should say the invitation is invalid when the link has no token', () => {
    renderAt('/accept-invitation');

    expect(screen.getByRole('heading', { name: 'invitation.invalid.title' })).toBeInTheDocument();
  });

  it.each([
    ['invite.invalid_token', 'invitation.invalid.title'],
    ['invite.email_in_use', 'invitation.emailTaken.title'],
  ])('should replace the form after %s', async (code, title) => {
    vi.mocked(acceptInvitation).mockRejectedValue(serverError(code));
    const user = renderAt('/accept-invitation?token=t1');

    await accept(user);

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('should keep the form when the server cannot be reached', async () => {
    vi.mocked(acceptInvitation).mockRejectedValue(new AxiosError('offline'));
    const user = renderAt('/accept-invitation?token=t1');

    await accept(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('invitation.failed');
    expect(screen.getByLabelText('auth.firstName')).toHaveValue('Ece');
  });
});
