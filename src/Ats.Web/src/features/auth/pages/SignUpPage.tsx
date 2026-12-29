import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Checkbox, Field, FieldGroup, FieldRow, Input, Notice, textLinkClasses } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { toApiError } from '@/lib/problemDetails';
import { slugify, slugifyWhileTyping } from '@/lib/slugify';
import { AUTH_PATHS, returnTarget, type Audience } from '../audience';
import { AudienceSwitch } from '../components/AudienceSwitch';
import { AuthLayout } from '../components/AuthLayout';
import { PASSWORD_MIN_LENGTH } from '../companyPassword';
import { createSignUpSchema, SLUG_MAX_LENGTH, type SignUpValues } from '../signUpSchema';
import { RegistrationPendingPage } from './ConfirmEmailPage';

// Display only; the real host is set at deploy time.
const WORKSPACE_HOST = 'ats.app';

const CONSENT_ERROR_ID = 'consent-error';

const EMPTY_FORM: SignUpValues = {
  email: '',
  password: '',
  firstName: '',
  lastName: '',
  companyName: '',
  slug: '',
  acceptedConsent: false,
};

/* Things only the server knows about a field. */
const FIELD_ERRORS = {
  'candidate_auth.email_already_registered': { field: 'email', message: 'signUp.emailTaken' },
  'auth.slug_taken': { field: 'slug', message: 'signUp.slugTaken' },
  'tenant.slug_reserved': { field: 'slug', message: 'signUp.slugReserved' },
} as const;

/* One page for both kinds of account. Both addresses render this component, so switching sides keeps
   what was typed. */
export function SignUpPage({ audience }: { audience: Audience }) {
  const { t } = useTranslation();
  const { register: registerCompany, candidateRegister } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [hasFailed, setHasFailed] = useState(false);
  /* Companies aren't signed in until they confirm, so the page stays and offers to resend the link. */
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const isCompany = audience === 'company';

  const schema = useMemo(() => createSignUpSchema(t, audience), [t, audience]);
  const { register, control, handleSubmit, setError, clearErrors, formState } = useForm<SignUpValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY_FORM,
  });
  const { errors } = formState;

  // The two sides have different rules, so errors from one don't belong on the other.
  useEffect(() => clearErrors(), [audience, clearErrors]);

  const createAccount = async ({ companyName, slug, acceptedConsent, ...person }: SignUpValues) => {
    if (isCompany) {
      await registerCompany({ ...person, companyName, slug });
      setRegisteredEmail(person.email);
      return;
    }
    await candidateRegister({ ...person, acceptedConsent });
    navigate(returnTarget(location.state), { replace: true });
  };

  const onSubmit = handleSubmit(async (values) => {
    setHasFailed(false);
    try {
      await createAccount(values);
    } catch (error) {
      const fieldError = FIELD_ERRORS[toApiError(error).code as keyof typeof FIELD_ERRORS];
      if (fieldError) setError(fieldError.field, { message: t(fieldError.message) }, { shouldFocus: true });
      else setHasFailed(true);
    }
  });

  if (registeredEmail) {
    return (
      <AuthLayout title={t('auth.confirmEmail.pendingTitle')}>
        <RegistrationPendingPage email={registeredEmail} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title={t('signUp.title')}
      audience={audience}
      pitch={{ slogan: t(`signUp.${audience}.slogan`), text: t(`signUp.${audience}.pitch`) }}
    >
      {hasFailed && (
        <Notice tone="danger" role="alert" title={t('signUp.failed')}>
          {t(`authError.tryLater.${audience}`)}
        </Notice>
      )}

      <AudienceSwitch active={audience} variant="register" />

      <form onSubmit={onSubmit} className="grid gap-4.5" noValidate>
        <FieldGroup>
          <Field label={t('auth.email')} error={errors.email?.message}>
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
          <Field
            label={t('auth.password')}
            hint={isCompany && !errors.password && t('signUp.passwordHint')}
            error={errors.password?.message}
          >
            {({ id, describedById, invalid }) => (
              <Input
                id={id}
                type="password"
                autoComplete="new-password"
                placeholder={t('signUp.passwordPlaceholder', { count: PASSWORD_MIN_LENGTH })}
                aria-describedby={describedById}
                invalid={invalid}
                {...register('password')}
              />
            )}
          </Field>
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
        </FieldGroup>

        {isCompany ? (
          <FieldGroup>
            <Field label={t('auth.companyName')} error={errors.companyName?.message}>
              {({ id, describedById, invalid }) => (
                <Input
                  id={id}
                  autoComplete="organization"
                  aria-describedby={describedById}
                  invalid={invalid}
                  {...register('companyName')}
                />
              )}
            </Field>
            <Controller
              control={control}
              name="slug"
              render={({ field }) => (
                <Field
                  label={t('auth.workspaceUrl')}
                  hint={t('signUp.careersAddress', {
                    address: `${WORKSPACE_HOST}/${slugify(field.value) || t('auth.slugPlaceholder')}`,
                  })}
                  error={errors.slug?.message}
                >
                  {({ id, describedById, invalid }) => (
                    <Input
                      {...field}
                      id={id}
                      maxLength={SLUG_MAX_LENGTH}
                      autoCapitalize="none"
                      placeholder={t('auth.slugPlaceholder')}
                      aria-describedby={describedById}
                      invalid={invalid}
                      onChange={(event) => field.onChange(slugifyWhileTyping(event.target.value))}
                    />
                  )}
                </Field>
              )}
            />
          </FieldGroup>
        ) : (
          <div>
            <Checkbox
              aria-invalid={errors.acceptedConsent ? true : undefined}
              aria-describedby={errors.acceptedConsent ? CONSENT_ERROR_ID : undefined}
              label={<span className="block text-sm/6">{t('signUp.consent')}</span>}
              {...register('acceptedConsent')}
            />
            {errors.acceptedConsent && (
              <p id={CONSENT_ERROR_ID} className="ml-8.5 mt-1 text-sm font-semibold text-danger">
                {errors.acceptedConsent.message}
              </p>
            )}
          </div>
        )}

        <Button type="submit" disabled={formState.isSubmitting}>
          {t(`signUp.${audience}.submit`)}
        </Button>
      </form>

      <p>
        {t(`signUp.${audience}.haveAccount`)}{' '}
        <Link to={AUTH_PATHS[audience].login} state={location.state} className={textLinkClasses}>
          {t(`signUp.${audience}.signIn`)}
        </Link>
      </p>
    </AuthLayout>
  );
}
