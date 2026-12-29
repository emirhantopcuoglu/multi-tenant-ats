import { useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { AuthMessage } from '@/features/auth/components/AuthMessage';
import { useVerifyCandidateEmail } from '../useCandidateEmailVerification';

const INVALID_LINK_CODE = 'candidate_email_verification.invalid_token';

/* Verifies on mount: clicking the link is the confirmation. No auth guard; it may be opened on
   another device. */
export function CandidateVerifyEmailPage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const verify = useVerifyCandidateEmail();

  /* StrictMode runs effects twice in dev, and the token is single-use, so guard with a ref. */
  const attempted = useRef(false);
  useEffect(() => {
    if (attempted.current || token.length === 0) return;
    attempted.current = true;
    verify.mutate(token);
    // Runs once per mount; verify.mutate is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const slogan = t('emailConfirmation.slogan');

  if (verify.isSuccess) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={slogan}
        title={t('emailConfirmation.candidate.doneTitle')}
        text={t('emailConfirmation.candidate.doneText')}
      >
        <Link to="/" className={buttonClasses()}>
          {t('emailConfirmation.candidate.browseJobs')}
        </Link>
      </AuthMessage>
    );
  }

  if (token.length === 0 || (verify.isError && toApiError(verify.error).code === INVALID_LINK_CODE)) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={slogan}
        title={t('accountLink.invalidTitle')}
        text={t('emailConfirmation.candidate.invalidText')}
      >
        {/* The banner there sends a new link. */}
        <Link to="/candidate/applications" className={buttonClasses()}>
          {t('candidatePortal.verifyEmail.goToApplications')}
        </Link>
      </AuthMessage>
    );
  }

  if (verify.isError) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={slogan}
        title={t('emailConfirmation.failed')}
        text={t('authError.tryLater.candidate')}
      >
        <Button onClick={() => verify.mutate(token)}>{t('accountLink.retry')}</Button>
      </AuthMessage>
    );
  }

  return <AuthMessage audience="candidate" slogan={slogan} title={t('emailConfirmation.checking')} />;
}
