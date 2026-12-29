import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { buttonClasses } from '@/components/ui';
import { countdownParts, type RoomEntry } from '@/features/interview-room/roomEntry';
import { useRoomEntry } from '@/features/interview-room/useRoomEntry';
import { formatDayAndTime, formatTime } from '@/lib/formatDay';
import { stageLabel } from '@/lib/stageLabel';
import type { CandidateInterview } from '../candidateApplicationsApi';
import { ProgressBanner } from './ProgressBanner';

interface NextInterviewBannerProps {
  interview: CandidateInterview;
  /* Null while the application is still in its first stage. */
  stageName: string | null;
}

export function NextInterviewBanner({ interview, stageName }: NextInterviewBannerProps) {
  const { t, i18n } = useTranslation();
  const entry = useRoomEntry(interview.room, interview.status);
  const isOpen = entry.kind === 'open';
  const what = [
    t(`candidatePortal.interviewName.${interview.type}`),
    isOpen && formatTime(interview.scheduledAtUtc, i18n.language),
    t('interviews.minutesShort', { count: interview.durationMinutes }),
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <ProgressBanner
      isHighlighted
      kicker={
        stageName
          ? t('candidatePortal.tracking.inStage', { stage: stageLabel(stageName, t) })
          : t('candidatePortal.tracking.nextInterview')
      }
      title={isOpen ? t('candidatePortal.tracking.roomOpen') : formatDayAndTime(interview.scheduledAtUtc, i18n.language)}
      action={<RoomLink entry={entry} />}
    >
      {what}. <RoomNote entry={entry} />
    </ProgressBanner>
  );
}

function RoomLink({ entry }: { entry: RoomEntry }) {
  const { t } = useTranslation();
  if (!('token' in entry)) return null;

  const isOpen = entry.kind === 'open';
  return (
    <Link
      to={`/interview-room/${entry.token}`}
      className={buttonClasses(isOpen ? 'onHighlight' : 'onHighlightSecondary')}
    >
      {isOpen ? t('interviewRoom.entry.join') : t('interviewRoom.entry.testDevices')}
    </Link>
  );
}

function RoomNote({ entry }: { entry: RoomEntry }) {
  const { t, i18n } = useTranslation();

  switch (entry.kind) {
    case 'open':
      return null;
    case 'phone':
      return t('candidatePortal.tracking.phoneNote');
    case 'closed':
      return `${t('interviewRoom.entry.closed')}.`;
    case 'later':
      return t('candidatePortal.tracking.roomOpensAt', { time: formatTime(entry.opensAtUtc, i18n.language) });
    case 'soon': {
      const { value, unit } = countdownParts(entry.msUntilOpen);
      const when = new Intl.RelativeTimeFormat(i18n.language).format(value, unit);
      return (
        <span role="timer" className="tabular-nums">
          {t('interviewRoom.entry.opensIn', { when })}.
        </span>
      );
    }
  }
}
