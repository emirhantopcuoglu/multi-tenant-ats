// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes, useLocation, type InitialEntry } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/app/auth/auth-context';
import { ToastProvider } from '@/components/ui';
import { resendEmailConfirmation } from '../authApi';
import { SignInPage } from './SignInPage';

/* i18next is stubbed; `t` returns the key. The layout is stubbed too: its theme and language
   controls need providers this page doesn't. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('../components/AuthLayout', () => ({
  AuthLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock('../authApi', () => ({ resendEmailConfirmation: vi.fn() }));

const login = vi.fn();
const candidateLogin = vi.fn();

function CurrentAddress() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{pathname + search}</p>;
}

function renderAt(entry: InitialEntry) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={{ login, candidateLogin } as unknown as AuthContextValue}>
        <ToastProvider>
          <MemoryRouter initialEntries={[entry]}>
            <Routes>
              <Route path="/login" element={<SignInPage audience="company" />} />
              <Route path="/candidate/login" element={<SignInPage audience="candidate" />} />
              <Route path="*" element={null} />
            </Routes>
            <CurrentAddress />
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const address = () => screen.getByTestId('address');
const side = (audience: 'candidate' | 'company') => screen.getByRole('radio', { name: `authSwitch.login.${audience}` });

async function signIn(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('auth.email'), 'ada@example.test');
  await user.type(screen.getByLabelText('auth.password'), 'a-test-password');
  await user.click(screen.getByRole('button', { name: 'auth.signInBtn' }));
}

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 401, data: { code } } as AxiosResponse);
}

beforeEach(() => {
  login.mockReset().mockResolvedValue(undefined);
  candidateLogin.mockReset().mockResolvedValue(undefined);
  vi.mocked(resendEmailConfirmation).mockReset().mockResolvedValue(undefined);
});

describe('SignInPage', () => {
  it('should open on the side its address belongs to', () => {
    renderAt('/login');

    expect(side('company')).toBeChecked();
    expect(screen.getByRole('link', { name: 'signIn.forgotPassword' })).toHaveAttribute('href', '/forgot-password');
  });

  it('should keep what was typed when the side changes', async () => {
    const user = renderAt('/candidate/login');
    await user.type(screen.getByLabelText('auth.email'), 'ada@example.test');

    await user.click(side('company'));

    expect(address()).toHaveTextContent('/login');
    expect(side('company')).toBeChecked();
    expect(screen.getByLabelText('auth.email')).toHaveValue('ada@example.test');
    expect(screen.getByRole('link', { name: 'signIn.company.register' })).toHaveAttribute('href', '/register');
  });

  it.each([
    ['/login', login, candidateLogin],
    ['/candidate/login', candidateLogin, login],
  ])('should sign in to the right kind of account from %s', async (path, used, unused) => {
    const user = renderAt(path);

    await signIn(user);

    await waitFor(() => expect(used).toHaveBeenCalledWith({ email: 'ada@example.test', password: 'a-test-password' }));
    expect(unused).not.toHaveBeenCalled();
  });

  it('should go back to the page that asked for the sign-in, even after changing sides', async () => {
    const from = { pathname: '/applications', search: '?job=job-1' };
    const user = renderAt({ pathname: '/candidate/login', state: { from } });

    await user.click(side('company'));
    await signIn(user);

    await waitFor(() => expect(address()).toHaveTextContent('/applications?job=job-1'));
  });

  it('should remind of the other side after a wrong password, until the side changes', async () => {
    candidateLogin.mockRejectedValue(serverError('candidate_auth.invalid_credentials'));
    const user = renderAt('/candidate/login');

    await signIn(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('signIn.candidate.otherSideHint');

    await user.click(side('company'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should not blame the password when the server is unreachable', async () => {
    login.mockRejectedValue(new AxiosError('Network Error'));
    const user = renderAt('/login');

    await signIn(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('signIn.failed');
  });

  it('should send a new link to an unconfirmed company address', async () => {
    login.mockRejectedValue(serverError('auth.email_not_confirmed'));
    const user = renderAt('/login');

    await signIn(user);
    await user.click(await screen.findByRole('button', { name: 'signIn.resend' }));

    expect(resendEmailConfirmation).toHaveBeenCalledWith('ada@example.test');
    expect(await screen.findByRole('status')).toHaveTextContent('signIn.linkSent');
  });
});
