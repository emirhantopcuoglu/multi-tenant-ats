// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import { deleteCandidateAccount, downloadCandidateData, freezeCandidateAccount } from '../candidateAccountApi';
import { changeCandidatePassword, requestCandidateEmailChange } from '../candidateProfileApi';
import { CandidateSettingsPage } from './CandidateSettingsPage';

/* i18next is stubbed; `t` returns the key. Header widgets with their own providers are left out. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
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
vi.mock('../candidateProfileApi', () => ({
  changeCandidatePassword: vi.fn(),
  requestCandidateEmailChange: vi.fn(),
}));
vi.mock('../candidateAccountApi', () => ({
  deleteCandidateAccount: vi.fn(),
  downloadCandidateData: vi.fn(),
  freezeCandidateAccount: vi.fn(),
}));

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <MemoryRouter>
          <CandidateSettingsPage />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const button = (name: string) => screen.getByRole('button', { name });
const dialog = () => within(screen.getByRole('dialog'));

function section(title: string) {
  return within(screen.getByRole('heading', { level: 2, name: title }).closest('section')!);
}

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

beforeEach(() => {
  for (const call of [requestCandidateEmailChange, downloadCandidateData, freezeCandidateAccount]) {
    vi.mocked(call).mockReset().mockResolvedValue(undefined);
  }
  vi.mocked(changeCandidatePassword).mockReset().mockResolvedValue({ accessToken: 'new-token' });
  vi.mocked(deleteCandidateAccount).mockReset().mockResolvedValue({ deletionDueAtUtc: '2027-01-12T10:00:00Z' });
});

describe('CandidateSettingsPage', () => {
  it('should keep the candidate menu in the header', () => {
    renderPage();

    const header = within(screen.getByRole('banner'));
    expect(header.getByRole('link', { name: 'candidateAuth.myApplications' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'candidateAuth.myInterviews' })).toBeInTheDocument();
  });

  describe('password', () => {
    async function fillIn(user: ReturnType<typeof userEvent.setup>, repeated: string) {
      const password = section('candidateSettings.password.title');
      await user.type(password.getByLabelText('candidateSettings.currentPassword'), 'old-password');
      await user.type(password.getByLabelText('passwordReset.newPassword'), 'new-password');
      await user.type(password.getByLabelText('passwordReset.repeatedPassword'), repeated);
      await user.click(button('candidateSettings.password.submit'));
      return password;
    }

    it('should change the password and empty the form', async () => {
      const password = await fillIn(renderPage(), 'new-password');

      expect(await screen.findByText('candidateSettings.password.changed')).toBeInTheDocument();
      expect(vi.mocked(changeCandidatePassword).mock.calls[0][0]).toEqual({
        currentPassword: 'old-password',
        newPassword: 'new-password',
      });
      expect(password.getByLabelText('candidateSettings.currentPassword')).toHaveValue('');
    });

    it('should not send two passwords that differ', async () => {
      await fillIn(renderPage(), 'another-password');

      expect(await screen.findByText('validation.passwordMismatch')).toBeInTheDocument();
      expect(changeCandidatePassword).not.toHaveBeenCalled();
    });

    it('should say when the current password is wrong', async () => {
      vi.mocked(changeCandidatePassword).mockRejectedValue(serverError('candidate_profile.invalid_current_password'));
      const password = await fillIn(renderPage(), 'new-password');

      expect(await password.findByText('candidateSettings.currentPasswordWrong')).toBeInTheDocument();
      expect(password.getByLabelText('candidateSettings.currentPassword')).toHaveFocus();
    });
  });

  describe('email', () => {
    async function requestChange(user: ReturnType<typeof userEvent.setup>) {
      const email = section('candidateSettings.email.title');
      await user.type(email.getByLabelText('candidateSettings.email.newEmail'), 'new@example.test');
      await user.type(email.getByLabelText('candidateSettings.currentPassword'), 'old-password');
      await user.click(button('candidateSettings.email.submit'));
      return email;
    }

    it('should keep the message about the link on screen', async () => {
      const email = await requestChange(renderPage());

      expect(await email.findByRole('status')).toHaveTextContent('candidateSettings.email.sentTitle');
      expect(email.getByLabelText('candidateSettings.email.newEmail')).toHaveValue('');
    });

    it.each([
      ['candidate_profile.email_already_registered', 'candidateSettings.email.taken'],
      ['candidate_profile.email_unchanged', 'candidateSettings.email.unchanged'],
      ['candidate_profile.invalid_current_password', 'candidateSettings.currentPasswordWrong'],
    ])('should show %s next to its field', async (code, message) => {
      vi.mocked(requestCandidateEmailChange).mockRejectedValue(serverError(code));
      const email = await requestChange(renderPage());

      expect(await email.findByText(message)).toBeInTheDocument();
      expect(email.queryByRole('status')).not.toBeInTheDocument();
    });
  });

  it('should say when the data could not be downloaded', async () => {
    vi.mocked(downloadCandidateData).mockRejectedValue(new AxiosError('offline'));
    const user = renderPage();

    await user.click(button('candidateSettings.download.submit'));

    expect(await screen.findByText('candidateSettings.download.failed')).toBeInTheDocument();
  });

  it('should freeze the account only after a confirmation', async () => {
    const user = renderPage();

    await user.click(button('candidateSettings.freeze.title'));
    expect(freezeCandidateAccount).not.toHaveBeenCalled();
    await user.click(dialog().getByRole('button', { name: 'candidateSettings.freeze.confirm' }));

    expect(freezeCandidateAccount).toHaveBeenCalledOnce();
  });

  describe('delete', () => {
    async function confirmWith(user: ReturnType<typeof userEvent.setup>, word: string) {
      await user.click(button('candidateSettings.delete.submit'));
      await user.type(dialog().getByLabelText('candidateSettings.currentPassword'), 'old-password');
      await user.type(dialog().getByLabelText('candidateSettings.delete.wordLabel'), word);
      await user.click(dialog().getByRole('button', { name: 'candidateSettings.delete.confirm' }));
    }

    it('should delete the account once the word is typed', async () => {
      await confirmWith(renderPage(), 'DELETE');

      expect(await screen.findByText('candidateSettings.delete.scheduled')).toBeInTheDocument();
      expect(vi.mocked(deleteCandidateAccount).mock.calls[0][0]).toEqual({ currentPassword: 'old-password' });
    });

    it('should not delete the account when the word is in lower case', async () => {
      await confirmWith(renderPage(), 'delete');

      expect(await screen.findByText('candidateSettings.delete.wordMismatch')).toBeInTheDocument();
      expect(deleteCandidateAccount).not.toHaveBeenCalled();
    });

    it('should keep the dialog open when the password is wrong', async () => {
      vi.mocked(deleteCandidateAccount).mockRejectedValue(serverError('candidate_account.invalid_current_password'));
      await confirmWith(renderPage(), 'DELETE');

      expect(await dialog().findByText('candidateSettings.currentPasswordWrong')).toBeInTheDocument();
    });

    it('should not keep what was typed after the dialog is closed', async () => {
      const user = renderPage();
      await confirmWith(user, 'delete');

      await user.click(dialog().getByRole('button', { name: 'common.cancel' }));
      await user.click(button('candidateSettings.delete.submit'));

      expect(dialog().getByLabelText('candidateSettings.currentPassword')).toHaveValue('');
    });
  });
});
