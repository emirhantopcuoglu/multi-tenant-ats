import { useTranslation } from 'react-i18next';
import { DateAndTime } from '@/components/DateAndTime';
import { cn } from '@/lib/cn';
import type { CandidateInterest } from '../candidateApplicationsApi';

const itemClasses = 'relative ml-1.5 border-l-2 pl-5';
const squareClasses = 'absolute top-1.5 -left-[7px] h-3 w-3 rounded-[3px]';

/* The latest times on the same line as the application's history. A dashed end stands for the earlier
   ones. */
export function InterestHistory({ interest }: { interest: CandidateInterest }) {
  const { t } = useTranslation();
  const earlierCount = interest.totalCount - interest.latestAtUtc.length;

  return (
    <ol className="mt-2.5">
      {interest.latestAtUtc.map((viewedAtUtc, index) => {
        const isLastShown = index === interest.latestAtUtc.length - 1;
        return (
          <li
            key={viewedAtUtc}
            className={cn(
              itemClasses,
              !isLastShown && 'border-border pb-2.5',
              isLastShown && (earlierCount > 0 ? 'border-dashed border-border pb-2.5' : 'border-transparent'),
            )}
          >
            <span aria-hidden="true" className={cn(squareClasses, 'bg-field')} />
            <DateAndTime iso={viewedAtUtc} />
          </li>
        );
      })}
      {earlierCount > 0 && (
        <li className={cn(itemClasses, 'border-transparent text-text-muted')}>
          <span aria-hidden="true" className={cn(squareClasses, 'border-2 border-border bg-card')} />
          {t('candidatePortal.tracking.interest.earlier', { count: earlierCount })}
        </li>
      )}
    </ol>
  );
}
