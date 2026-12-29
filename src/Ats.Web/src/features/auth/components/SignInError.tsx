import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button, Notice, useToast } from '@/components/ui';
import { resendEmailConfirmation } from '../authApi';
import type { Audience } from './AudienceSwitch';

export type SignInFailure = 'wrongCredentials' | 'emailNotConfirmed' | 'other';

interface SignInErrorProps {
  audience: Audience;
  reason: SignInFailure;
  email: string;
}

export function SignInError({ audience, reason, email }: SignInErrorProps) {
  const { t } = useTranslation();

  if (reason === 'emailNotConfirmed') return <EmailNotConfirmed email={email} />;

  // The reminder is the same for everyone: saying that the account is on the other side would tell
  // strangers which addresses have one.
  return (
    <Notice
      tone="danger"
      role="alert"
      title={reason === 'wrongCredentials' ? t('signIn.wrongCredentials') : t('signIn.failed')}
    >
      {reason === 'wrongCredentials' ? t(`signIn.${audience}.otherSideHint`) : t(`signIn.${audience}.tryLater`)}
    </Notice>
  );
}

/* The server only says this after a correct password, so offering a new link gives nothing away. */
function EmailNotConfirmed({ email }: { email: string }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const resend = useMutation({
    mutationFn: () => resendEmailConfirmation(email),
    onError: () => toast({ title: t('auth.confirmEmail.resendError'), tone: 'danger' }),
  });

  if (resend.isSuccess) {
    return (
      <Notice tone="success" role="status" title={t('signIn.linkSent')}>
        {t('signIn.linkSentHint', { email })}
      </Notice>
    );
  }

  return (
    <Notice
      tone="warning"
      role="alert"
      title={t('signIn.emailNotConfirmed')}
      action={
        <Button size="sm" onClick={() => resend.mutate()} disabled={resend.isPending}>
          {t('signIn.resend')}
        </Button>
      }
    >
      {t('signIn.emailNotConfirmedHint')}
    </Notice>
  );
}
