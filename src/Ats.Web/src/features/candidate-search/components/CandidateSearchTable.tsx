import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import type { CandidateSearchResult } from '../candidateSearchApi';

interface CandidateSearchTableProps {
  candidates: CandidateSearchResult[];
}

const applicationsPathOf = (candidate: CandidateSearchResult) =>
  `/applications?q=${encodeURIComponent(candidate.email)}`;

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('candidateSearch.col.name')}</TH>
      <TH>{t('candidateSearch.col.email')}</TH>
      <TH>{t('candidateSearch.col.phone')}</TH>
    </TR>
  );
}

export function CandidateSearchTable({ candidates }: CandidateSearchTableProps) {
  const navigate = useNavigate();

  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        {candidates.map((candidate) => (
          <TR key={candidate.id} onClick={() => navigate(applicationsPathOf(candidate))}>
            <TD place="title">
              <Link
                to={applicationsPathOf(candidate)}
                onClick={(event) => event.stopPropagation()}
                className="font-bold hover:underline"
              >
                {candidate.firstName} {candidate.lastName}
              </Link>
            </TD>
            <TD className="max-md:break-all">{candidate.email}</TD>
            <TD place={candidate.phone ? 'line' : 'hidden'} className="whitespace-nowrap">
              {candidate.phone ?? '—'}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function CandidateSearchTableSkeleton() {
  return (
    <Table>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'hidden']} />
      </TBody>
    </Table>
  );
}
