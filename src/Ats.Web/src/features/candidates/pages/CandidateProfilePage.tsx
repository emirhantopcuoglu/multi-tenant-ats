import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, EmptyState, Skeleton } from '@/components/ui';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import type { CandidateProfile } from '../candidateProfileApi';
import { CandidateCvCard } from '../components/CandidateCvCard';
import { CoverLetterCard } from '../components/profile/CoverLetterCard';
import { PersonalInfoCard } from '../components/profile/PersonalInfoCard';
import { ProfileColumns } from '../components/profile/ProfileColumns';
import { CertificateCard } from '../components/profile/resume/CertificateCard';
import { EducationCard } from '../components/profile/resume/EducationCard';
import { ExperienceCard } from '../components/profile/resume/ExperienceCard';
import { useCandidateProfile } from '../useCandidateProfile';

export function CandidateProfilePage() {
  const { t } = useTranslation();
  const query = useCandidateProfile();

  if (query.data) return <ProfileView profile={query.data} />;

  return (
    <PublicLayout title={t('candidateProfile.title')}>
      {query.isLoading ? (
        <div aria-busy="true" aria-label={t('common.loading')} className="space-y-6">
          <Skeleton className="h-20 w-full md:w-3/5" />
          <Skeleton className="h-40 w-full md:w-3/5" />
        </div>
      ) : (
        <EmptyState
          title={t('candidateProfile.loadError')}
          action={<Button onClick={() => void query.refetch()}>{t('candidatePortal.retry')}</Button>}
        />
      )}
    </PublicLayout>
  );
}

function ProfileView({ profile }: { profile: CandidateProfile }) {
  const { t } = useTranslation();

  return (
    <PublicLayout title={`${profile.firstName} ${profile.lastName}`} isFlush>
      <ProfileColumns
        side={
          <>
            <PersonalInfoCard profile={profile} />
            <div className="pt-5 md:pt-6.5">
              <Link to="/candidate/settings" className={buttonClasses('secondary')}>
                {t('candidateSettings.title')}
              </Link>
            </div>
          </>
        }
      >
        <CandidateCvCard cv={profile.cv} />
        <ExperienceCard experiences={profile.experiences} />
        <EducationCard educations={profile.educations} />
        <CertificateCard certificates={profile.certificates} />
        <CoverLetterCard coverLetter={profile.coverLetter} />
      </ProfileColumns>
    </PublicLayout>
  );
}
