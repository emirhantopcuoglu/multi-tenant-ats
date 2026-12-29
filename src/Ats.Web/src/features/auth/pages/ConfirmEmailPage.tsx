import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { Button, buttonClasses, textLinkClasses } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { AUTH_PATHS } from '../audience';
import { confirmEmail, resendEmailConfirmation } from '../authApi';
import { AuthLayout } from '../components/AuthLayout';
import { AuthMessage } from '../components/AuthMessage';
import { EmailForm } from '../components/EmailForm';

const INVALID_LINK_CODE = 'auth.invalid_email_confirmation_token';

/* Confirms on mount: clicking the link is the confirmation. No auth guard; nobody can sign in yet. */
export function ConfirmEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const userId = searchParams.get('userId') ?? '';
  const token = searchParams.get('token') ?? '';
  const hasLink = userId.length > 0 && token.length > 0;

  const [isNewLinkSent, setIsNewLinkSent] = useState(false);
  const confirm = useMutation({ mutationFn: () => confirmEmail(userId, token) });

  /* StrictMode runs effects twice in dev; the ref keeps it to one request. */
  const attempted = useRef(false);
  useEffect(() => {
    if (attempted.current || !hasLink) return;
    attempted.current = true;
    confirm.mutate();
    // Runs once per mount; confirm.mutate is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLink]);

  const slogan = t('emailConfirmation.slogan');

  if (confirm.isSuccess) {
    return (
      <AuthMessage
        audience="company"
        slogan={slogan}
        title={t('emailConfirmation.company.doneTitle')}
        text={t('emailConfirmation.company.doneText')}
      >
        <Link to={AUTH_PATHS.company.login} className={buttonClasses()}>
          {t('auth.signInBtn')}
        </Link>
      </AuthMessage>
    );
  }

  if (isNewLinkSent) {
    // "If there is an account" for every address, so it can't reveal who has one.
    return (
      <AuthMessage
        audience="company"
        slogan={slogan}
        title={t('emailConfirmation.pendingTitle')}
        text={t('emailConfirmation.newLinkText')}
      >
        <Link to={AUTH_PATHS.company.login} className={buttonClasses()}>
          {t('accountLink.backToSignIn')}
        </Link>
      </AuthMessage>
    );
  }

  if (!hasLink || (confirm.isError && toApiError(confirm.error).code === INVALID_LINK_CODE)) {
    return (
      <AuthLayout
        pitch={{ slogan }}
        title={t('accountLink.invalidTitle')}
        subtitle={t('emailConfirmation.company.invalidText')}
      >
        <EmailForm
          audience="company"
          onSend={async (email) => {
            await resendEmailConfirmation(email);
            setIsNewLinkSent(true);
          }}
        />
        <Link to={AUTH_PATHS.company.login} className={`${textLinkClasses} justify-self-start`}>
          {t('accountLink.backToSignIn')}
        </Link>
      </AuthLayout>
    );
  }

  if (confirm.isError) {
    return (
      <AuthMessage
        audience="company"
        slogan={slogan}
        title={t('emailConfirmation.failed')}
        text={t('authError.tryLater.company')}
      >
        <Button onClick={() => confirm.mutate()}>{t('accountLink.retry')}</Button>
      </AuthMessage>
    );
  }

  return <AuthMessage audience="company" slogan={slogan} title={t('emailConfirmation.checking')} />;
}
