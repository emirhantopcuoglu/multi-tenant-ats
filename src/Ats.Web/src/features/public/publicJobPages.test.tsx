// @vitest-environment jsdom
import type { ReactNode } from 'react';
import { AxiosError, type AxiosResponse } from 'axios';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui';
import type { CandidateUser, CompanyUser, CurrentUser } from '@/types/auth';
import type { PublicJobDetail } from '@/types/job';
import { PublicApplyPage } from './PublicApplyPage';
import { PublicJobDetailPage } from './PublicJobDetailPage';

/* i18next is stubbed; `t` returns the key. Data hooks return canned results; the layout is bare. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count === undefined ? key : `${key}:${options.count}`,
    i18n: { language: 'en' },
  }),
}));
let signedIn: CurrentUser | null = null;
vi.mock('@/app/auth/auth-context', () => ({
  useAuth: () => ({
    user: signedIn,
    role: signedIn?.kind === 'company' ? signedIn.role : null,
    isLoading: false,
  }),
}));
vi.mock('./components/PublicLayout', () => ({
  PublicLayout: ({ title, heading, children }: { title?: ReactNode; heading?: ReactNode; children: ReactNode }) => (
    <div>
      {title}
      {heading}
      {children}
    </div>
  ),
}));
vi.mock('@/components/Markdown', () => ({ Markdown: ({ children }: { children: string }) => <p>{children}</p> }));

let job: PublicJobDetail;
vi.mock('./usePublicJobs', () => ({
  usePublicJob: () => ({ isLoading: false, isError: false, data: job }),
}));
vi.mock('./usePublicCompany', () => ({ usePublicCompany: () => ({ data: undefined }) }));
let appliedJobIds: Set<string> | undefined;
vi.mock('@/features/candidates/useAppliedJobIds', () => ({
  useAppliedJobIds: () => ({ isLoading: false, data: appliedJobIds }),
}));
let profilePhone: string | null = null;
let profileLetter: string | null = null;
let profileCv: { fileName: string; uploadedAtUtc: string } | null = null;
vi.mock('@/features/candidates/useCandidateProfile', () => ({
  useCandidateProfile: () => ({
    isLoading: false,
    data: { phoneNumber: profilePhone, coverLetter: profileLetter, cv: profileCv },
  }),
}));
vi.mock('@/features/candidates/useCandidateEmailVerification', () => ({
  useResendCandidateVerification: () => ({ mutate: resendMutate, isPending: false }),
}));
const resendMutate = vi.fn();
const applyMutate = vi.fn();
let applyResult: { data?: { id: string }; error?: unknown };
vi.mock('./useApplyToJob', () => ({
  useApplyToJob: () => ({
    mutate: applyMutate,
    isPending: false,
    isError: applyResult.error !== undefined,
    ...applyResult,
  }),
}));

function serverError(code: string): AxiosError {
  return new AxiosError('failed', undefined, undefined, undefined, { status: 400, data: { code } } as AxiosResponse);
}

function jobWithStatus(
  status: PublicJobDetail['status'],
  applicationCount = 0,
  benefits: PublicJobDetail['benefits'] = [],
): PublicJobDetail {
  return {
    id: 'job-1',
    title: 'Veri Analisti',
    department: 'Veri',
    city: 'Ankara',
    country: 'Türkiye',
    employmentType: 'FullTime',
    experienceLevel: 'Mid',
    workArrangement: 'OnSite',
    status,
    slug: 'veri-analisti-1a2b3c4d',
    createdAtUtc: '2026-11-01T09:00:00Z',
    expiresAtUtc: null,
    closeReason: null,
    canBeRepublished: false,
    description: 'Work with data.',
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    publishedAtUtc: '2026-11-01T09:00:00Z',
    version: 1,
    applicationCount,
    benefits,
  };
}

function renderAt(path: string) {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/:slug/jobs/:jobSlug" element={<PublicJobDetailPage />} />
          <Route path="/:slug/jobs/:jobSlug/apply" element={<PublicApplyPage />} />
          <Route path="/candidate/login" element={<p>login page</p>} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );
}

const candidate: CandidateUser = {
  kind: 'candidate',
  id: 'candidate-1',
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.test',
  status: 'Active',
  deletionDueAtUtc: null,
  isEmailVerified: true,
};

beforeEach(() => {
  signedIn = null;
  appliedJobIds = undefined;
  profilePhone = null;
  profileLetter = null;
  profileCv = null;
  applyMutate.mockReset();
  resendMutate.mockReset();
  applyResult = {};
});

describe('a closed job', () => {
  beforeEach(() => {
    job = jobWithStatus('Closed');
  });

  it('should keep its page but drop the apply button', () => {
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByRole('status')).toHaveTextContent('public.detail.closed');
    expect(screen.queryByRole('link', { name: 'public.detail.apply' })).toBeNull();
  });

  it('should show the notice on the apply page instead of sending to sign-in', () => {
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

    expect(screen.getByText('public.detail.closed')).toBeInTheDocument();
    expect(screen.queryByText('login page')).toBeNull();
  });
});

describe('a published job', () => {
  it('should list the benefits the company picked', () => {
    job = jobWithStatus('Published', 0, ['MealCard', 'BirthdayLeave']);
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    const section = screen.getByRole('region', { name: 'public.detail.benefits' });
    expect(section).toHaveTextContent('benefit.MealCard');
    expect(section).toHaveTextContent('benefit.BirthdayLeave');
  });

  it('should leave the benefits section out when none were picked', () => {
    job = jobWithStatus('Published', 0, []);
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.queryByRole('region', { name: 'public.detail.benefits' })).toBeNull();
  });

  it('should show how many applications it received', () => {
    job = jobWithStatus('Published', 12);
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByText(/public\.detail\.applicants:12/)).toBeInTheDocument();
  });

  it('should say so when nobody has applied yet', () => {
    job = jobWithStatus('Published', 0);
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByText(/public\.detail\.noApplicants/)).toBeInTheDocument();
  });

  it('should offer the apply button and no notice', () => {
    job = jobWithStatus('Published');
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByRole('link', { name: 'public.detail.apply' })).toBeInTheDocument();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('a candidate on the job page', () => {
  beforeEach(() => {
    job = jobWithStatus('Published');
    signedIn = candidate;
  });

  it('should get the way to their applications once they applied', () => {
    appliedJobIds = new Set(['job-1']);
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByRole('heading', { name: 'public.detail.applied' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'public.detail.viewApplications' })).toHaveAttribute(
      'href',
      '/candidate/applications',
    );
    expect(screen.queryByRole('link', { name: 'public.detail.apply' })).toBeNull();
  });

  it.each([
    ['Frozen', 'public.apply.frozenAction', '/candidate/reactivate'],
    ['PendingDeletion', 'public.apply.pendingDeletionAction', '/candidate/cancel-deletion'],
  ] as const)('should have to bring back a %s account before applying', (status, action, href) => {
    signedIn = { ...candidate, status };
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByRole('link', { name: action })).toHaveAttribute('href', href);
    expect(screen.queryByRole('link', { name: 'public.detail.apply' })).toBeNull();
  });
});

describe('the apply form', () => {
  beforeEach(() => {
    job = jobWithStatus('Published');
    signedIn = candidate;
  });

  it("should start from the profile's phone number", () => {
    profilePhone = '+905550104411';
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

    expect(screen.getByLabelText('candidateProfile.personal.phoneCountryCode')).toHaveValue('TR');
    expect(screen.getByLabelText('public.apply.phone')).toHaveValue('(555) 010 44 11');
  });

  it('should take only digits, up to the length of a number', async () => {
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

    await userEvent.setup().type(screen.getByLabelText('public.apply.phone'), 'ab5c3212345678999');

    expect(screen.getByLabelText('public.apply.phone')).toHaveValue('(532) 123 45 67');
  });

  it('should move the focus to the first field with an error', async () => {
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');
    const user = userEvent.setup();

    await user.type(screen.getByLabelText('public.apply.phone'), '53');
    await user.type(screen.getByLabelText('public.apply.coverLetter'), 'Kısa.');
    await user.click(screen.getByRole('button', { name: 'public.apply.submit' }));

    expect(screen.getByText('validation.phone')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('public.apply.phone')).toHaveFocus());
  });

  it('should leave the phone empty when the profile has none', () => {
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

    expect(screen.getByLabelText('public.apply.phone')).toHaveValue('');
  });

  describe('cover letter', () => {
    const letter = 'Beş yıldır lojistik yazılımları geliştiriyorum ve bu ekibe katkı vermek isterim.';
    const submit = () => screen.getByRole('button', { name: 'public.apply.submit' });

    beforeEach(() => {
      profileCv = { fileName: 'cv.pdf', uploadedAtUtc: '2026-11-01T09:00:00Z' };
    });

    it("should start from the profile's letter and send it", async () => {
      profileLetter = letter;
      renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

      expect(screen.getByLabelText('public.apply.coverLetter')).toHaveValue(letter);
      await userEvent.setup().click(submit());

      expect(applyMutate.mock.calls[0][0].coverLetter).toBe(letter);
    });

    it('should send the letter as edited for this job', async () => {
      profileLetter = letter;
      renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');
      const user = userEvent.setup();

      await user.type(screen.getByLabelText('public.apply.coverLetter'), ' Ankara ofisine taşınabilirim.');
      await user.click(submit());

      expect(applyMutate.mock.calls[0][0].coverLetter).toBe(`${letter} Ankara ofisine taşınabilirim.`);
    });

    it('should send no letter once the profile one is cleared', async () => {
      profileLetter = letter;
      renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');
      const user = userEvent.setup();

      await user.clear(screen.getByLabelText('public.apply.coverLetter'));
      await user.click(submit());

      expect(applyMutate.mock.calls[0][0].coverLetter).toBeUndefined();
    });

    it('should not send a letter that is too short', async () => {
      renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');
      const user = userEvent.setup();

      await user.type(screen.getByLabelText('public.apply.coverLetter'), 'Başvurmak istiyorum.');
      await user.click(submit());

      expect(screen.getByText('validation.minLength:50')).toBeInTheDocument();
      expect(applyMutate).not.toHaveBeenCalled();
    });
  });
});

describe('the CV on the apply form', () => {
  const pdf = new File(['%PDF-1.4'], 'yeni-cv.pdf', { type: 'application/pdf' });
  const image = new File(['x'], 'ozgecmis.jpg', { type: 'image/jpeg' });
  const savedCv = () => screen.getByRole('button', { name: /public\.apply\.savedCv/ });
  const submit = () => screen.getByRole('button', { name: 'public.apply.submit' });

  // applyAccept is off because dropping a file or picking "all files" skips the filter too.
  function openForm() {
    const { container } = renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const user = userEvent.setup({ applyAccept: false });
    return { user, choose: (file: File) => user.upload(input, file) };
  }

  beforeEach(() => {
    job = jobWithStatus('Published');
    signedIn = candidate;
    profileCv = { fileName: 'cv.pdf', uploadedAtUtc: '2026-11-01T09:00:00Z' };
  });

  it('should be the saved one unless another file is chosen', async () => {
    const { user } = openForm();

    expect(savedCv()).toHaveAttribute('aria-pressed', 'true');
    await user.click(submit());

    expect(applyMutate.mock.calls[0][0].cv).toBeUndefined();
  });

  it('should be the chosen file', async () => {
    const { user, choose } = openForm();

    await choose(pdf);
    expect(savedCv()).toHaveAttribute('aria-pressed', 'false');
    await user.click(submit());

    expect(applyMutate.mock.calls[0][0].cv).toBe(pdf);
  });

  it('should go back to the saved one', async () => {
    const { user, choose } = openForm();

    await choose(pdf);
    await user.click(savedCv());
    await user.click(submit());

    expect(screen.queryByText('yeni-cv.pdf')).toBeNull();
    expect(applyMutate.mock.calls[0][0].cv).toBeUndefined();
  });

  it('should name a file of the wrong type and not send it', async () => {
    const { user, choose } = openForm();

    await choose(image);
    expect(await screen.findByText('public.apply.fileUnsupported')).toBeInTheDocument();
    expect(screen.getByText('ozgecmis.jpg')).toBeInTheDocument();
    await user.click(submit());

    expect(applyMutate).not.toHaveBeenCalled();
  });

  it('should be asked for, with the focus on it, when there is none', async () => {
    profileCv = null;
    const { user } = openForm();

    await user.click(submit());

    expect(screen.getByText('public.apply.cvRequired')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /public\.apply\.uploadCv/ })).toHaveFocus());
    expect(applyMutate).not.toHaveBeenCalled();
  });

  it('should show why the server refused the file', async () => {
    const { user, choose } = openForm();

    await choose(pdf);
    await user.click(submit());
    act(() => applyMutate.mock.calls[0][1].onError(serverError('file.content_mismatch')));

    expect(await screen.findByText('public.apply.fileMismatch')).toBeInTheDocument();
  });
});

describe('after sending the application', () => {
  const applyPath = '/pergel/jobs/veri-analisti-1a2b3c4d/apply';

  beforeEach(() => {
    job = jobWithStatus('Published');
    signedIn = candidate;
  });

  it('should link to the new application', () => {
    applyResult = { data: { id: 'application-1' } };
    appliedJobIds = new Set(['job-1']);
    renderAt(applyPath);

    expect(screen.getByText('public.apply.successTitle')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'public.apply.viewApplication' })).toHaveAttribute(
      'href',
      '/candidate/applications/application-1',
    );
  });

  it('should keep the form and offer another try when sending fails', () => {
    applyResult = { error: new Error('offline') };
    renderAt(applyPath);

    expect(screen.getByRole('alert')).toHaveTextContent('public.apply.sendFailedTitle');
    expect(screen.getByRole('button', { name: 'public.apply.retry' })).toBeInTheDocument();
    expect(screen.getByLabelText('public.apply.phone')).toBeInTheDocument();
  });

  it.each([
    ['application.job_not_available', 'public.apply.closedMeanwhileTitle'],
    ['application.duplicate', 'public.apply.alreadyAppliedTitle'],
    ['application.account_frozen', 'public.apply.frozenTitle'],
    ['application.email_not_verified', 'candidatePortal.verifyEmail.blockedTitle'],
  ])('should explain %s instead of offering another try', (code, title) => {
    applyResult = { error: serverError(code) };
    renderAt(applyPath);

    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.queryByLabelText('public.apply.phone')).toBeNull();
  });

  it('should let an unconfirmed candidate ask for the link again', async () => {
    signedIn = { ...candidate, isEmailVerified: false };
    renderAt(applyPath);

    await userEvent.setup().click(screen.getByRole('button', { name: 'candidatePortal.verifyEmail.resend' }));

    expect(resendMutate).toHaveBeenCalledOnce();
  });
});

describe('a company account', () => {
  function companyUser(tenantSlug: string): CompanyUser {
    return {
      kind: 'company',
      id: 'user-1',
      firstName: 'Derya',
      lastName: 'Koç',
      email: 'derya@example.test',
      role: 'Admin',
      tenant: { companyName: 'Pergel', slug: tenantSlug },
    };
  }

  beforeEach(() => {
    job = jobWithStatus('Published');
  });

  it('should get links back to the app on its own job instead of an apply button', () => {
    signedIn = companyUser('pergel');
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByRole('link', { name: 'public.detail.ownJobApplications' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'public.detail.editJob' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'public.detail.apply' })).toBeNull();
  });

  it("should see a note instead of an apply button on another company's job", () => {
    signedIn = companyUser('kuzey');
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d');

    expect(screen.getByText('public.detail.companyCannotApply')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'public.detail.apply' })).toBeNull();
  });

  it('should not be sent to the candidate sign-in from the apply page', () => {
    signedIn = companyUser('kuzey');
    renderAt('/pergel/jobs/veri-analisti-1a2b3c4d/apply');

    expect(screen.getByText('public.apply.companyTitle')).toBeInTheDocument();
    expect(screen.queryByText('login page')).toBeNull();
  });
});
