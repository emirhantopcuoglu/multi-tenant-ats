import type { ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PanelPage } from '@/components/layout/PanelPage';
import { Button, buttonClasses, EmptyState, Skeleton } from '@/components/ui';
import { EntryRow } from '@/features/candidates/components/profile/EntryRow';
import { InfoRow } from '@/features/candidates/components/profile/InfoRow';
import { ProfileColumns } from '@/features/candidates/components/profile/ProfileColumns';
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
  const { data: profile, isLoading, error, refetch } = useApplicationCandidateProfile(applicationId);

  return (
    <PanelPage
      back={{ to: `/applications/${applicationId}`, label: t('applicationProfile.back') }}
      title={profile ? `${profile.firstName} ${profile.lastName}` : t('applicationProfile.title')}
    >
      {profile ? (
        <ProfileDetails profile={profile} />
      ) : (
        <div className="sheet-padding py-6">
          {isLoading ? (
            <div aria-busy="true" aria-label={t('common.loading')} className="space-y-6">
              <Skeleton className="h-12 w-full md:w-3/5" />
              <Skeleton className="h-24 w-full md:w-3/5" />
            </div>
          ) : (
            <ProfileUnavailable applicationId={applicationId} error={error} onRetry={() => void refetch()} />
          )}
        </div>
      )}
    </PanelPage>
  );
}

/* A 404 tells "not shared" from "no such application"; anything else can be retried. */
function ProfileUnavailable({
  applicationId,
  error,
  onRetry,
}: {
  applicationId: string;
  error: unknown;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const code = toApiError(error).code;

  if (code === 'application.profile_not_shared') {
    return (
      <EmptyState 
        title={t('applicationProfile.notShared.title')}
        description={t('applicationProfile.notShared.body')}
        action={
          <Link to={`/applications/${applicationId}`} className={buttonClasses('secondary')}>
            {t('applicationProfile.back')}
          </Link>
        }
      />
    );
  }

  if (code === 'application.not_found') return <EmptyState title={t('applicationDetail.notFound')} />;

  return (
    <EmptyState
      title={t('applicationProfile.loadError')}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      }
    />
  );
}

function ProfileDetails({ profile }: { profile: ApplicationCandidateProfile }) {
  const { t, i18n } = useTranslation();

  return (
    <ProfileColumns side={<PersonalDetails profile={profile} />}>
      <EntrySection
        title={t('candidateProfile.experiences.heading')}
        summaries={profile.experiences.map((experience) => summarizeExperience(experience, t, i18n.language))}
      />
      <EntrySection
        title={t('candidateProfile.educations.heading')}
        summaries={profile.educations.map((education) => summarizeEducation(education, t, i18n.language))}
      />
      <EntrySection
        title={t('candidateProfile.certificates.heading')}
        summaries={profile.certificates.map((certificate) => summarizeCertificate(certificate, i18n.language))}
      />
    </ProfileColumns>
  );
}

/* What the candidate left empty isn't listed. */
function PersonalDetails({ profile }: { profile: ApplicationCandidateProfile }) {
  const { t } = useTranslation();
  const details: { label: string; value: ReactNode }[] = [
    { label: t('applicationProfile.ageLabel'), value: profile.age },
    {
      label: t('candidateProfile.personal.location'),
      value: profile.city && profile.country && `${profile.city}, ${profile.country}`,
    },
    { label: t('candidateProfile.personal.drivingLicenses'), value: profile.drivingLicenses.join(', ') },
    {
      label: t('candidateProfile.personal.militaryStatus'),
      value: profile.militaryStatus && t(`militaryStatus.${profile.militaryStatus}`),
    },
  ].filter(({ value }) => Boolean(value));

  return (
    <ProfileSection title={t('candidateProfile.personal.heading')}>
      {details.length === 0 ? (
        <NothingAdded />
      ) : (
        <dl>
          {details.map(({ label, value }) => (
            <InfoRow key={label} label={label}>
              {value}
            </InfoRow>
          ))}
        </dl>
      )}
    </ProfileSection>
  );
}

/* The order comes from the server. */
function EntrySection({ title, summaries }: { title: string; summaries: EntrySummary[] }) {
  return (
    <ProfileSection title={title}>
      {summaries.length === 0 ? (
        <NothingAdded />
      ) : (
        <ul>
          {summaries.map((summary, index) => (
            <EntryRow key={index} summary={summary} />
          ))}
        </ul>
      )}
    </ProfileSection>
  );
}

function NothingAdded() {
  const { t } = useTranslation();
  return <p className="text-text-muted">{t('applicationProfile.empty')}</p>;
}
