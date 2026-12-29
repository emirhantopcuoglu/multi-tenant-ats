import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { Button, Field, FieldGroup, Input, Notice, useToast } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { useRequestCandidateEmailChange } from '../../useCandidateProfile';
import { CurrentPasswordField } from './CurrentPasswordField';
import { SheetSection } from '@/components/layout/SheetSection';

/* The problems the candidate can fix, by the server's error code. */
const FIELD_ERRORS = {
  'candidate_profile.invalid_current_password': {
    field: 'currentPassword',
    message: 'candidateSettings.currentPasswordWrong',
  },
  'candidate_profile.email_already_registered': { field: 'newEmail', message: 'candidateSettings.email.taken' },
  'candidate_profile.email_unchanged': { field: 'newEmail', message: 'candidateSettings.email.unchanged' },
  'candidate_profile.invalid_email': { field: 'newEmail', message: 'validation.email' },
} as const;

/* The email changes only once the link is opened, so the message about it stays on screen. */
export function EmailSection() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const requestEmailChange = useRequestCandidateEmailChange();
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        newEmail: z.string().email(t('validation.email')),
        currentPassword: z.string().min(1, t('validation.required')),
      }),
    [t],
  );
  const { register, handleSubmit, reset, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { newEmail: '', currentPassword: '' },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit((form) => {
    setPendingEmail(null);
    requestEmailChange.mutate(form, {
      onSuccess: () => {
        setPendingEmail(form.newEmail);
        reset();
      },
      onError: (error) => {
        const fieldError = FIELD_ERRORS[toApiError(error).code as keyof typeof FIELD_ERRORS];
        if (fieldError) {
          setError(fieldError.field, { message: t(fieldError.message) }, { shouldFocus: true });
        } else {
          toast({
            title: t('candidateSettings.email.failed'),
            description: t('authError.tryLater.candidate'),
            tone: 'danger',
          });
        }
      },
    });
  });

  return (
    <SheetSection
      title={t('candidateSettings.email.title')}
      description={t('candidateSettings.email.description', { email: user?.email })}
    >
      <form onSubmit={onSubmit} noValidate className="space-y-3.5">
        {pendingEmail && (
          <Notice tone="success" role="status" title={t('candidateSettings.email.sentTitle')}>
            <span className="wrap-anywhere">{t('candidateSettings.email.sentText', { email: pendingEmail })}</span>
          </Notice>
        )}
        <FieldGroup>
          <Field label={t('candidateSettings.email.newEmail')} error={errors.newEmail?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="email"
                autoComplete="email"
                aria-describedby={describedById}
                invalid={invalid}
                {...register('newEmail')}
              />
            )}
          </Field>
          <CurrentPasswordField error={errors.currentPassword?.message} registration={register('currentPassword')} />
        </FieldGroup>
        <Button type="submit" disabled={requestEmailChange.isPending}>
          {t('candidateSettings.email.submit')}
        </Button>
      </form>
    </SheetSection>
  );
}
