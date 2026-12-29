import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useLocation, useNavigate, type To } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Field, FieldGroup, Input } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { cn, focusRing } from '@/lib/cn';
import { toApiError } from '@/lib/problemDetails';
import { AuthLayout } from '../components/AuthLayout';
import { AudienceSwitch, type Audience } from '../components/AudienceSwitch';
import { SignInError, type SignInFailure } from '../components/SignInError';

const PATHS = {
  candidate: { forgotPassword: '/candidate/forgot-password', register: '/candidate/register' },
  company: { forgotPassword: '/forgot-password', register: '/register' },
} as const satisfies Record<Audience, unknown>;

const linkClasses = cn(
  'rounded-sm font-bold text-accent underline underline-offset-4 hover:decoration-2',
  focusRing,
);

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
    const from = (location.state as { from?: To } | null)?.from;
    navigate(from ?? '/', { replace: true });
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

        <Link to={PATHS[audience].forgotPassword} className={cn(linkClasses, 'justify-self-end')}>
          {t('signIn.forgotPassword')}
        </Link>

        <Button type="submit" disabled={formState.isSubmitting}>
          {t('auth.signInBtn')}
        </Button>
      </form>

      <p>
        {t(`signIn.${audience}.noAccount`)}{' '}
        <Link to={PATHS[audience].register} state={location.state} className={linkClasses}>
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
