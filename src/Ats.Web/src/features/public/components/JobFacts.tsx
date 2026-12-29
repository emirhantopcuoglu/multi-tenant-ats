import { useTranslation } from 'react-i18next';
import type { MarketplaceJob } from '@/types/marketplace';

type JobFactsProps = Pick<MarketplaceJob, 'city' | 'workArrangement' | 'employmentType' | 'experienceLevel'>;

/* "Kocaeli, ofisten, tam zamanlı" and "Deneyim: orta seviye" on two lines. */
export function JobFacts({ city, workArrangement, employmentType, experienceLevel }: JobFactsProps) {
  const { t, i18n } = useTranslation();
  // The labels start with a capital for selects; here they are in the middle of a line.
  const inline = (label: string) => label.toLocaleLowerCase(i18n.language);

  return (
    <>
      <span className="block">
        {city}, {inline(t(`workArrangement.${workArrangement}`))}, {inline(t(`employmentType.${employmentType}`))}
      </span>
      <span className="block">
        {t('public.experience', { level: inline(t(`experienceLevel.${experienceLevel}`)) })}
      </span>
    </>
  );
}
