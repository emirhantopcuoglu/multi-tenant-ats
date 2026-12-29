import { useMemo, type ReactNode } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { Button, Field, Notice } from '@/components/ui';
import type { CandidateProfile } from '@/features/candidates/candidateProfileApi';
import { CoverLetterField } from '@/features/candidates/components/CoverLetterField';
import { PhoneInput } from '@/features/candidates/components/PhoneInput';
import { COVER_LETTER_MAX_LENGTH, COVER_LETTER_MIN_LENGTH, coverLetterError } from '@/features/candidates/coverLetter';
import { composePhoneValue, parsePhoneValue } from '@/features/candidates/phoneFormat';
import type { CandidateUser } from '@/types/auth';
import { isPlausiblePhone } from '../applyValidation';
import { cvErrorKeyFrom, CV_ERROR_KEYS, validateCvFile } from '../cvFile';
import type { useApplyToJob } from '../useApplyToJob';
import { ApplyCvField } from './CvField';

/* Mirrors SubmitApplicationValidator (see applyValidation.ts and coverLetter.ts). */
function createSchema(t: TFunction, hasSavedCv: boolean) {
  return z.object({
    phone: z
      .string()
      .trim()
      .refine((value) => value === '' || isPlausiblePhone(value), t('validation.phone')),
    cv: z.custom<File | null>().superRefine((file, ctx) => {
      if (!file) {
        if (!hasSavedCv) ctx.addIssue({ code: 'custom', message: t('public.apply.cvRequired') });
        return;
      }
      const error = validateCvFile(file);
      if (error) ctx.addIssue({ code: 'custom', message: t(CV_ERROR_KEYS[error]) });
    }),
    coverLetter: z
      .string()
      .trim()
      .superRefine((letter, ctx) => {
        const error = letter === '' ? null : coverLetterError(letter, t);
        if (error) ctx.addIssue({ code: 'custom', message: error });
      }),
  });
}

type ApplyFormValues = z.infer<ReturnType<typeof createSchema>>;

function FormSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
      {hint && <p className="mt-1.5 wrap-break-word text-text-muted">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

interface ApplyFormProps {
  user: CandidateUser;
  /* Undefined if it couldn't be loaded; the form then starts empty. */
  profile: CandidateProfile | undefined;
  apply: ReturnType<typeof useApplyToJob>;
}

export function ApplyForm({ user, profile, apply }: ApplyFormProps) {
  const { t } = useTranslation();
  const savedCv = profile?.cv ?? null;
  const profilePhone = profile?.phoneNumber ?? null;
  const profileLetter = profile?.coverLetter ?? '';

  const schema = useMemo(() => createSchema(t, savedCv !== null), [t, savedCv]);
  const defaultValues = useMemo((): ApplyFormValues => {
    const parsed = profilePhone ? parsePhoneValue(profilePhone) : null;
    return {
      phone: parsed ? composePhoneValue(parsed.country, parsed.nationalDigits) : '',
      cv: null,
      coverLetter: profileLetter,
    };
  }, [profilePhone, profileLetter]);

  const { control, handleSubmit, setError, setValue, formState } = useForm<ApplyFormValues>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const onSubmit = handleSubmit((values) => {
    apply.mutate(
      {
        phone: values.phone || undefined,
        coverLetter: values.coverLetter || undefined,
        // Omitted: the server copies the account's CV.
        cv: values.cv ?? undefined,
      },
      {
        onError: (error) => {
          const cvErrorKey = cvErrorKeyFrom(error);
          if (cvErrorKey) setError('cv', { message: t(cvErrorKey) }, { shouldFocus: true });
        },
      },
    );
  });

  const hasSendingFailed = apply.isError && !cvErrorKeyFrom(apply.error);

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-2xl space-y-7.5 px-4 py-6.5 md:px-4.5 lg:px-7">
      <FormSection
        title={t('public.apply.contact')}
        hint={t('public.apply.applyingAs', { name: `${user.firstName} ${user.lastName}`, email: user.email })}
      >
        <Field label={t('public.apply.phone')} error={formState.errors.phone?.message}>
          {({ id, describedById, invalid }) => (
            <Controller
              control={control}
              name="phone"
              render={({ field }) => (
                <PhoneInput
                  ref={field.ref}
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
      </FormSection>

      <FormSection title={t('public.apply.cv')}>
        <Controller
          control={control}
          name="cv"
          render={({ field }) => (
            <ApplyCvField
              savedCv={savedCv}
              file={field.value}
              onChange={(file) => setValue('cv', file, { shouldDirty: true, shouldValidate: true })}
              error={formState.errors.cv?.message}
              buttonRef={field.ref}
            />
          )}
        />
      </FormSection>

      <FormSection
        title={t('public.apply.coverLetter')}
        hint={
          profileLetter
            ? t('public.apply.coverLetterFromProfile')
            : t('public.apply.coverLetterHint', { min: COVER_LETTER_MIN_LENGTH, max: COVER_LETTER_MAX_LENGTH })
        }
      >
        {/* A Controller like the others: the first error gets the focus in the order the fields register. */}
        <Controller
          control={control}
          name="coverLetter"
          render={({ field }) => (
            <CoverLetterField
              label={t('public.apply.coverLetter')}
              length={field.value.length}
              error={formState.errors.coverLetter?.message}
              {...field}
            />
          )}
        />
      </FormSection>

      {hasSendingFailed ? (
        <Notice
          tone="danger"
          role="alert"
          title={t('public.apply.sendFailedTitle')}
          action={
            <Button type="submit" size="sm">
              {t('public.apply.retry')}
            </Button>
          }
        >
          {t('public.apply.sendFailedBody')}
        </Notice>
      ) : (
        <Button type="submit" disabled={apply.isPending}>
          {apply.isPending ? t('public.apply.submitting') : t('public.apply.submit')}
        </Button>
      )}
    </form>
  );
}
