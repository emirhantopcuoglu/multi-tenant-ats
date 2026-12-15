// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApplicationCandidateProfile } from '@/types/application';
import { ApplicationCandidateProfilePage } from './ApplicationCandidateProfilePage';

/* `t` returns the key, plus the count when there is one, so the age can be checked. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) => (options?.count === undefined ? key : `${key}:${options.count}`),
    i18n: { language: 'en' },
  }),
}));

interface ProfileQuery {
  isLoading: boolean;
  isError: boolean;
  data?: ApplicationCandidateProfile;
  error?: unknown;
  refetch: () => void;
}

let profileQuery: ProfileQuery;
vi.mock('./useApplicationDetail', () => ({
  useApplicationCandidateProfile: () => profileQuery,
}));

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/applications/application-1/profile']}>
      <Routes>
        <Route path="/applications/:id/profile" element={<ApplicationCandidateProfilePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

function notFound(code: string): AxiosError {
  const response = {
    status: 404,
    statusText: '',
    data: { code, message: '' },
    headers: {},
    config: { headers: new AxiosHeaders() },
  } as AxiosResponse;
  return new AxiosError('Request failed', undefined, undefined, undefined, response);
}

function detail(label: string) {
  return screen.getByText(label).nextElementSibling;
}

function section(heading: string) {
  return screen.getByRole('region', { name: heading });
}

describe('ApplicationCandidateProfilePage', () => {
  beforeEach(() => {
    profileQuery = {
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
      data: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        age: 31,
        country: 'Turkey',
        city: 'Izmir',
        militaryStatus: null,
        drivingLicenses: ['B'],
        educations: [],
        experiences: [
          { company: 'Kumsal Lojistik', position: 'Backend Developer', startedOn: '2023-02-01', endedOn: null },
          { company: 'Dortyol Yazilim', position: 'Intern', startedOn: '2021-06-01', endedOn: '2021-09-01' },
        ],
        certificates: [],
      },
    };
  });

  it('should show the age and the entries in the order they came', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument();
    expect(detail('applicationProfile.ageLabel')).toHaveTextContent('applicationProfile.age:31');
    expect(detail('candidateProfile.personal.location')).toHaveTextContent('Izmir, Turkey');
    expect(detail('candidateProfile.personal.militaryStatus')).toHaveTextContent('candidateProfile.notProvided');

    const rows = within(section('candidateProfile.experiences.heading')).getAllByRole('listitem');
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual(['Backend Developer', 'Intern']);
    expect(rows[0]).toHaveTextContent('Kumsal Lojistik');
    expect(rows[0]).toHaveTextContent('candidateProfile.resume.present');
  });

  it('should say so when a section has no entries', () => {
    renderPage();

    expect(section('candidateProfile.educations.heading')).toHaveTextContent('applicationProfile.empty.educations');
    expect(section('candidateProfile.certificates.heading')).toHaveTextContent(
      'applicationProfile.empty.certificates',
    );
  });

  it('should explain a profile that is not shared instead of failing', () => {
    profileQuery = { isLoading: false, isError: true, error: notFound('application.profile_not_shared'), refetch: vi.fn() };

    renderPage();

    expect(screen.getByText('applicationProfile.notShared.title')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'applicationProfile.retry' })).not.toBeInTheDocument();
    expect(screen.queryByText('candidateProfile.personal.heading')).not.toBeInTheDocument();
  });

  it('should offer a retry when the profile could not be loaded', async () => {
    const refetch = vi.fn();
    profileQuery = { isLoading: false, isError: true, error: new Error('Network down'), refetch };

    renderPage();
    await userEvent.click(screen.getByRole('button', { name: 'applicationProfile.retry' }));

    expect(refetch).toHaveBeenCalledOnce();
  });

  it('should link back to the application', () => {
    renderPage();

    expect(screen.getByRole('link', { name: /applicationProfile.back/ })).toHaveAttribute(
      'href',
      '/applications/application-1',
    );
  });
});
