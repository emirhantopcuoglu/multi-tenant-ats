import type { TFunction } from 'i18next';
import type { ProfileCertificate, ProfileEducation, ProfileExperience } from '@/types/application';

/* Built from the parts, so the time zone can't move it into the previous month. */
export function formatMonth(isoDate: string, language: string): string {
  const [year, month] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric' }).format(new Date(year, month - 1, 1));
}

export function formatPeriod(startedOn: string, endedOn: string | null, language: string, present: string): string {
  return `${formatMonth(startedOn, language)} – ${endedOn ? formatMonth(endedOn, language) : present}`;
}

/* "January" to "December" in the given language. */
export function monthNames(language: string): string[] {
  const format = new Intl.DateTimeFormat(language, { month: 'long' });
  return Array.from({ length: 12 }, (_, index) => format.format(new Date(2000, index, 1)));
}

/* One list row. Shared by the candidate's cards and the company's view of the profile, so both read alike. */
export interface EntrySummary {
  title: string;
  subtitle: string;
  meta: string;
}

export function summarizeEducation(education: ProfileEducation, t: TFunction, language: string): EntrySummary {
  return {
    title: education.school,
    subtitle: [t(`educationLevel.${education.level}`), education.department].filter(Boolean).join(' · '),
    meta: formatPeriod(education.startedOn, education.endedOn, language, t('candidateProfile.resume.present')),
  };
}

export function summarizeExperience(experience: ProfileExperience, t: TFunction, language: string): EntrySummary {
  return {
    title: experience.position,
    subtitle: experience.company,
    meta: formatPeriod(experience.startedOn, experience.endedOn, language, t('candidateProfile.resume.present')),
  };
}

export function summarizeCertificate(certificate: ProfileCertificate, language: string): EntrySummary {
  return { title: certificate.name, subtitle: certificate.issuer, meta: formatMonth(certificate.issuedOn, language) };
}
