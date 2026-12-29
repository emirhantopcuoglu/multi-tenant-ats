import { useTranslation } from 'react-i18next';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { formatDayAndTime } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';

/* When it is, and under it the type and the interviewers. */
export function InterviewLines({ interview }: { interview: InterviewListItem }) {
  const { t, i18n } = useTranslation();
  const users = useUserLookup();
  const names = interview.interviewerUserIds.flatMap((id) => users.get(id) ?? []).map(fullName);

  return (
    <div className="min-w-0">
      <p className="font-bold">{formatDayAndTime(interview.scheduledAtUtc, i18n.language)}</p>
      <p className="wrap-break-word text-text-muted">
        {t(`interviewType.${interview.type}`)}
        {names.length > 0 && `. ${names.join(', ')}`}
      </p>
    </div>
  );
}
