import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Field, FieldGroup, FieldRow, Input, Notice, useToast } from '@/components/ui';
import type { Language } from '@/i18n';
import { toApiError } from '@/lib/problemDetails';
import { AUTH_PATHS } from '../audience';
import { acceptInvitation } from '../authApi';
import { AuthLayout } from '../components/AuthLayout';
import { AuthMessage } from '../components/AuthMessage';
import { NewPasswordField } from '../components/NewPasswordField';
import { createPasswordSchema } from '../passwordRules';

type Failure = 'invalid' | 'emailTaken' | 'other';

export function AcceptInvitationPage() {
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const token = searchParams.get('token');
  const [failure, setFailure] = useState<Failure | null>(token ? null : 'invalid');

  const schema = useMemo(() => {
    const required = z.string().trim().min(1, t('validation.required'));
    return z.object({ firstName: required, lastName: required, password: createPasswordSchema(t, 'company') });
  }, [t]);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { firstName: '', lastName: '', password: '' },
  });
  const { errors } = formState;

  const onSubmit = handleSubmit(async (values) => {
    if (!token) return;
    setFailure(null);
    try {
      // From now on this person gets email in the language they're using here.
      await acceptInvitation({ token, ...values, preferredLanguage: i18n.resolvedLanguage as Language });
    } catch (error) {
      setFailure(toFailure(error));
      return;
    }
    // No tokens are returned, so send them to sign in.
    toast({ title: t('invitation.accepted'), tone: 'success' });
    navigate(AUTH_PATHS.company.login, { replace: true });
  });

  if (failure === 'invalid' || failure === 'emailTaken') {
    return (
      <AuthMessage
        audience="company"
        slogan={t('invitation.slogan')}
        title={t(`invitation.${failure}.title`)}
        text={t(`invitation.${failure}.text`)}
      >
        <Link to={AUTH_PATHS.company.login} className={buttonClasses('secondary')}>
          {t('auth.signInBtn')}
        </Link>
      </AuthMessage>
    );
  }

  return (
    <AuthLayout pitch={{ slogan: t('invitation.slogan') }} title={t('invitation.title')} subtitle={t('invitation.text')}>
      {failure === 'other' && (
        <Notice tone="danger" role="alert" title={t('invitation.failed')}>
          {t('authError.tryLater.company')}
        </Notice>
      )}

      <form onSubmit={onSubmit} className="grid gap-4.5" noValidate>
        <FieldGroup>
          <FieldRow>
            <Field label={t('auth.firstName')} error={errors.firstName?.message}>
              {({ id, describedById, invalid }) => (
                <Input
                  id={id}
                  autoComplete="given-name"
                  aria-describedby={describedById}
                  invalid={invalid}
                  {...register('firstName')}
                />
              )}
            </Field>
            <Field label={t('auth.lastName')} error={errors.lastName?.message}>
              {({ id, describedById, invalid }) => (
                <Input
                  id={id}
                  autoComplete="family-name"
                  aria-describedby={describedById}
                  invalid={invalid}
                  {...register('lastName')}
                />
              )}
            </Field>
          </FieldRow>
          <NewPasswordField
            audience="company"
            label={t('auth.password')}
            error={errors.password?.message}
            registration={register('password')}
          />
        </FieldGroup>

        <Button type="submit" disabled={formState.isSubmitting}>
          {t('invitation.accept')}
        </Button>
      </form>
    </AuthLayout>
  );
}

function toFailure(error: unknown): Failure {
  switch (toApiError(error).code) {
    case 'invite.invalid_token':
      return 'invalid';
    case 'invite.email_in_use':
      return 'emailTaken';
    default:
      return 'other';
  }
}
