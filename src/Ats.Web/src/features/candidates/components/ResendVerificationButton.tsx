import { useTranslation } from 'react-i18next';
import { Button, useToast, type ButtonSize } from '@/components/ui';
import { useResendCandidateVerification } from '../useCandidateEmailVerification';

export function ResendVerificationButton({ email, size }: { email: string; size?: ButtonSize }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const resend = useResendCandidateVerification();

  const handleResend = () => {
    resend.mutate(undefined, {
      onSuccess: () => toast({ title: t('candidatePortal.verifyEmail.resent', { email }), tone: 'success' }),
      onError: () => toast({ title: t('candidatePortal.verifyEmail.resendError'), tone: 'danger' }),
    });
  };

  return (
    <Button size={size} onClick={handleResend} disabled={resend.isPending}>
      {t('candidatePortal.verifyEmail.resend')}
    </Button>
  );
}
