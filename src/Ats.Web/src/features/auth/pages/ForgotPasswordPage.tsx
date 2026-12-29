import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses, textLinkClasses } from '@/components/ui';
import { AUTH_PATHS, type Audience } from '../audience';
import { AudienceSwitch } from '../components/AudienceSwitch';
import { AuthLayout } from '../components/AuthLayout';
import { AuthMessage } from '../components/AuthMessage';
import { EmailForm } from '../components/EmailForm';
import { requestPasswordReset } from '../passwordResetApi';

export function ForgotPasswordPage({ audience }: { audience: Audience }) {
  const { t } = useTranslation();
  const [isSent, setIsSent] = useState(false);

  if (isSent) {
    // "If there is an account" for every address, so it can't reveal who has one.
    return (
      <AuthMessage
        audience={audience}
        slogan={t('passwordReset.slogan')}
        title={t(`passwordReset.${audience}.sentTitle`)}
        text={t('passwordReset.sentText')}
      >
        <Link to={AUTH_PATHS[audience].login} className={buttonClasses()}>
          {t('accountLink.backToSignIn')}
        </Link>
      </AuthMessage>
    );
  }

  return (
    <AuthLayout
      audience={audience}
      pitch={{ slogan: t('passwordReset.slogan') }}
      title={t('passwordReset.title')}
      subtitle={t('passwordReset.text')}
    >
      <AudienceSwitch active={audience} variant="forgotPassword" />
      <EmailForm
        audience={audience}
        onSend={async (email) => {
          await requestPasswordReset(audience, email);
          setIsSent(true);
        }}
      />
      <Link to={AUTH_PATHS[audience].login} className={`${textLinkClasses} justify-self-start`}>
        {t('accountLink.backToSignIn')}
      </Link>
    </AuthLayout>
  );
}
