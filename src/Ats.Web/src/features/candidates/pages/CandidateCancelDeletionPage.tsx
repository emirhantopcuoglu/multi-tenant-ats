import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, Notice, useToast } from '@/components/ui';
import { AuthMessage } from '@/features/auth/components/AuthMessage';
import { useAuth } from '@/app/auth/auth-context';
import { useCancelCandidateAccountDeletion } from '../useCandidateAccount';

/* Signing in does not cancel the deletion by itself; the candidate has to choose it here. */
export function CandidateCancelDeletionPage() {
  const { t, i18n } = useTranslation();
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const cancelDeletion = useCancelCandidateAccountDeletion();
  const [openedAtMs] = useState(Date.now);

  if (user?.kind !== 'candidate' || user.status !== 'PendingDeletion' || !user.deletionDueAtUtc) {
    return <Navigate to="/candidate/settings" replace />;
  }

  const dueAt = new Date(user.deletionDueAtUtc);
  // The nightly job erases the account some hours later, and the API refuses a cancel by then.
  if (dueAt.getTime() <= openedAtMs) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={t('accountStatus.slogan')}
        title={t('cancelAccountDeletion.inProgressTitle')}
        text={t('cancelAccountDeletion.inProgressText')}
      >
        <Button variant="secondary" onClick={() => void logout()}>
          {t('common.signOut')}
        </Button>
      </AuthMessage>
    );
  }

  const dueDate = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(dueAt);

  return (
    <AuthMessage
      audience="candidate"
      slogan={t('accountStatus.slogan')}
      title={t('cancelAccountDeletion.title')}
      text={t('cancelAccountDeletion.text', { date: dueDate })}
      notice={
        cancelDeletion.isError && (
          <Notice tone="danger" role="alert" title={t('cancelAccountDeletion.failed')}>
            {t('authError.tryLater.candidate')}
          </Notice>
        )
      }
    >
      <Button
        disabled={cancelDeletion.isPending}
        onClick={() =>
          cancelDeletion.mutate(undefined, {
            onSuccess: () => {
              toast({ title: t('cancelAccountDeletion.done'), tone: 'success' });
              navigate('/candidate/settings', { replace: true });
            },
          })
        }
      >
        {t('cancelAccountDeletion.confirm')}
      </Button>
      <Button variant="ghost" onClick={() => void logout()}>
        {t('common.signOut')}
      </Button>
    </AuthMessage>
  );
}
