import { useTranslation } from 'react-i18next';
import { Notice } from '@/components/ui';
import { useAuth } from '@/app/auth/auth-context';
import { ResendVerificationButton } from './ResendVerificationButton';

/* Renders nothing once verified. A banner, not a block: unverified accounts can do everything but apply,
   including fixing a mistyped address. */
export function EmailVerificationBanner() {
  const { t } = useTranslation();
  const { user } = useAuth();

  if (user?.kind !== 'candidate' || user.isEmailVerified) return null;

  return (
    <Notice
      isFlush
      tone="warning"
      title={t('candidatePortal.verifyEmail.bannerTitle')}
      action={<ResendVerificationButton email={user.email} size="sm" />}
    >
      {t('candidatePortal.verifyEmail.bannerBody', { email: user.email })}
    </Notice>
  );
}
