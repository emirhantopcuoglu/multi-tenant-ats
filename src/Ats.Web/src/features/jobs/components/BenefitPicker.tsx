import type { UseFormRegister } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { BENEFIT_GROUPS, BENEFIT_ICONS } from '@/lib/jobBenefits';
import type { JobFormValues } from '../jobFormSchema';

/* Real checkboxes under the chips, so Tab and Space work and screen readers announce the state. */
export function BenefitPicker({ register }: { register: UseFormRegister<JobFormValues> }) {
  const { t } = useTranslation();

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-text">{t('jobForm.benefits')}</legend>
      <p className="text-xs text-text-muted">{t('jobForm.benefitsHint')}</p>
      {BENEFIT_GROUPS.map((group) => (
        <div key={group.key} className="space-y-1.5">
          <p className="text-xs font-medium text-text-muted">{t(`jobBenefitGroup.${group.key}`)}</p>
          <div className="flex flex-wrap gap-2">
            {group.benefits.map((benefit) => {
              const Icon = BENEFIT_ICONS[benefit];
              return (
                <label key={benefit} className="cursor-pointer">
                  <input type="checkbox" value={benefit} className="peer sr-only" {...register('benefits')} />
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-bg px-3 py-1.5 text-sm text-text-muted transition-colors hover:text-text peer-checked:border-accent peer-checked:bg-accent-subtle peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                    <Icon size={16} aria-hidden="true" />
                    {t(`jobBenefit.${benefit}`)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
