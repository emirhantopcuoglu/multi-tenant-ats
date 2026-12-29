import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, Input, textLinkClasses } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { cn } from '@/lib/cn';
import { toApiError } from '@/lib/problemDetails';
import { AUTH_PATHS, returnTarget, type Audience } from '../audience';
import { AuthLayout } from '../components/AuthLayout';
import { AudienceSwitch } from '../components/AudienceSwitch';
import { SignInError, type SignInFailure } from '../components/SignInError';

/* One page for both kinds of account. Both addresses render this component, so switching sides keeps
   what was typed. */
export function SignInPage({ audience }: { audience: Audience }) {
  const { t } = useTranslation();
  const { login, candidateLogin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [failure, setFailure] = useState<{ audience: Audience; reason: SignInFailure; email: string } | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        email: z.string().email(t('validation.email')),
        password: z.string().min(1, t('validation.required')),
      }),
    [t],
  );
  const { register, handleSubmit, formState } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFailure(null);
    try {
      await (audience === 'candidate' ? candidateLogin(values) : login(values));
    } catch (error) {
      setFailure({ audience, reason: toFailure(error), email: values.email });
      return;
    }
    navigate(returnTarget(location.state), { replace: true });
  });

  return (
    <AuthLayout title={t('signIn.title')} audience={audience}>
      {/* What went wrong on one side says nothing about the other. */}
      {failure?.audience === audience && (
        <SignInError audience={audience} reason={failure.reason} email={failure.email} />
      )}

      <AudienceSwitch active={audience} variant="login" />

      <form onSubmit={onSubmit} className="grid gap-4.5" noValidate>
        <FieldGroup>
          <Field label={t('auth.email')} error={formState.errors.email?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="email"
                autoComplete="email"
                placeholder={t('auth.emailPlaceholder')}
                aria-describedby={describedById}
                invalid={invalid}
                {...register('email')}
              />
            )}
          </Field>
          <Field label={t('auth.password')} error={formState.errors.password?.message}>
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="password"
                autoComplete="current-password"
                aria-describedby={describedById}
                invalid={invalid}
                {...register('password')}
              />
            )}
          </Field>
        </FieldGroup>

        <Link to={AUTH_PATHS[audience].forgotPassword} className={cn(textLinkClasses, 'justify-self-end')}>
          {t('signIn.forgotPassword')}
        </Link>

        <Button type="submit" disabled={formState.isSubmitting}>
          {t('auth.signInBtn')}
        </Button>
      </form>

      <p>
        {t(`signIn.${audience}.noAccount`)}{' '}
        <Link to={AUTH_PATHS[audience].register} state={location.state} className={textLinkClasses}>
          {t(`signIn.${audience}.register`)}
        </Link>
      </p>
    </AuthLayout>
  );
}

function toFailure(error: unknown): SignInFailure {
  switch (toApiError(error).code) {
    case 'auth.invalid_credentials':
    case 'candidate_auth.invalid_credentials':
      return 'wrongCredentials';
    case 'auth.email_not_confirmed':
      return 'emailNotConfirmed';
    default:
      return 'other';
  }
}
