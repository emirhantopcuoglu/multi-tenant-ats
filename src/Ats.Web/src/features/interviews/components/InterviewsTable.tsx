import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import { formatDayAndTime } from '@/lib/formatDay';
import type { InterviewListItem } from '@/types/interview';
import { useInterviewerNames } from '../useInterviewerNames';
import { InterviewStatusBadge } from './InterviewStatusBadge';

interface InterviewsTableProps {
  interviews: InterviewListItem[];
}

const interviewPathOf = (interview: InterviewListItem) => `/interviews/${interview.id}`;

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('interviews.col.candidate')}</TH>
      <TH>{t('interviews.col.type')}</TH>
      <TH>{t('interviews.col.when')}</TH>
      <TH place="wide">{t('interviews.col.duration')}</TH>
      <TH place="wide">{t('interviews.col.interviewers')}</TH>
      <TH className="text-right">{t('interviews.col.status')}</TH>
    </TR>
  );
}

export function InterviewsTable({ interviews }: InterviewsTableProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const interviewerNames = useInterviewerNames();

  return (
    <Table isFlush>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {interviews.map((interview) => (
          <TR key={interview.id} onClick={() => navigate(interviewPathOf(interview))}>
            <TD place="title">
              <Link
                to={interviewPathOf(interview)}
                onClick={(event) => event.stopPropagation()}
                className="wrap-anywhere font-bold hover:underline"
              >
                {interview.candidateName}
              </Link>
            </TD>
            <TD>{t(`interviewType.${interview.type}`)}</TD>
            <TD className="whitespace-nowrap font-bold">
              {formatDayAndTime(interview.scheduledAtUtc, i18n.language)}
            </TD>
            <TD place="wide" className="whitespace-nowrap">
              {t('interviews.minutesShort', { count: interview.durationMinutes })}
            </TD>
            <TD place="wide">{interviewerNames(interview.interviewerUserIds)}</TD>
            <TD place="corner" className="text-right">
              <InterviewStatusBadge interview={interview} />
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function InterviewsTableSkeleton() {
  return (
    <Table isFlush>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'hidden', 'wide', 'wide', 'corner']} />
      </TBody>
    </Table>
  );
}
