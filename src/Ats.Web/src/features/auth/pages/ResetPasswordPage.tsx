import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Field, FieldGroup, Input, Notice } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { AUTH_PATHS, type Audience } from '../audience';
import { AuthLayout } from '../components/AuthLayout';
import { AuthMessage } from '../components/AuthMessage';
import { NewPasswordField } from '../components/NewPasswordField';
import { resetPassword } from '../passwordResetApi';
import { createPasswordSchema } from '../passwordRules';

type Outcome = 'done' | 'invalidLink' | 'failed';

/* The token is only used on submit, so a mail scanner opening the link can't spend it. Afterwards
   the user signs in; no session is handed out. */
export function ResetPasswordPage({ audience }: { audience: Audience }) {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const userId = searchParams.get('userId') ?? undefined;
  const isLinkComplete = Boolean(token) && (audience === 'candidate' || Boolean(userId));
  const [outcome, setOutcome] = useState<Outcome | null>(isLinkComplete ? null : 'invalidLink');

  const schema = useMemo(
    () =>
      z
        .object({ newPassword: createPasswordSchema(t, audience), repeatedPassword: z.string() })
        .refine((values) => values.newPassword === values.repeatedPassword, {
          path: ['repeatedPassword'],
          message: t('validation.passwordMismatch'),
        }),
    [t, audience],
  );
  const { register, handleSubmit, setError, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { newPassword: '', repeatedPassword: '' },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    if (!token) return;
    setOutcome(null);
    try {
      await resetPassword(audience, { userId, token, newPassword });
      setOutcome('done');
    } catch (error) {
      switch (toApiError(error).code) {
        case 'auth.invalid_password_reset_token':
        case 'candidate_password_reset.invalid_token':
          setOutcome('invalidLink');
          break;
        case 'auth.password_rejected':
          setError('newPassword', { message: t('validation.passwordCharacters') }, { shouldFocus: true });
          break;
        default:
          setOutcome('failed');
      }
    }
  });

  if (outcome === 'invalidLink') {
    return (
      <AuthMessage
        audience={audience}
        slogan={t('passwordReset.slogan')}
        title={t('accountLink.invalidTitle')}
        text={t('accountLink.invalidText')}
      >
        <Link to={AUTH_PATHS[audience].forgotPassword} className={buttonClasses()}>
          {t('passwordReset.requestNew')}
        </Link>
      </AuthMessage>
    );
  }

  if (outcome === 'done') {
    return (
      <AuthMessage
        audience={audience}
        slogan={t('passwordReset.slogan')}
        title={t('passwordReset.doneTitle')}
        text={t(`passwordReset.${audience}.doneText`)}
      >
        <Link to={AUTH_PATHS[audience].login} replace className={buttonClasses()}>
          {t('auth.signInBtn')}
        </Link>
      </AuthMessage>
    );
  }

  return (
    <AuthLayout
      audience={audience}
      pitch={{ slogan: t('passwordReset.slogan') }}
      title={t(`passwordReset.${audience}.newTitle`)}
      subtitle={t(`passwordReset.${audience}.newText`)}
    >
      {outcome === 'failed' && (
        <Notice tone="danger" role="alert" title={t('passwordReset.failed')}>
          {t(`authError.tryLater.${audience}`)}
        </Notice>
      )}

      <form onSubmit={onSubmit} className="grid gap-4.5" noValidate>
        <FieldGroup>
          <NewPasswordField
            audience={audience}
            label={t('passwordReset.newPassword')}
            error={errors.newPassword?.message}
            registration={register('newPassword')}
          />
          <Field label={t('passwordReset.repeatedPassword')} error={errors.repeatedPassword?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="password"
                autoComplete="new-password"
                aria-describedby={describedById}
                invalid={invalid}
                {...register('repeatedPassword')}
              />
            )}
          </Field>
        </FieldGroup>

        <Button type="submit" disabled={formState.isSubmitting}>
          {t('common.save')}
        </Button>
      </form>
    </AuthLayout>
  );
}
