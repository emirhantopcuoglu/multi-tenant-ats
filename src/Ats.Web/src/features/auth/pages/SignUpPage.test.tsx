// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes, useLocation, type InitialEntry } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthContextValue } from '@/app/auth/auth-context';
import { SignUpPage } from './SignUpPage';

/* i18next is stubbed; `t` returns the key. The layout is stubbed too: its theme and language
   controls need providers this page doesn't. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('../components/AuthLayout', () => ({
  AuthLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock('./RegistrationPendingPage', () => ({
  RegistrationPendingPage: ({ email }: { email: string }) => <p>pending {email}</p>,
}));

const register = vi.fn();
const candidateRegister = vi.fn();

function CurrentAddress() {
  const { pathname, search } = useLocation();
  return <p data-testid="address">{pathname + search}</p>;
}

function renderAt(entry: InitialEntry) {
  render(
    <AuthContext.Provider value={{ register, candidateRegister } as unknown as AuthContextValue}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/register" element={<SignUpPage audience="company" />} />
          <Route path="/candidate/register" element={<SignUpPage audience="candidate" />} />
          <Route path="*" element={null} />
        </Routes>
        <CurrentAddress />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
  return userEvent.setup();
}

const person = { email: 'ece.tan@example.test', password: 'Test-Password-2026', firstName: 'Ece', lastName: 'Tan' };

async function fillPerson(user: UserEvent, password = person.password) {
  await user.type(screen.getByLabelText('auth.email'), person.email);
  await user.type(screen.getByLabelText('auth.password'), password);
  await user.type(screen.getByLabelText('auth.firstName'), person.firstName);
  await user.type(screen.getByLabelText('auth.lastName'), person.lastName);
}

async function fillCompany(user: UserEvent, slug = 'kervan-gida') {
  await user.type(screen.getByLabelText('auth.companyName'), 'Kervan Gıda');
  await user.type(screen.getByLabelText('auth.workspaceUrl'), slug);
}

const consent = () => screen.getByRole('checkbox', { name: 'signUp.consent' });
const submit = (user: UserEvent, side: 'candidate' | 'company') =>
  user.click(screen.getByRole('button', { name: `signUp.${side}.submit` }));

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

beforeEach(() => {
  register.mockReset().mockResolvedValue(undefined);
  candidateRegister.mockReset().mockResolvedValue(undefined);
});

describe('SignUpPage', () => {
  it('should keep what was typed when the side changes', async () => {
    const user = renderAt('/candidate/register');
    await fillPerson(user);

    await user.click(screen.getByRole('radio', { name: 'authSwitch.register.company' }));

    expect(screen.getByTestId('address')).toHaveTextContent('/register');
    expect(screen.getByLabelText('auth.email')).toHaveValue(person.email);
    expect(screen.getByLabelText('auth.firstName')).toHaveValue(person.firstName);
    expect(screen.getByLabelText('auth.companyName')).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('should drop the errors of the side that was left', async () => {
    const user = renderAt('/register');
    await fillPerson(user, 'only-lower-case');
    await submit(user, 'company');
    expect(await screen.findByText('validation.passwordCharacters')).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'authSwitch.register.candidate' }));

    expect(screen.queryByText('validation.passwordCharacters')).toBeNull();
  });
});

describe('a candidate signing up', () => {
  it('should not get an account until the consent box is ticked', async () => {
    const user = renderAt('/candidate/register');
    await fillPerson(user);

    await submit(user, 'candidate');

    expect(await screen.findByText('signUp.consentRequired')).toBeInTheDocument();
    expect(candidateRegister).not.toHaveBeenCalled();
  });

  it('should send the consent and go back to the page that asked for an account', async () => {
    const from = { pathname: '/pergel/jobs/veri-analisti/apply', search: '' };
    const user = renderAt({ pathname: '/candidate/register', state: { from } });
    await fillPerson(user, 'a-long-test-password');
    await user.click(consent());

    await submit(user, 'candidate');

    expect(candidateRegister).toHaveBeenCalledWith({
      ...person,
      password: 'a-long-test-password',
      acceptedConsent: true,
    });
    await waitFor(() => expect(screen.getByTestId('address')).toHaveTextContent(from.pathname));
  });

  it('should see next to the email that it already has an account', async () => {
    candidateRegister.mockRejectedValue(serverError('candidate_auth.email_already_registered'));
    const user = renderAt('/candidate/register');
    await fillPerson(user);
    await user.click(consent());

    await submit(user, 'candidate');

    expect(await screen.findByText('signUp.emailTaken')).toBeInTheDocument();
    expect(screen.getByLabelText('auth.email')).toBeInvalid();
  });
});

describe('a company signing up', () => {
  it('should wait for the confirmation mail instead of being signed in', async () => {
    const user = renderAt('/register');
    await fillPerson(user);
    await fillCompany(user);

    await submit(user, 'company');

    expect(register).toHaveBeenCalledWith({ ...person, companyName: 'Kervan Gıda', slug: 'kervan-gida' });
    expect(await screen.findByText(`pending ${person.email}`)).toBeInTheDocument();
  });

  it('should not send a hyphen left at the end of the address', async () => {
    const user = renderAt('/register');
    await fillPerson(user);
    await fillCompany(user, 'kervan-');

    await submit(user, 'company');

    expect(register).toHaveBeenCalledWith(expect.objectContaining({ slug: 'kervan' }));
  });

  it.each([
    ['auth.slug_taken', 'signUp.slugTaken'],
    ['tenant.slug_reserved', 'signUp.slugReserved'],
  ])('should see %s next to the address', async (code, message) => {
    register.mockRejectedValue(serverError(code));
    const user = renderAt('/register');
    await fillPerson(user);
    await fillCompany(user);

    await submit(user, 'company');

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should be told when the account could not be created', async () => {
    register.mockRejectedValue(new AxiosError('Network Error'));
    const user = renderAt('/register');
    await fillPerson(user);
    await fillCompany(user);

    await submit(user, 'company');

    expect(await screen.findByRole('alert')).toHaveTextContent('signUp.failed');
  });
});
