// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestPasswordReset, resetPassword } from '../passwordResetApi';
import { ForgotPasswordPage } from './ForgotPasswordPage';
import { ResetPasswordPage } from './ResetPasswordPage';

/* i18next is stubbed; `t` returns the key. The layout is stubbed too: its theme and language
   controls need providers these pages don't. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('../components/AuthLayout', () => ({
  AuthLayout: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock('../passwordResetApi', () => ({ requestPasswordReset: vi.fn(), resetPassword: vi.fn() }));

const EMAIL = 'ece.tan@example.test';
const PASSWORD = 'Test-Password-2026';

function renderAt(address: string) {
  render(
    <MemoryRouter initialEntries={[address]}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage audience="company" />} />
        <Route path="/candidate/forgot-password" element={<ForgotPasswordPage audience="candidate" />} />
        <Route path="/reset-password" element={<ResetPasswordPage audience="company" />} />
        <Route path="/candidate/reset-password" element={<ResetPasswordPage audience="candidate" />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const heading = () => screen.getByRole('heading', { level: 1 });

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

async function savePassword(user: UserEvent, password = PASSWORD, repeated = password) {
  await user.type(screen.getByLabelText('passwordReset.newPassword'), password);
  await user.type(screen.getByLabelText('passwordReset.repeatedPassword'), repeated);
  await user.click(screen.getByRole('button', { name: 'common.save' }));
}

beforeEach(() => {
  vi.mocked(requestPasswordReset).mockReset().mockResolvedValue(undefined);
  vi.mocked(resetPassword).mockReset().mockResolvedValue(undefined);
});

describe('ForgotPasswordPage', () => {
  it('should ask the side that is selected and keep the address typed before switching', async () => {
    const user = renderAt('/candidate/forgot-password');
    await user.type(screen.getByLabelText('auth.email'), EMAIL);

    await user.click(screen.getByRole('radio', { name: 'authSwitch.forgotPassword.company' }));
    await user.click(screen.getByRole('button', { name: 'accountLink.send' }));

    expect(requestPasswordReset).toHaveBeenCalledWith('company', EMAIL);
    expect(heading()).toHaveTextContent('passwordReset.company.sentTitle');
    expect(screen.getByRole('link', { name: 'accountLink.backToSignIn' })).toHaveAttribute('href', '/login');
  });

  it('should stay on the form when the request fails', async () => {
    vi.mocked(requestPasswordReset).mockRejectedValue(new AxiosError('offline'));
    const user = renderAt('/candidate/forgot-password');
    await user.type(screen.getByLabelText('auth.email'), EMAIL);

    await user.click(screen.getByRole('button', { name: 'accountLink.send' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('accountLink.sendFailed');
    expect(screen.getByLabelText('auth.email')).toHaveValue(EMAIL);
  });
});

describe('ResetPasswordPage', () => {
  it('should save a company password with the user id from the link', async () => {
    const user = renderAt('/reset-password?userId=u1&token=t1');

    await savePassword(user);

    expect(resetPassword).toHaveBeenCalledWith('company', { userId: 'u1', token: 't1', newPassword: PASSWORD });
    expect(heading()).toHaveTextContent('passwordReset.doneTitle');
  });

  it('should hold only companies to the character rules', async () => {
    const user = renderAt('/candidate/reset-password?token=t1');

    await savePassword(user, 'only-lower-case');

    expect(resetPassword).toHaveBeenCalledWith('candidate', {
      userId: undefined,
      token: 't1',
      newPassword: 'only-lower-case',
    });
  });

  it('should not send a company password that lacks a required character', async () => {
    const user = renderAt('/reset-password?userId=u1&token=t1');

    await savePassword(user, 'only-lower-case');

    expect(await screen.findByText('validation.passwordCharacters')).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it('should not send passwords that differ', async () => {
    const user = renderAt('/candidate/reset-password?token=t1');

    await savePassword(user, PASSWORD, `${PASSWORD}x`);

    expect(await screen.findByText('validation.passwordMismatch')).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it.each(['/reset-password?token=t1', '/reset-password?userId=u1', '/candidate/reset-password'])(
    'should offer a new link when %s is incomplete',
    (address) => {
      renderAt(address);

      expect(heading()).toHaveTextContent('accountLink.invalidTitle');
      expect(screen.getByRole('link', { name: 'passwordReset.requestNew' })).toBeInTheDocument();
    },
  );

  it('should offer a new link when the server refuses this one', async () => {
    vi.mocked(resetPassword).mockRejectedValue(serverError('candidate_password_reset.invalid_token'));
    const user = renderAt('/candidate/reset-password?token=t1');

    await savePassword(user);

    expect(await screen.findByRole('link', { name: 'passwordReset.requestNew' })).toHaveAttribute(
      'href',
      '/candidate/forgot-password',
    );
  });

  it('should not blame the link when the server cannot be reached', async () => {
    vi.mocked(resetPassword).mockRejectedValue(new AxiosError('offline'));
    const user = renderAt('/candidate/reset-password?token=t1');

    await savePassword(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('passwordReset.failed');
    expect(screen.getByLabelText('passwordReset.newPassword')).toHaveValue(PASSWORD);
  });
});
