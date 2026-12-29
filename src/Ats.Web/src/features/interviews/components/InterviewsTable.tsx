import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import type { InterviewListItem } from '@/types/interview';
import { InterviewerAvatars } from './InterviewerAvatars';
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
  const dateTimeFormatter = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return (
    <Table>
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
                className="font-bold hover:underline"
              >
                {interview.candidateName || '—'}
              </Link>
            </TD>
            <TD>{t(`interviewType.${interview.type}`)}</TD>
            <TD className="whitespace-nowrap font-semibold">
              {dateTimeFormatter.format(new Date(interview.scheduledAtUtc))}
            </TD>
            <TD place="wide" className="whitespace-nowrap">
              {t('interviews.minutesShort', { count: interview.durationMinutes })}
            </TD>
            <TD place="wide">
              <InterviewerAvatars interviewerUserIds={interview.interviewerUserIds} />
            </TD>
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
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'hidden', 'wide', 'wide', 'corner']} />
      </TBody>
    </Table>
  );
}
