import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Notice, useToast } from '@/components/ui';
import { AuthMessage } from '@/features/auth/components/AuthMessage';
import { useAuth } from '@/app/auth/auth-context';
import { useReactivateCandidateAccount } from '../useCandidateAccount';

/* Freezing keeps the session valid, so reactivating is one call. */
export function CandidateReactivatePage() {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const reactivate = useReactivateCandidateAccount();

  if (user?.kind === 'candidate' && user.status !== 'Frozen') {
    return <Navigate to="/candidate/settings" replace />;
  }

  return (
    <AuthMessage
      audience="candidate"
      slogan={t('accountStatus.slogan')}
      title={t('reactivateAccount.title')}
      text={t('reactivateAccount.text')}
      notice={
        reactivate.isError && (
          <Notice tone="danger" role="alert" title={t('reactivateAccount.failed')}>
            {t('authError.tryLater.candidate')}
          </Notice>
        )
      }
    >
      <Button
        disabled={reactivate.isPending}
        onClick={() =>
          reactivate.mutate(undefined, {
            onSuccess: () => {
              toast({ title: t('reactivateAccount.done'), tone: 'success' });
              navigate('/candidate/settings', { replace: true });
            },
          })
        }
      >
        {t('reactivateAccount.confirm')}
      </Button>
      <Button variant="ghost" onClick={() => void logout()}>
        {t('common.signOut')}
      </Button>
    </AuthMessage>
  );
}
