import { useTranslation } from 'react-i18next';
import { Status } from '@/components/ui';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { recommendationTone } from '@/lib/statusColors';
import type { InterviewFeedbackItem } from '@/types/interview';

const MAX_RATING = 5;

export function FeedbackList({ items }: { items: InterviewFeedbackItem[] }) {
  const { t } = useTranslation();
  const users = useUserLookup();

  return (
    <ul className="mt-3 divide-y divide-border border-t border-border">
      {items.map((item) => {
        const author = users.get(item.interviewerUserId);
        return (
          <li key={item.id} className="flex items-start justify-between gap-5 py-3.5 last:pb-0">
            <div className="min-w-0">
              <p className="wrap-break-word font-bold">
                {author ? fullName(author) : t('interviews.feedback.unknownInterviewer')}
              </p>
              {item.comments && (
                <p className="whitespace-pre-wrap wrap-break-word text-text-muted">{item.comments}</p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="font-bold">
                {item.rating} / {MAX_RATING}
              </p>
              <Status tone={recommendationTone[item.recommendation]}>{t(`recommendation.${item.recommendation}`)}</Status>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
