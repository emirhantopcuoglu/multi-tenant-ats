import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, textLinkClasses } from '@/components/ui';
import type { CandidateProfile } from '../../candidateProfileApi';
import { composePhoneValue, parsePhoneValue } from '../../phoneFormat';
import { InfoRow } from '@/components/InfoRow';
import { PersonalInfoDialog } from './PersonalInfoDialog';
import { ColumnSection } from '@/components/layout/ColumnSection';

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

  /* An empty one offers to fill it in. Companies never see it. */
  const row = (label: string, value: ReactNode) => (
    <InfoRow label={label}>
      {value || (
        <button
          type="button"
          aria-label={t('candidateProfile.personal.addDetail', { label })}
          onClick={() => setIsEditing(true)}
          className={textLinkClasses}
        >
          {t('candidateProfile.resume.add')}
        </button>
      )}
    </InfoRow>
  );

  return (
    <ColumnSection
      title={t('candidateProfile.personal.heading')}
      action={
        <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
          {t('candidateProfile.edit')}
        </Button>
      }
    >
      <dl>
        {row(t('candidateProfile.personal.email'), profile.email)}
        {row(t('candidateProfile.personal.phone'), phone && composePhoneValue(phone.country, phone.nationalDigits))}
        {row(
          t('candidateProfile.personal.location'),
          profile.city && profile.country && `${profile.city}, ${profile.country}`,
        )}
        {row(t('candidateProfile.personal.birthDate'), birthDate)}
        {row(t('candidateProfile.personal.drivingLicenses'), profile.drivingLicenses.join(', '))}
        {row(
          t('candidateProfile.personal.militaryStatus'),
          profile.militaryStatus && t(`militaryStatus.${profile.militaryStatus}`),
        )}
      </dl>

      <PersonalInfoDialog profile={profile} open={isEditing} onOpenChange={setIsEditing} />
    </ColumnSection>
  );
}
