import { useTranslation } from 'react-i18next';
import { BENEFIT_ICONS } from '@/lib/jobBenefits';
import type { JobBenefit } from '@/types/enums';

/* Nothing at all when the company picked none. A benefit this build doesn't know is skipped. */
export function JobBenefits({ benefits }: { benefits: JobBenefit[] }) {
  const { t } = useTranslation();
  const known = benefits.filter((benefit) => BENEFIT_ICONS[benefit] !== undefined);
  if (known.length === 0) return null;

  return (
    <section className="space-y-3" aria-labelledby="benefits-heading">
      <h2 id="benefits-heading" className="text-lg font-semibold tracking-tight">
        {t('public.detail.benefits')}
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {known.map((benefit) => {
          const Icon = BENEFIT_ICONS[benefit];
          return (
            <li
              key={benefit}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-text"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent">
                <Icon size={16} aria-hidden="true" />
              </span>
              {t(`jobBenefit.${benefit}`)}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
