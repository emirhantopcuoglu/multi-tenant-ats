// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmEmail, resendEmailConfirmation } from '@/features/auth/authApi';
import { ConfirmEmailPage } from '@/features/auth/pages/ConfirmEmailPage';
import { verifyCandidateEmail } from '../candidateEmailVerificationApi';
import { confirmCandidateEmailChange } from '../candidateProfileApi';
import { CandidateVerifyEmailPage } from './CandidateVerifyEmailPage';
import { ConfirmEmailChangePage } from './ConfirmEmailChangePage';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/features/auth/components/AuthLayout', () => ({
  AuthLayout: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <main>
      <h1>{title}</h1>
      {children}
    </main>
  ),
}));
vi.mock('@/features/auth/authApi', () => ({ confirmEmail: vi.fn(), resendEmailConfirmation: vi.fn() }));
vi.mock('../candidateEmailVerificationApi', () => ({ verifyCandidateEmail: vi.fn() }));
vi.mock('../candidateProfileApi', () => ({ confirmCandidateEmailChange: vi.fn() }));

function renderAt(address: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/confirm-email" element={<ConfirmEmailPage />} />
          <Route path="/candidate/verify-email" element={<CandidateVerifyEmailPage />} />
          <Route path="/candidate/confirm-email" element={<ConfirmEmailChangePage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const findHeading = (name: string) => screen.findByRole('heading', { level: 1, name });

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

beforeEach(() => {
  for (const call of [confirmEmail, resendEmailConfirmation, verifyCandidateEmail, confirmCandidateEmailChange]) {
    vi.mocked(call).mockReset().mockResolvedValue(undefined);
  }
});

describe('ConfirmEmailPage', () => {
  const LINK = '/confirm-email?userId=u1&token=t1';

  it('should confirm as soon as the link is opened', async () => {
    renderAt(LINK);

    expect(await findHeading('emailConfirmation.company.doneTitle')).toBeInTheDocument();
    expect(confirmEmail).toHaveBeenCalledExactlyOnceWith('u1', 't1');
  });

  it('should send a new link when this one is refused', async () => {
    vi.mocked(confirmEmail).mockRejectedValue(serverError('auth.invalid_email_confirmation_token'));
    const user = renderAt(LINK);
    await findHeading('accountLink.invalidTitle');

    await user.type(screen.getByLabelText('auth.email'), 'selin@kervan.example');
    await user.click(screen.getByRole('button', { name: 'accountLink.send' }));

    expect(resendEmailConfirmation).toHaveBeenCalledWith('selin@kervan.example');
    expect(await findHeading('emailConfirmation.pendingTitle')).toBeInTheDocument();
  });

  it('should let the visitor try again when the server cannot be reached', async () => {
    vi.mocked(confirmEmail).mockRejectedValueOnce(new AxiosError('offline'));
    const user = renderAt(LINK);
    await findHeading('emailConfirmation.failed');

    await user.click(screen.getByRole('button', { name: 'accountLink.retry' }));

    expect(await findHeading('emailConfirmation.company.doneTitle')).toBeInTheDocument();
  });
});

describe('CandidateVerifyEmailPage', () => {
  const LINK = '/candidate/verify-email?token=t1';

  it('should lead to the jobs once the address is confirmed', async () => {
    renderAt(LINK);

    expect(await findHeading('emailConfirmation.candidate.doneTitle')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'emailConfirmation.candidate.browseJobs' })).toHaveAttribute('href', '/');
  });

  it('should say the link is invalid only when the server says so', async () => {
    vi.mocked(verifyCandidateEmail).mockRejectedValueOnce(new AxiosError('offline'));
    vi.mocked(verifyCandidateEmail).mockRejectedValueOnce(serverError('candidate_email_verification.invalid_token'));
    const user = renderAt(LINK);
    await findHeading('emailConfirmation.failed');

    await user.click(screen.getByRole('button', { name: 'accountLink.retry' }));

    expect(await findHeading('accountLink.invalidTitle')).toBeInTheDocument();
  });
});

describe('ConfirmEmailChangePage', () => {
  const LINK = '/candidate/confirm-email?token=t1';
  const confirmButton = () => screen.getByRole('button', { name: 'confirmEmailChange.confirm' });

  it('should change the address only after the button is pressed', async () => {
    const user = renderAt(LINK);
    expect(confirmCandidateEmailChange).not.toHaveBeenCalled();

    await user.click(confirmButton());

    expect(await findHeading('confirmEmailChange.doneTitle')).toBeInTheDocument();
  });

  it.each([
    ['candidate_profile.invalid_email_change_token', 'accountLink.invalidTitle'],
    ['candidate_profile.email_already_registered', 'confirmEmailChange.emailTakenTitle'],
  ])('should send the candidate to the settings after %s', async (code, title) => {
    vi.mocked(confirmCandidateEmailChange).mockRejectedValue(serverError(code));
    const user = renderAt(LINK);

    await user.click(confirmButton());

    expect(await findHeading(title)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'confirmEmailChange.goToSettings' })).toBeInTheDocument();
  });

  it('should keep the button when the server cannot be reached', async () => {
    vi.mocked(confirmCandidateEmailChange).mockRejectedValue(new AxiosError('offline'));
    const user = renderAt(LINK);

    await user.click(confirmButton());

    expect(await screen.findByRole('alert')).toHaveTextContent('confirmEmailChange.failed');
    expect(confirmButton()).toBeEnabled();
  });
});
