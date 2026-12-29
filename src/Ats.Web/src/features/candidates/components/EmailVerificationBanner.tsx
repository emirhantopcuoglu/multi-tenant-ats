import { useTranslation } from 'react-i18next';
import { Button, Notice, useToast } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { useResendCandidateVerification } from '../useCandidateEmailVerification';

/* Renders nothing once verified. A banner, not a block: unverified accounts can do everything but apply,
   including fixing a mistyped address. */
export function EmailVerificationBanner() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const resend = useResendCandidateVerification();

  if (user?.kind !== 'candidate' || user.isEmailVerified) return null;

  const handleResend = () => {
    resend.mutate(undefined, {
      onSuccess: () =>
        toast({ title: t('candidatePortal.verifyEmail.resent', { email: user.email }), tone: 'success' }),
      onError: () => toast({ title: t('candidatePortal.verifyEmail.resendError'), tone: 'danger' }),
    });
  };

  return (
    <Notice
      tone="warning"
      title={t('candidatePortal.verifyEmail.bannerTitle')}
      action={
        <Button size="sm" onClick={handleResend} disabled={resend.isPending}>
          {t('candidatePortal.verifyEmail.resend')}
        </Button>
      }
    >
      {t('candidatePortal.verifyEmail.bannerBody', { email: user.email })}
    </Notice>
  );
}
