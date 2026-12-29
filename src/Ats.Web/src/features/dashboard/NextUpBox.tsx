import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button, buttonClasses, Skeleton } from '@/components/ui';
import { RoomLink } from '@/features/interview-room/RoomLink';
import { RoomNote } from '@/features/interview-room/RoomNote';
import { useRoomEntry } from '@/features/interview-room/useRoomEntry';
import { fullName, useUserLookup } from '@/features/users/useUsers';
import { cn } from '@/lib/cn';
import { formatDayAndWeekday, formatTime, formatUpcomingDay } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';
import { FocusBox } from './FocusBox';
import type { NextUp } from './nextUp';
import { useInterviewName } from './useInterviewName';

interface NextUpBoxProps {
  nextUp: NextUp;
  firstName: string;
  activeCandidates: number;
  canScheduleInterviews: boolean;
}

/* Answers "what is next for me", whatever the state of the company. */
export function NextUpBox({ nextUp, firstName, activeCandidates, canScheduleInterviews }: NextUpBoxProps) {
  const { t } = useTranslation();

  switch (nextUp.kind) {
    case 'today':
      return nextUp.isMine ? <MyInterviewBox {...nextUp} /> : <ColleagueInterviewBox {...nextUp} />;
    case 'firstJob':
      return (
        <FocusBox
          isHighlighted
          kicker={t('overview.next.welcome', { name: firstName })}
          title={t('overview.next.firstJob')}
          action={
            <Link to="/jobs/new" className={buttonClasses('onHighlight')}>
              {t('overview.next.createJob')}
            </Link>
          }
        >
          <p>{t('overview.next.firstJobText')}</p>
        </FocusBox>
      );
    case 'missingOutcomes':
      return (
        <FocusBox
          isHighlighted
          kicker={t('overview.next.noMoreToday')}
          title={t('overview.next.missingOutcomes', { count: nextUp.count })}
          action={
            <Link to="/interviews?state=AwaitingOutcome" className={buttonClasses('onHighlight')}>
              {t('overview.next.enterOutcomes')}
            </Link>
          }
        >
          <p>{t('overview.next.missingOutcomesText')}</p>
        </FocusBox>
      );
    case 'later':
      return <LaterInterviewBox interview={nextUp.interview} />;
    case 'nothingPlanned':
      return (
        <FocusBox
          kicker={t('nav.interviews')}
          title={t('overview.next.nothingPlanned')}
          action={
            <Link to="/applications" className={buttonClasses('secondary')}>
              {t('overview.next.goToApplications')}
            </Link>
          }
        >
          <p>
            {activeCandidates > 0 && t('overview.next.activeCandidates', { count: activeCandidates })}{' '}
            {canScheduleInterviews && t('overview.next.howToSchedule')}
          </p>
        </FocusBox>
      );
  }
}

/* The usual skeleton colour doesn't show on the tint. */
const SKELETON_COLOR = 'bg-border!';

export function NextUpSkeleton() {
  return (
    <FocusBox>
      <Skeleton className={cn('h-4 w-40', SKELETON_COLOR)} />
      <Skeleton className={cn('mt-6 h-13 w-48', SKELETON_COLOR)} />
      <Skeleton className={cn('mt-3 h-4 w-64', SKELETON_COLOR)} />
    </FocusBox>
  );
}

export function NextUpError({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();

  return (
    <FocusBox
      kicker={t('nav.interviews')}
      title={t('overview.next.loadError')}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t('interviews.retry')}
        </Button>
      }
    />
  );
}

type TodayProps = Extract<NextUp, { kind: 'today' }>;

function MyInterviewBox({ interview, count, isInProgress }: TodayProps) {
  const entry = useRoomEntry(interview.room, interview.status);
  const isRoomAhead = entry.kind === 'soon' || entry.kind === 'later';

  return (
    <TodayBox
      interview={interview}
      count={count}
      isInProgress={isInProgress}
      isHighlighted
      note={isRoomAhead && <RoomNote entry={entry} />}
      action={
        'token' in entry ? (
          <RoomLink entry={entry} isHighlighted />
        ) : (
          <DetailLink interviewId={interview.id} isHighlighted />
        )
      }
    />
  );
}

function ColleagueInterviewBox({ interview, count, isInProgress }: TodayProps) {
  const { t } = useTranslation();
  const users = useUserLookup();
  const interviewers = interview.interviewerUserIds.flatMap((id) => users.get(id) ?? []);

  return (
    <TodayBox
      interview={interview}
      count={count}
      isInProgress={isInProgress}
      note={
        interviewers.length > 0 &&
        t('overview.next.interviewers', { count: interviewers.length, names: interviewers.map(fullName).join(', ') })
      }
      action={<DetailLink interviewId={interview.id} />}
    />
  );
}

interface TodayBoxProps {
  interview: InterviewListItem;
  count: number;
  isInProgress: boolean;
  isHighlighted?: boolean;
  note: ReactNode;
  action: ReactNode;
}

/* While it is going on, who it is with matters more than when it started. */
function TodayBox({ interview, count, isInProgress, isHighlighted, note, action }: TodayBoxProps) {
  const { t, i18n } = useTranslation();
  const interviewName = useInterviewName();
  const time = formatTime(interview.scheduledAtUtc, i18n.language);
  const name = interviewName(interview.type);
  const duration = t('interviews.minutesShort', { count: interview.durationMinutes });

  if (isInProgress) {
    return (
      <FocusBox
        isHighlighted={isHighlighted}
        kicker={t('overview.next.inProgress', { time })}
        title={interview.candidateName}
        action={action}
      >
        <p>
          {t(`candidatePortal.interviewName.${interview.type}`)}, {duration}. {note}
        </p>
      </FocusBox>
    );
  }

  return (
    <FocusBox
      isHighlighted={isHighlighted}
      hasLargeTitle
      kicker={count > 1 ? t('overview.next.severalToday', { count }) : t('overview.next.today')}
      title={time}
      action={action}
    >
      <p className="wrap-break-word">
        <b>{interview.candidateName}</b>, {name}. {note}
      </p>
    </FocusBox>
  );
}

function LaterInterviewBox({ interview }: { interview: InterviewListItem }) {
  const { t, i18n } = useTranslation();
  const interviewName = useInterviewName();
  const today = new Date().toISOString();

  return (
    <FocusBox
      kicker={`${formatUpcomingDay(today, i18n.language)}, ${formatDayAndWeekday(today, i18n.language)}`}
      title={t('overview.next.noneToday')}
      action={
        <Link to={`/interviews/${interview.id}`} className={buttonClasses('secondary')}>
          {t('overview.next.viewInterview')}
        </Link>
      }
    >
      <p className="wrap-break-word">
        {t('overview.next.nextOne')}{' '}
        <b>
          {formatUpcomingDay(interview.scheduledAtUtc, i18n.language)}{' '}
          {formatTime(interview.scheduledAtUtc, i18n.language)}
        </b>
        , {interview.candidateName}, {interviewName(interview.type)}
      </p>
    </FocusBox>
  );
}

function DetailLink({ interviewId, isHighlighted = false }: { interviewId: string; isHighlighted?: boolean }) {
  const { t } = useTranslation();
  return (
    <Link
      to={`/interviews/${interviewId}`}
      className={buttonClasses(isHighlighted ? 'onHighlightSecondary' : 'secondary')}
    >
      {t('overview.next.viewDetails')}
    </Link>
  );
}
