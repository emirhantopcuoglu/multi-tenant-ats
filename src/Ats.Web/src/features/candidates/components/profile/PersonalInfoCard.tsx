import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge, Button } from '@/components/ui';
import type { CandidateProfile } from '../../candidateProfileApi';
import { composePhoneValue, parsePhoneValue } from '../../phoneFormat';
import { PersonalInfoDialog } from './PersonalInfoDialog';
import { ProfileSection } from './ProfileSection';

/* Built from the parts so the date isn't shifted a day by the time zone, as new Date("yyyy-MM-dd") would be. */
function localDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function PersonalInfoCard({ profile }: { profile: CandidateProfile }) {
  const { t, i18n } = useTranslation();
  const [isEditing, setIsEditing] = useState(false);

  const phone = profile.phoneNumber ? parsePhoneValue(profile.phoneNumber) : null;
  const birthDate = profile.birthDate
    ? new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long' }).format(localDate(profile.birthDate))
    : null;

  return (
    <ProfileSection
      icon={UserRound}
      title={t('candidateProfile.personal.heading')}
      action={
        <Button
          variant="secondary"
          leadingIcon={<Pencil size={14} aria-hidden="true" />}
          onClick={() => setIsEditing(true)}
        >
          {t('candidateProfile.edit')}
        </Button>
      }
    >
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        <InfoItem label={t('candidateProfile.personal.fullName')}>
          {profile.firstName} {profile.lastName}
        </InfoItem>
        <InfoItem label={t('candidateProfile.personal.email')}>
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate">{profile.email}</span>
            <Link to="/candidate/settings/security" className="shrink-0 text-xs text-accent hover:underline">
              {t('candidateProfile.personal.changeEmail')}
            </Link>
          </span>
        </InfoItem>
        <InfoItem label={t('candidateProfile.personal.phone')}>
          {phone && composePhoneValue(phone.country, phone.nationalDigits)}
        </InfoItem>
        <InfoItem label={t('candidateProfile.personal.birthDate')}>{birthDate}</InfoItem>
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

      <PersonalInfoDialog profile={profile} open={isEditing} onOpenChange={setIsEditing} />
    </ProfileSection>
  );
}

/* Empty values read "Not added" instead of leaving a gap. */
function InfoItem({ label, children }: { label: string; children: ReactNode }) {
  const { t } = useTranslation();
  const isEmpty = children === null || children === undefined || children === false || children === '';

  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-text-muted">{label}</dt>
      <dd className={isEmpty ? 'text-sm text-text-muted' : 'text-sm text-text'}>
        {isEmpty ? t('candidateProfile.notProvided') : children}
      </dd>
    </div>
  );
}
