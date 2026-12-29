import { useMutation } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Notice } from '@/components/ui';
import { AUTH_PATHS } from '../audience';
import { resendEmailConfirmation } from '../authApi';
import { AuthMessage } from '../components/AuthMessage';

/* Shown right after a company signs up, before the link is opened. */
export function RegistrationPendingPage({ email }: { email: string }) {
  const { t } = useTranslation();
  const resend = useMutation({ mutationFn: () => resendEmailConfirmation(email) });

  return (
    <AuthMessage
      audience="company"
      slogan={t('emailConfirmation.slogan')}
      title={t('emailConfirmation.pendingTitle')}
      text={t('emailConfirmation.pendingText', { email })}
      notice={
        <>
          {resend.isSuccess && <Notice tone="success" role="status" title={t('signIn.linkSent')} />}
          {resend.isError && (
            <Notice tone="danger" role="alert" title={t('accountLink.sendFailed')}>
              {t('authError.tryLater.company')}
            </Notice>
          )}
        </>
      }
    >
      <Button variant="secondary" onClick={() => resend.mutate()} disabled={resend.isPending}>
        {t('signIn.resend')}
      </Button>
      <Link to={AUTH_PATHS.company.login} className={buttonClasses('ghost')}>
        {t('accountLink.backToSignIn')}
      </Link>
    </AuthMessage>
  );
}
