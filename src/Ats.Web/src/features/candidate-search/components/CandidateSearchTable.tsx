import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Table, TableSkeletonRows, THead, TBody, TR, TH, TD } from '@/components/ui';
import type { CandidateSearchResult } from '../candidateSearchApi';

interface CandidateSearchTableProps {
  candidates: CandidateSearchResult[];
}

/* Candidates have no page of their own, so a row opens their applications. By email, since names repeat. */
const applicationsPathOf = (candidate: CandidateSearchResult) =>
  `/applications?q=${encodeURIComponent(candidate.email)}`;

function ColumnHeaders() {
  const { t } = useTranslation();
  return (
    <TR>
      <TH>{t('candidateSearch.col.name')}</TH>
      <TH>{t('candidateSearch.col.email')}</TH>
      <TH className="text-right">{t('candidateSearch.col.phone')}</TH>
    </TR>
  );
}

export function CandidateSearchTable({ candidates }: CandidateSearchTableProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  return (
    <Table isFlush>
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
                className="wrap-anywhere font-bold hover:underline"
              >
                {candidate.firstName} {candidate.lastName}
              </Link>
            </TD>
            <TD className="wrap-anywhere">{candidate.email}</TD>
            <TD place={candidate.phone ? 'line' : 'hidden'} className="whitespace-nowrap md:text-right">
              {candidate.phone ?? t('candidateSearch.noPhone')}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

export function CandidateSearchTableSkeleton() {
  return (
    <Table isFlush>
      <THead>
        <ColumnHeaders />
      </THead>
      <TBody>
        <TableSkeletonRows places={['title', 'line', 'hidden']} />
      </TBody>
    </Table>
  );
}
