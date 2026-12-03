// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { CandidateProfile, UpdateCandidateProfileRequest } from '../candidateProfileApi';
import { CandidateProfilePage } from './CandidateProfilePage';

/* i18next is stubbed; `t` returns the key. The layout is bare and the data hooks are canned. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/features/public/components/PublicLayout', () => ({
  PublicLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

let profile: CandidateProfile;
const updateProfile = vi.fn();
const setCoverLetter = vi.fn();
vi.mock('../useCandidateProfile', () => ({
  useSetCandidateCoverLetter: () => ({ mutate: setCoverLetter, isPending: false }),
  useCandidateProfile: () => ({ isLoading: false, isError: false, data: profile }),
  useUpdateCandidateProfile: () => ({ mutate: updateProfile, isPending: false }),
  useUploadCandidateCv: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveCandidateCv: () => ({ mutate: vi.fn(), isPending: false }),
}));

function renderPage() {
  render(
    <ToastProvider>
      <MemoryRouter>
        <CandidateProfilePage />
      </MemoryRouter>
    </ToastProvider>,
  );
}

function detail(label: string) {
  return screen.getByText(label).nextElementSibling;
}

describe('CandidateProfilePage', () => {
  beforeEach(() => {
    updateProfile.mockReset();
    setCoverLetter.mockReset();
    profile = {
      id: 'candidate-1',
      email: 'ada@example.test',
      firstName: 'Ada',
      lastName: 'Lovelace',
      phoneNumber: '+905321234567',
      country: 'Turkey',
      city: 'Izmir',
      birthDate: '1995-05-01',
      militaryStatus: null,
      drivingLicenses: ['B', 'A2'],
      coverLetter: null,
      cv: null,
    };
  });

  it('should show the saved details and mark the empty ones', () => {
    renderPage();

    expect(detail('candidateProfile.personal.fullName')).toHaveTextContent('Ada Lovelace');
    expect(detail('candidateProfile.personal.phone')).toHaveTextContent('+90 (532) 123 45 67');
    expect(detail('candidateProfile.personal.location')).toHaveTextContent('Izmir, Turkey');
    expect(detail('candidateProfile.personal.militaryStatus')).toHaveTextContent('candidateProfile.notProvided');
    expect(detail('candidateProfile.personal.drivingLicenses')).toHaveTextContent('BA2');
  });

  it('should send the military status and the picked licences in the official order', async () => {
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'candidateProfile.edit' }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(
      within(dialog).getByLabelText('candidateProfile.personal.militaryStatus'),
      'Postponed',
    );
    await user.click(within(dialog).getByRole('button', { name: /candidateProfile.personal.drivingLicenses/ }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'M' }));
    await user.click(screen.getByRole('menuitemcheckbox', { name: 'B' }));
    await user.keyboard('{Escape}');
    await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

    const request: UpdateCandidateProfileRequest = updateProfile.mock.calls[0][0];
    expect(request.militaryStatus).toBe('Postponed');
    expect(request.drivingLicenses).toEqual(['M', 'A2']);
  });

  it('should send no military status when it is left unselected', async () => {
    profile.militaryStatus = 'Completed';
    renderPage();
    const user = userEvent.setup();

    await user.click(screen.getByRole('button', { name: 'candidateProfile.edit' }));
    const dialog = screen.getByRole('dialog');
    await user.selectOptions(within(dialog).getByLabelText('candidateProfile.personal.militaryStatus'), '');
    await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

    expect(updateProfile.mock.calls[0][0].militaryStatus).toBeNull();
  });

  describe('cover letter', () => {
    const letter = 'Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.';
    const section = () => screen.getByRole('region', { name: 'candidateProfile.coverLetter.heading' });

    it('should save a letter written in place', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.coverLetter.add' }));
      await user.type(within(section()).getByRole('textbox'), letter);
      await user.click(within(section()).getByRole('button', { name: 'common.save' }));

      expect(setCoverLetter.mock.calls[0][0]).toBe(letter);
    });

    it('should refuse a letter that is too short', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.coverLetter.add' }));
      await user.type(within(section()).getByRole('textbox'), 'Kısa bir not.');
      await user.click(within(section()).getByRole('button', { name: 'common.save' }));

      expect(within(section()).getByText('validation.minLength')).toBeInTheDocument();
      expect(setCoverLetter).not.toHaveBeenCalled();
    });

    it('should remove the letter when it is cleared and saved', async () => {
      profile.coverLetter = letter;
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.edit' }));
      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.coverLetter.clear' }));
      await user.click(within(section()).getByRole('button', { name: 'common.save' }));

      expect(setCoverLetter.mock.calls[0][0]).toBeNull();
    });
  });
});
