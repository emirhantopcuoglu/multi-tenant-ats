import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Status, Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import { stageLabel } from '@/lib/stageLabel';
import { applicationStatusTone } from '@/lib/statusColors';
import type { ApplicationListItem } from '@/types/application';

interface ApplicationsTableProps {
  applications: ApplicationListItem[];
}

const applicationPathOf = (application: ApplicationListItem) => `/applications/${application.id}`;

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('applications.col.candidate')}</TH>
      <TH>{t('applications.col.job')}</TH>
      <TH>{t('applications.col.stage')}</TH>
      <TH>{t('applications.col.applied')}</TH>
      <TH className="text-right">{t('applications.col.status')}</TH>
    </TR>
  );
}

export function ApplicationsTable({ applications }: ApplicationsTableProps) {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium' });

  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {applications.map((application) => (
          <TR key={application.id} onClick={() => navigate(applicationPathOf(application))}>
            <TD place="title">
              <Link
                to={applicationPathOf(application)}
                onClick={(event) => event.stopPropagation()}
                className="font-bold hover:underline"
              >
                {application.candidateName}
              </Link>
              <p className="text-sm text-text-muted max-md:hidden">{application.candidateEmail}</p>
            </TD>
            <TD>{application.jobTitle || '—'}</TD>
            <TD>{stageLabel(application.stageName, t)}</TD>
            <TD place="hidden" className="whitespace-nowrap text-text-muted">
              {dateFormatter.format(new Date(application.appliedAtUtc))}
            </TD>
            <TD place="corner" className="text-right">
              <Status tone={applicationStatusTone[application.status]}>
                {t(`status.${application.status}`)}
              </Status>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function ApplicationsTableSkeleton() {
  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'hidden', 'hidden', 'corner']} />
      </TBody>
    </Table>
  );
}
