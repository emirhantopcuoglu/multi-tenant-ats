import { useTranslation } from 'react-i18next';
import { useRoomEntry } from '@/features/interview-room/useRoomEntry';
import { formatTime, formatUpcomingDay } from '@/lib/formatDay';
import type { CandidateInterviewSummary } from '../candidateInterviewsApi';
import { ProgressBanner } from '@/components/ProgressBanner';
import { RoomLink } from '@/features/interview-room/RoomLink';
import { RoomNote } from '@/features/interview-room/RoomNote';

interface InterviewBannerProps {
  interview: CandidateInterviewSummary;
}

export function TodayInterviewBanner({ interview }: InterviewBannerProps) {
  const { t, i18n } = useTranslation();
  const entry = useRoomEntry(interview.room, interview.status);

  return (
    <ProgressBanner
      isHighlighted
      hasLargeTitle
      kicker={entry.kind === 'open' ? t('candidatePortal.tracking.roomOpen') : t('candidatePortal.interviews.nextToday')}
      title={formatTime(interview.scheduledAtUtc, i18n.language)}
      action={<RoomLink entry={entry} isHighlighted />}
    >
      <b>{interview.jobTitle}</b>, {interview.companyName}. {t(`candidatePortal.interviewName.${interview.type}`)},{' '}
      {t('interviews.minutesShort', { count: interview.durationMinutes })}. <RoomNote entry={entry} />
    </ProgressBanner>
  );
}

export function LaterInterviewBanner({ interview }: InterviewBannerProps) {
  const { t, i18n } = useTranslation();
  const entry = useRoomEntry(interview.room, interview.status);

  return (
    <ProgressBanner title={t('candidatePortal.interviews.noneToday')} action={<RoomLink entry={entry} />}>
      {t('candidatePortal.interviews.next', {
        day: formatUpcomingDay(interview.scheduledAtUtc, i18n.language),
        time: formatTime(interview.scheduledAtUtc, i18n.language),
        job: interview.jobTitle,
        company: interview.companyName,
      })}
    </ProgressBanner>
  );
}
