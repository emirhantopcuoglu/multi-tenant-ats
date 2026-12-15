import { Link, Navigate, useParams } from 'react-router-dom';
import { Award, Briefcase, GraduationCap, UserRound, UserX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Avatar, Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { InfoItem } from '@/features/candidates/components/profile/InfoItem';
import { ProfileSection } from '@/features/candidates/components/profile/ProfileSection';
import {
  summarizeCertificate,
  summarizeEducation,
  summarizeExperience,
  type EntrySummary,
} from '@/features/candidates/resumeFormat';
import { toApiError } from '@/lib/problemDetails';
import type { ApplicationCandidateProfile } from '@/types/application';
import { useApplicationCandidateProfile } from './useApplicationDetail';

/* Wrapper so the inner view always gets an id and its hooks stay unconditional. */
export function ApplicationCandidateProfilePage() {
  const { id } = useParams();
  if (!id) return <Navigate to="/applications" replace />;
  return <CandidateProfileView applicationId={id} />;
}

function CandidateProfileView({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation();
  const profileQuery = useApplicationCandidateProfile(applicationId);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        to={`/applications/${applicationId}`}
        className="text-sm text-text-muted transition-colors hover:text-text"
      >
        ← {t('applicationProfile.back')}
      </Link>

      {profileQuery.isLoading ? (
        <Card className="space-y-4">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-24 w-full" />
        </Card>
      ) : profileQuery.isError || !profileQuery.data ? (
        <ProfileUnavailable error={profileQuery.error} onRetry={() => profileQuery.refetch()} />
      ) : (
        <ProfileDetails profile={profileQuery.data} />
      )}
    </div>
  );
}

/* A 404 tells "not shared" from "no such application"; anything else can be retried. */
function ProfileUnavailable({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation();
  const code = toApiError(error).code;

  if (code === 'application.profile_not_shared') {
    return (
      <Card>
        <EmptyState
          icon={<UserX size={28} aria-hidden="true" />}
          title={t('applicationProfile.notShared.title')}
          description={t('applicationProfile.notShared.body')}
        />
      </Card>
    );
  }

  if (code === 'application.not_found') {
    return (
      <Card>
        <p className="text-center text-sm text-text-muted">{t('applicationDetail.notFound')}</p>
      </Card>
    );
  }

  return (
    <Card className="space-y-3 text-center">
      <p className="text-sm text-text-muted">{t('applicationProfile.loadError')}</p>
      <Button variant="secondary" onClick={onRetry}>
        {t('applicationProfile.retry')}
      </Button>
    </Card>
  );
}

function ProfileDetails({ profile }: { profile: ApplicationCandidateProfile }) {
  const { t, i18n } = useTranslation();
  const fullName = `${profile.firstName} ${profile.lastName}`;

  return (
    <div className="space-y-5">
      <Card className="flex items-center gap-4">
        <Avatar name={fullName} size="lg" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-text-muted">{t('applicationProfile.title')}</p>
          <h2 className="break-words text-xl font-semibold text-text">{fullName}</h2>
        </div>
      </Card>

      <ProfileSection icon={UserRound} title={t('candidateProfile.personal.heading')}>
        <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <InfoItem label={t('applicationProfile.ageLabel')}>
            {profile.age !== null && t('applicationProfile.age', { count: profile.age })}
          </InfoItem>
          <InfoItem label={t('candidateProfile.personal.location')}>
            {profile.city && profile.country && `${profile.city}, ${profile.country}`}
          </InfoItem>
          <InfoItem label={t('candidateProfile.personal.militaryStatus')}>
            {profile.militaryStatus && t(`militaryStatus.${profile.militaryStatus}`)}
          </InfoItem>
          <InfoItem label={t('candidateProfile.personal.drivingLicenses')}>
            {profile.drivingLicenses.length > 0 && (
              <span className="flex flex-wrap gap-1.5">
                {profile.drivingLicenses.map((licenseClass) => (
                  <Badge key={licenseClass}>{licenseClass}</Badge>
                ))}
              </span>
            )}
          </InfoItem>
        </dl>
      </ProfileSection>

      <ProfileSection icon={Briefcase} title={t('candidateProfile.experiences.heading')}>
        <EntryList
          summaries={profile.experiences.map((experience) => summarizeExperience(experience, t, i18n.language))}
          emptyText={t('applicationProfile.empty.experiences')}
        />
      </ProfileSection>

      <ProfileSection icon={GraduationCap} title={t('candidateProfile.educations.heading')}>
        <EntryList
          summaries={profile.educations.map((education) => summarizeEducation(education, t, i18n.language))}
          emptyText={t('applicationProfile.empty.educations')}
        />
      </ProfileSection>

      <ProfileSection icon={Award} title={t('candidateProfile.certificates.heading')}>
        <EntryList
          summaries={profile.certificates.map((certificate) => summarizeCertificate(certificate, i18n.language))}
          emptyText={t('applicationProfile.empty.certificates')}
        />
      </ProfileSection>
    </div>
  );
}

/* Read-only rows, laid out like the candidate's own cards. The order comes from the server. */
function EntryList({ summaries, emptyText }: { summaries: EntrySummary[]; emptyText: string }) {
  if (summaries.length === 0) return <p className="text-sm text-text-muted">{emptyText}</p>;

  return (
    <ul className="divide-y divide-divider">
      {summaries.map((summary, index) => (
        <li key={index} className="py-3 first:pt-0 last:pb-0">
          <p className="break-words text-sm font-medium text-text">{summary.title}</p>
          <p className="break-words text-sm text-text-muted">{summary.subtitle}</p>
          <p className="mt-0.5 text-xs text-text-muted">{summary.meta}</p>
        </li>
      ))}
    </ul>
  );
}
