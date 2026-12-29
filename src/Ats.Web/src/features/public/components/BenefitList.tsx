import { useTranslation } from 'react-i18next';
import { BENEFIT_ICONS } from '@/lib/benefits';
import type { Benefit } from '@/types/enums';

/* Nothing at all when the company picked none. A benefit this build doesn't know is skipped. */
export function BenefitList({ benefits, title }: { benefits: Benefit[]; title: string }) {
  const { t } = useTranslation();
  const known = benefits.filter((benefit) => BENEFIT_ICONS[benefit] !== undefined);
  if (known.length === 0) return null;

  return (
    <section aria-labelledby="benefits-heading">
      <h2 id="benefits-heading" className="text-xl font-extrabold tracking-tight">
        {title}
      </h2>
      <ul className="mt-2.5 flex flex-wrap gap-2">
        {known.map((benefit) => (
          <li key={benefit} className="rounded-[5px] border border-border px-2.5 py-1">
            {t(`benefit.${benefit}`)}
          </li>
        ))}
      </ul>
    </section>
  );
}
