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
  PublicLayout: ({ title, children }: { title: ReactNode; children: ReactNode }) => (
    <div>
      <h1>{title}</h1>
      {children}
    </div>
  ),
}));

let profile: CandidateProfile;
const updateProfile = vi.fn();
const setCoverLetter = vi.fn();
const saveEntry = vi.fn();
const removeEntry = vi.fn();
const uploadCv = vi.fn();
const removeCv = vi.fn();
vi.mock('../useCandidateProfile', () => ({
  useSaveResumeEntry: () => ({ mutate: saveEntry, isPending: false }),
  useRemoveResumeEntry: () => ({ mutate: removeEntry, isPending: false }),
  useSetCandidateCoverLetter: () => ({ mutate: setCoverLetter, isPending: false }),
  useCandidateProfile: () => ({ isLoading: false, isError: false, data: profile }),
  useUpdateCandidateProfile: () => ({ mutate: updateProfile, isPending: false }),
  useUploadCandidateCv: () => ({ mutate: uploadCv, isPending: false }),
  useRemoveCandidateCv: () => ({ mutate: removeCv, isPending: false }),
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
    saveEntry.mockReset();
    removeEntry.mockReset();
    uploadCv.mockReset();
    removeCv.mockReset();
    profile = {
      id: 'candidate-1',
      email: 'ada@example.test',
      firstName: 'Ada',
      lastName: 'Lovelace',
      phoneNumber: '+905321234567',
      country: 'Türkiye',
      city: 'İzmir',
      birthDate: '1995-05-01',
      militaryStatus: null,
      drivingLicenses: ['B', 'A2'],
      coverLetter: null,
      cv: null,
      educations: [],
      experiences: [],
      certificates: [],
    };
  });

  it('should show the saved details and offer to add the empty ones', async () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Ada Lovelace');
    expect(detail('candidateProfile.personal.phone')).toHaveTextContent('+90 (532) 123 45 67');
    expect(detail('candidateProfile.personal.location')).toHaveTextContent('İzmir, country.Türkiye');
    expect(detail('candidateProfile.personal.drivingLicenses')).toHaveTextContent('B, A2');

    await userEvent.click(screen.getByRole('button', { name: 'candidateProfile.personal.addDetail' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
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

  describe('CV', () => {
    const pdf = () => new File(['%PDF-1.7'], 'ada-cv.pdf', { type: 'application/pdf' });
    const fileInput = () => document.querySelector<HTMLInputElement>('input[type=file]')!;

    it('should ask for a CV first and upload the chosen file', async () => {
      renderPage();

      expect(screen.getAllByRole('heading', { level: 2 })[0]).toHaveTextContent('candidateSettings.cv.uploadTitle');
      await userEvent.upload(fileInput(), pdf());

      expect(uploadCv.mock.calls[0][0].name).toBe('ada-cv.pdf');
    });

    it('should replace the saved CV, and remove it only after it is confirmed', async () => {
      profile.cv = { fileName: 'old-cv.pdf', uploadedAtUtc: '2026-11-12T09:00:00Z' };
      renderPage();
      const user = userEvent.setup();

      await user.upload(fileInput(), pdf());
      expect(uploadCv.mock.calls[0][0].name).toBe('ada-cv.pdf');

      await user.click(screen.getByRole('button', { name: 'common.remove' }));
      expect(removeCv).not.toHaveBeenCalled();
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'common.remove' }));
      expect(removeCv).toHaveBeenCalledOnce();
    });
  });

  describe('cover letter', () => {
    const letter = 'Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.';
    const section = () => screen.getByRole('region', { name: 'candidateProfile.coverLetter.heading' });

    it('should save a letter written in place', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.resume.add' }));
      await user.type(within(section()).getByRole('textbox'), letter);
      await user.click(within(section()).getByRole('button', { name: 'common.save' }));

      expect(setCoverLetter.mock.calls[0][0]).toBe(letter);
    });

    it('should refuse a letter that is too short', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section()).getByRole('button', { name: 'candidateProfile.resume.add' }));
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

  describe('experience, education and certificates', () => {
    const section = (heading: string) => screen.getByRole('region', { name: heading });

    async function pickMonth(legend: string, month: string, year: string) {
      const user = userEvent.setup();
      const dialog = screen.getByRole('dialog');
      await user.selectOptions(within(dialog).getByLabelText(`${legend}: candidateProfile.resume.month`), month);
      await user.selectOptions(within(dialog).getByLabelText(`${legend}: candidateProfile.resume.year`), year);
    }

    it('should add an education with its level, school, department and dates', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section('candidateProfile.educations.heading')).getByRole('button', { name: 'candidateProfile.resume.add' }));
      const dialog = screen.getByRole('dialog');
      await user.selectOptions(within(dialog).getByLabelText('candidateProfile.educations.level'), 'Bachelor');
      await user.type(within(dialog).getByLabelText('candidateProfile.educations.school'), '  Ege   Üniversitesi ');
      await user.type(within(dialog).getByLabelText('candidateProfile.educations.department'), 'Bilgisayar Mühendisliği');
      await pickMonth('candidateProfile.resume.start', '9', '2015');
      await pickMonth('candidateProfile.resume.end', '6', '2019');
      await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

      expect(saveEntry.mock.calls[0][0]).toEqual({
        id: null,
        input: {
          level: 'Bachelor',
          school: 'Ege Üniversitesi',
          department: 'Bilgisayar Mühendisliği',
          startedOn: '2015-09-01',
          endedOn: '2019-06-01',
        },
      });
    });

    it('should hide the department for high school and send no end while it goes on', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section('candidateProfile.educations.heading')).getByRole('button', { name: 'candidateProfile.resume.add' }));
      const dialog = screen.getByRole('dialog');
      await user.selectOptions(within(dialog).getByLabelText('candidateProfile.educations.level'), 'HighSchool');
      await user.type(within(dialog).getByLabelText('candidateProfile.educations.school'), 'Karşıyaka Lisesi');
      await pickMonth('candidateProfile.resume.start', '9', '2022');
      await user.click(within(dialog).getByLabelText('candidateProfile.educations.ongoing'));
      await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

      expect(within(dialog).queryByLabelText('candidateProfile.educations.department')).not.toBeInTheDocument();
      expect(within(dialog).getByLabelText('candidateProfile.resume.end: candidateProfile.resume.month')).toBeDisabled();
      expect(saveEntry.mock.calls[0][0].input).toMatchObject({ department: null, endedOn: null });
    });

    it('should refuse a name with symbols and an end before the start', async () => {
      renderPage();
      const user = userEvent.setup();

      await user.click(within(section('candidateProfile.experiences.heading')).getByRole('button', { name: 'candidateProfile.resume.add' }));
      const dialog = screen.getByRole('dialog');
      await user.type(within(dialog).getByLabelText('candidateProfile.experiences.position'), '<b>Developer</b>');
      await user.type(within(dialog).getByLabelText('candidateProfile.experiences.company'), 'Kumsal Lojistik');
      await pickMonth('candidateProfile.resume.start', '5', '2020');
      await pickMonth('candidateProfile.resume.end', '1', '2019');
      await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

      expect(within(dialog).getByText('validation.resumeCharacters')).toBeInTheDocument();
      expect(within(dialog).getByText('validation.endBeforeStart')).toBeInTheDocument();
      expect(saveEntry).not.toHaveBeenCalled();
    });

    it('should open an entry with its saved values and send the change for that entry', async () => {
      profile.experiences = [
        { id: 'experience-1', company: 'Kumsal Lojistik', position: 'Backend Developer', startedOn: '2021-01-01', endedOn: null },
      ];
      renderPage();
      const user = userEvent.setup();

      expect(section('candidateProfile.experiences.heading')).toHaveTextContent('candidateProfile.resume.ongoing');
      await user.click(screen.getByRole('button', { name: 'candidateProfile.resume.entryMenu' }));
      await user.click(screen.getByRole('menuitem', { name: 'candidateProfile.edit' }));
      const dialog = screen.getByRole('dialog');
      expect(within(dialog).getByLabelText('candidateProfile.experiences.ongoing')).toBeChecked();
      await user.clear(within(dialog).getByLabelText('candidateProfile.experiences.position'));
      await user.type(within(dialog).getByLabelText('candidateProfile.experiences.position'), 'Lead Developer');
      await user.click(within(dialog).getByRole('button', { name: 'common.save' }));

      expect(saveEntry.mock.calls[0][0]).toEqual({
        id: 'experience-1',
        input: { company: 'Kumsal Lojistik', position: 'Lead Developer', startedOn: '2021-01-01', endedOn: null },
      });
    });

    it('should remove an entry only after it is confirmed', async () => {
      profile.certificates = [{ id: 'certificate-1', name: 'Scrum Master', issuer: 'Scrum.org', issuedOn: '2022-04-01' }];
      renderPage();
      const user = userEvent.setup();

      await user.click(screen.getByRole('button', { name: 'candidateProfile.resume.entryMenu' }));
      await user.click(screen.getByRole('menuitem', { name: 'candidateProfile.resume.removeConfirm' }));
      expect(removeEntry).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'candidateProfile.resume.removeConfirm' }));

      expect(removeEntry.mock.calls[0][0]).toBe('certificate-1');
    });

    it('should stop adding once a section is full', () => {
      profile.educations = Array.from({ length: 10 }, (_, index) => ({
        id: `education-${index}`,
        level: 'Bachelor' as const,
        school: `Okul ${index}`,
        department: 'Fizik',
        startedOn: '2010-09-01',
        endedOn: '2014-06-01',
      }));
      renderPage();

      const educations = section('candidateProfile.educations.heading');
      expect(within(educations).getByRole('button', { name: 'candidateProfile.resume.add' })).toBeDisabled();
      expect(within(educations).getByText('candidateProfile.educations.limit')).toBeInTheDocument();
    });
  });
});
