import { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Card, EmptyState, Field, Skeleton } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { useAppliedJobIds } from '@/features/candidates/useAppliedJobIds';
import { useCandidateProfile } from '@/features/candidates/useCandidateProfile';
import { composePhoneValue, parsePhoneValue } from '@/features/candidates/phoneFormat';
import { PhoneInput } from '@/features/candidates/components/PhoneInput';
import { coverLetterError } from '@/features/candidates/coverLetter';
import { toApiError } from '@/lib/problemDetails';
import { PublicLayout } from './components/PublicLayout';
import { PublicNotFound } from './components/PublicNotFound';
import { ApplyCvField } from './components/CvField';
import { ApplyCoverLetterField, type CoverLetterSource } from './components/ApplyCoverLetterField';
import { usePublicJob } from './usePublicJobs';
import { useApplyToJob } from './useApplyToJob';
import { validateCvFile, type CvFileError } from './cvFile';
import { isPlausiblePhone } from './applyValidation';

const FILE_ERROR_KEYS = {
  'file.empty': 'public.apply.fileEmpty',
  'file.too_large': 'public.apply.fileTooLarge',
  'file.unsupported_type': 'public.apply.fileUnsupported',
  'file.content_mismatch': 'public.apply.fileMismatch',
} as const satisfies Record<CvFileError | 'file.content_mismatch', string>;

export function PublicApplyPage() {
  const { t } = useTranslation();
  const { slug = '', jobSlug = '' } = useParams();
  const location = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const jobQuery = usePublicJob(slug, jobSlug);
  const apply = useApplyToJob(slug, jobSlug);
  const appliedJobIds = useAppliedJobIds(user?.kind === 'candidate');

  const [cv, setCv] = useState<File | null>(null);
  const [cvError, setCvError] = useState<string | undefined>(undefined);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  /* Fetched to see if there is a saved CV. Candidates only. */
  const profileQuery = useCandidateProfile(user?.kind === 'candidate');
  const savedCv = profileQuery.data?.cv ?? null;

  /* Starts on the saved CV if there is one; picking a file switches to it. */
  const [useSavedCv, setUseSavedCv] = useState(true);

  // All optional; rules mirror SubmitApplicationValidator (see applyValidation.ts and coverLetter.ts).
  // A letter typed here is checked only while it is the one being sent.
  const schema = useMemo(
    () =>
      z
        .object({
          phone: z
            .string()
            .trim()
            .refine((value) => value === '' || isPlausiblePhone(value), t('validation.phone')),
          coverLetterSource: z.enum(['profile', 'custom']),
          coverLetter: z.string().trim(),
        })
        .superRefine((values, ctx) => {
          if (values.coverLetterSource !== 'custom' || values.coverLetter === '') return;
          const error = coverLetterError(values.coverLetter, t);
          if (error) ctx.addIssue({ code: 'custom', path: ['coverLetter'], message: error });
        }),
    [t],
  );
  type ApplyForm = z.infer<typeof schema>;

  // Starts from the profile's number and letter once they load; what the candidate already changed is kept.
  const profilePhone = profileQuery.data?.phoneNumber ?? null;
  const profileLetter = profileQuery.data?.coverLetter ?? null;
  const formValues = useMemo((): ApplyForm => {
    const parsed = profilePhone ? parsePhoneValue(profilePhone) : null;
    return {
      phone: parsed ? composePhoneValue(parsed.country, parsed.nationalDigits) : '',
      coverLetterSource: profileLetter ? 'profile' : 'custom',
      coverLetter: '',
    };
  }, [profilePhone, profileLetter]);

  const { register, control, handleSubmit, getValues, setValue, clearErrors, formState } = useForm<ApplyForm>({
    resolver: zodResolver(schema),
    defaultValues: { phone: '', coverLetterSource: 'custom', coverLetter: '' },
    values: formValues,
    resetOptions: { keepDirtyValues: true },
  });
  const coverLetterSource = useWatch({ control, name: 'coverLetterSource' });
  const coverLetterLength = useWatch({ control, name: 'coverLetter' }).length;

  // Disabled queries aren't loading, so only candidates wait. Without the profile the form can't know
  // whether a saved CV exists.
  if (authLoading || jobQuery.isLoading || appliedJobIds.isLoading || profileQuery.isLoading) {
    return (
      <PublicLayout>
        <Skeleton className="h-64 w-full" />
      </PublicLayout>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return <PublicNotFound />;
  }

  // Before the sign-in redirect: nobody can apply to a closed job.
  if (jobQuery.data.status !== 'Published') {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.detail.closed')}
            description={t('public.apply.closedBody')}
            action={
              <Link to={`/${slug}`} className="text-sm font-medium text-accent hover:underline">
                {t('public.apply.backToJobs')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  // Sending a signed-in company user to the candidate sign-in would only lose their session.
  if (user?.kind === 'company') {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.apply.companyTitle')}
            description={t('public.detail.companyCannotApply')}
            action={
              <Link to={`/${slug}/jobs/${jobSlug}`} className="text-sm font-medium text-accent hover:underline">
                {t('public.apply.backToJob')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  if (!user || user.kind !== 'candidate') {
    return <Navigate to="/candidate/login" replace state={{ from: location }} />;
  }

  const job = jobQuery.data;

  const selectCv = (file: File) => {
    const code = validateCvFile(file);
    if (code) {
      setCv(null);
      setCvError(t(FILE_ERROR_KEYS[code]));
      return;
    }
    setCv(file);
    setCvError(undefined);
  };

  const willUseSavedCv = savedCv !== null && useSavedCv;

  // Writing one for this job starts from the profile's letter, since most people change only a few lines.
  const changeCoverLetterSource = (source: CoverLetterSource) => {
    setValue('coverLetterSource', source, { shouldDirty: true });
    if (source === 'custom' && getValues('coverLetter') === '' && profileLetter) {
      setValue('coverLetter', profileLetter, { shouldDirty: true });
    }
    clearErrors('coverLetter');
  };

  // The CV isn't part of react-hook-form, so check it in both branches or a schema error would hide it.
  const onSubmit = handleSubmit(
    (values) => {
      setBannerError(null);
      if (!willUseSavedCv && !cv) {
        setCvError(t('public.apply.cvRequired'));
        return;
      }
      setCvError(undefined);

      apply.mutate(
        {
          phone: values.phone || undefined,
          coverLetter:
            values.coverLetterSource === 'profile' && profileLetter
              ? profileLetter
              : values.coverLetter || undefined,
          // Omitted: the server copies the account's CV.
          cv: willUseSavedCv ? undefined : (cv ?? undefined),
        },
        {
          onSuccess: () => setSubmitted(true),
          onError: (error) => mapSubmitError(error),
        },
      );
    },
    () => {
      if (!willUseSavedCv && !cv) setCvError(t('public.apply.cvRequired'));
    },
  );

  const mapSubmitError = (error: unknown) => {
    const { code } = toApiError(error);

    if (code in FILE_ERROR_KEYS) {
      setCvError(t(FILE_ERROR_KEYS[code as keyof typeof FILE_ERROR_KEYS]));
      return;
    }
    if (code === 'application.duplicate') {
      setBannerError(t('public.apply.duplicate'));
      return;
    }
    if (code === 'application.job_not_available' || code === 'http_404') {
      setBannerError(t('public.apply.unavailable'));
      return;
    }
    // Frozen in another tab after the page loaded.
    if (code === 'application.account_frozen') {
      setBannerError(t('public.apply.frozen'));
      return;
    }
    setBannerError(t('public.apply.error'));
  };

  if (submitted) {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.apply.successTitle')}
            description={t('public.apply.successBody', { title: job.title })}
            action={
              <Link to={`/${slug}`} className="text-sm font-medium text-accent hover:underline">
                {t('public.apply.backToJobs')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  // This page is outside RequireActiveCandidate, so the frozen and pending-deletion checks live here.
  // Before the email check, like on the server.
  if (user.kind === 'candidate' && user.status === 'PendingDeletion') {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.apply.pendingDeletionTitle')}
            description={t('public.apply.pendingDeletionBody')}
            action={
              <Link
                to="/candidate/cancel-deletion"
                className="text-sm font-medium text-accent hover:underline"
              >
                {t('public.apply.pendingDeletionAction')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  if (user.kind === 'candidate' && user.status === 'Frozen') {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.apply.frozenTitle')}
            description={t('public.apply.frozenBody')}
            action={
              <Link
                to="/candidate/reactivate"
                className="text-sm font-medium text-accent hover:underline"
              >
                {t('public.apply.frozenAction')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  // The server would refuse it, so don't offer a form that can only fail.
  if (user.kind === 'candidate' && !user.isEmailVerified) {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('candidatePortal.verifyEmail.blockedTitle')}
            description={t('candidatePortal.verifyEmail.blockedBody', { email: user.email })}
            action={
              <Link
                to="/candidate/applications"
                className="text-sm font-medium text-accent hover:underline"
              >
                {t('candidatePortal.verifyEmail.goToApplications')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  // `submitted` above wins right after a submit.
  if (appliedJobIds.data?.has(job.id)) {
    return (
      <PublicLayout>
        <Card className="py-12">
          <EmptyState
            title={t('public.apply.alreadyAppliedTitle')}
            description={t('public.apply.alreadyAppliedBody', { title: job.title })}
            action={
              <Link
                to="/candidate/applications"
                className="text-sm font-medium text-accent hover:underline"
              >
                {t('public.apply.viewApplications')}
              </Link>
            }
          />
        </Card>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <div className="mx-auto max-w-xl space-y-6">
        <div className="space-y-1">
          <Link
            to={`/${slug}/jobs/${jobSlug}`}
            className="text-sm text-text-muted transition-colors hover:text-accent"
          >
            {t('public.apply.backToJob')}
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            {t('public.apply.title', { title: job.title })}
          </h1>
        </div>

        <div className="rounded-lg border border-border bg-card px-4 py-3 text-sm">
          <span className="text-text-muted">{t('public.apply.applyingAs')}</span>{' '}
          <span className="font-medium text-text">
            {user.firstName} {user.lastName}
          </span>
          <span className="text-text-muted"> · {user.email}</span>
        </div>

        {bannerError && (
          <div className="rounded-lg border border-danger/40 bg-danger-bg px-4 py-3 text-sm text-danger">
            {bannerError}
          </div>
        )}

        <form onSubmit={onSubmit} noValidate>
          <Card className="space-y-4">
            {/* Controller, because a controlled masked input can't use register(). */}
            <Field label={t('public.apply.phone')} error={formState.errors.phone?.message}>
              {({ id, describedById, invalid }) => (
                <Controller
                  control={control}
                  name="phone"
                  render={({ field }) => (
                    <PhoneInput
                      id={id}
                      value={field.value}
                      onChange={field.onChange}
                      describedById={describedById}
                      invalid={invalid}
                    />
                  )}
                />
              )}
            </Field>

            <ApplyCoverLetterField
              profileLetter={profileLetter}
              source={coverLetterSource}
              onSourceChange={changeCoverLetterSource}
              registration={register('coverLetter')}
              length={coverLetterLength}
              error={formState.errors.coverLetter?.message}
            />

            <ApplyCvField
              savedCv={savedCv}
              useSavedCv={willUseSavedCv}
              onUseSavedCvChange={(useSaved) => {
                setUseSavedCv(useSaved);
                setCvError(undefined);
              }}
              file={cv}
              onSelect={selectCv}
              onClear={() => { setCv(null); setCvError(undefined); }}
              error={cvError}
            />

            <div className="pt-2">
              <Button type="submit" disabled={apply.isPending} className="w-full">
                {apply.isPending ? t('public.apply.submitting') : t('public.apply.submit')}
              </Button>
            </div>
          </Card>
        </form>
      </div>
    </PublicLayout>
  );
}
