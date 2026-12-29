import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Notice } from '@/components/ui';
import { toApiError } from '@/lib/problemDetails';
import { AUTH_PATHS } from '@/features/auth/audience';
import { AuthMessage } from '@/features/auth/components/AuthMessage';
import { useConfirmCandidateEmailChange } from '../useCandidateProfile';

/* Trying the same link again can't help with these. */
const DEAD_ENDS = {
  'candidate_profile.invalid_email_change_token': 'invalid',
  'candidate_profile.email_already_registered': 'emailTaken',
} as const;

/* Anonymous. Confirmed by a button, not on mount: mail scanners open links and would otherwise
   spend the single-use token. */
export function ConfirmEmailChangePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const confirm = useConfirmCandidateEmailChange();
  const token = searchParams.get('token');
  const slogan = t('emailConfirmation.slogan');

  if (confirm.isSuccess) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={slogan}
        title={t('confirmEmailChange.doneTitle')}
        text={t('confirmEmailChange.doneText')}
      >
        <Link to={AUTH_PATHS.candidate.login} replace className={buttonClasses()}>
          {t('auth.signInBtn')}
        </Link>
      </AuthMessage>
    );
  }

  const errorCode = confirm.isError ? toApiError(confirm.error).code : undefined;
  const deadEnd = token ? DEAD_ENDS[errorCode as keyof typeof DEAD_ENDS] : 'invalid';

  if (!token || deadEnd) {
    return (
      <AuthMessage
        audience="candidate"
        slogan={slogan}
        title={deadEnd === 'emailTaken' ? t('confirmEmailChange.emailTakenTitle') : t('accountLink.invalidTitle')}
        text={t(`confirmEmailChange.${deadEnd}Text`)}
      >
        <Link to="/candidate/settings/security" className={buttonClasses()}>
          {t('confirmEmailChange.goToSettings')}
        </Link>
      </AuthMessage>
    );
  }

  return (
    <AuthMessage
      audience="candidate"
      slogan={slogan}
      title={t('confirmEmailChange.title')}
      text={t('confirmEmailChange.text')}
      notice={
        confirm.isError && (
          <Notice tone="danger" role="alert" title={t('confirmEmailChange.failed')}>
            {t('authError.tryLater.candidate')}
          </Notice>
        )
      }
    >
      <Button disabled={confirm.isPending} onClick={() => confirm.mutate(token)}>
        {t('confirmEmailChange.confirm')}
      </Button>
    </AuthMessage>
  );
}
