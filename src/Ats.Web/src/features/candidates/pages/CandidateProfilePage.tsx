import { useTranslation } from 'react-i18next';
import { Card, Skeleton } from '@/components/ui';
import { PublicLayout } from '@/features/public/components/PublicLayout';
import { useCandidateProfile } from '../useCandidateProfile';
import { CandidateCvCard } from '../components/CandidateCvCard';
import { CoverLetterCard } from '../components/profile/CoverLetterCard';
import { PersonalInfoCard } from '../components/profile/PersonalInfoCard';
import { CertificateCard } from '../components/profile/resume/CertificateCard';
import { EducationCard } from '../components/profile/resume/EducationCard';
import { ExperienceCard } from '../components/profile/resume/ExperienceCard';

export function CandidateProfilePage() {
  const { t } = useTranslation();
  const profileQuery = useCandidateProfile();

  return (
    <PublicLayout>
      <div className="mb-6 space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t('candidateProfile.title')}</h1>
        <p className="text-sm text-text-muted">{t('candidateProfile.subtitle')}</p>
      </div>

      {profileQuery.isLoading ? (
        <Card className="space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </Card>
      ) : profileQuery.isError || !profileQuery.data ? (
        <Card>
          <p className="text-sm text-text-muted">{t('candidateProfile.loadError')}</p>
        </Card>
      ) : (
        <div className="space-y-5">
          <PersonalInfoCard profile={profileQuery.data} />
          <ExperienceCard experiences={profileQuery.data.experiences} />
          <EducationCard educations={profileQuery.data.educations} />
          <CertificateCard certificates={profileQuery.data.certificates} />
          <CandidateCvCard cv={profileQuery.data.cv} />
          <CoverLetterCard coverLetter={profileQuery.data.coverLetter} />
        </div>
      )}
    </PublicLayout>
  );
}
