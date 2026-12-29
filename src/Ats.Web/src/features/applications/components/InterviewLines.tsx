import { useTranslation } from 'react-i18next';
import { useInterviewerNames } from '@/features/interviews/useInterviewerNames';
import { formatDayAndTime } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';

/* When it is, and under it the type and the interviewers. */
export function InterviewLines({ interview }: { interview: InterviewListItem }) {
  const { t, i18n } = useTranslation();
  const names = useInterviewerNames()(interview.interviewerUserIds);

  return (
    <div className="min-w-0">
      <p className="font-bold">{formatDayAndTime(interview.scheduledAtUtc, i18n.language)}</p>
      <p className="wrap-break-word text-text-muted">
        {t(`interviewType.${interview.type}`)}
        {names && `. ${names}`}
      </p>
    </div>
  );
}
