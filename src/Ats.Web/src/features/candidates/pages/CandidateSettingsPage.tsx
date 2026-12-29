import { useTranslation } from 'react-i18next';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { DeleteAccountSection } from '../components/settings/DeleteAccountSection';
import { DownloadDataSection } from '../components/settings/DownloadDataSection';
import { EmailSection } from '../components/settings/EmailSection';
import { FreezeAccountSection } from '../components/settings/FreezeAccountSection';
import { PasswordSection } from '../components/settings/PasswordSection';

export function CandidateSettingsPage() {
  const { t } = useTranslation();

  return (
    <PublicLayout title={t('candidateSettings.title')} isFlush>
      <PasswordSection />
      <EmailSection />
      <DownloadDataSection />
      <FreezeAccountSection />
      <DeleteAccountSection />
    </PublicLayout>
  );
}
