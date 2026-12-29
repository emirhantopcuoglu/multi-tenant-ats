import type { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { BENEFIT_GROUPS } from '@/lib/benefits';

interface BenefitPickerProps {
  /* register('benefits') from the parent form; every checkbox shares it, so the field is an array. */
  registration: UseFormRegisterReturn;
  /* For screen readers; the page shows its own heading. */
  label: string;
}

/* Real checkboxes under the chips, so Tab and Space work and screen readers announce the state. */
export function BenefitPicker({ registration, label }: BenefitPickerProps) {
  const { t } = useTranslation();

  return (
    <fieldset className="space-y-4">
      <legend className="sr-only">{label}</legend>
      {BENEFIT_GROUPS.map((group) => (
        <div key={group.key} className="space-y-1.5">
          <p className="text-sm font-semibold text-text-muted">{t(`benefitGroup.${group.key}`)}</p>
          <div className="flex flex-wrap gap-2">
            {group.benefits.map((benefit) => (
              <label key={benefit} className="cursor-pointer">
                <input type="checkbox" value={benefit} className="peer sr-only" {...registration} />
                {/* A thicker edge, not bold text: bold would push the chips after it around. */}
                <span className="inline-flex min-h-9 items-center rounded-[5px] border border-field px-3 transition-colors hover:bg-accent-subtle peer-checked:border-accent peer-checked:bg-accent-subtle peer-checked:shadow-[inset_0_0_0_1px_var(--accent)] peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg max-md:min-h-11">
                  {t(`benefit.${benefit}`)}
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
