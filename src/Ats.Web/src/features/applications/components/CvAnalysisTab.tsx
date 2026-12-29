import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { EmptyState, Skeleton, Tag } from '@/components/ui';
import { EntryRow } from '@/features/candidates/components/profile/EntryRow';
import { ProfileSection } from '@/features/candidates/components/profile/ProfileSection';
import { toApiError } from '@/lib/problemDetails';
import type { CvParseResult } from '@/types/application';
import { useCvParseResult } from '../useApplicationDetail';
import { hasAnalysisTimedOut } from '../cvAnalysis';
import { OpenCvButton } from './OpenCvButton';

interface CvAnalysisTabProps {
  applicationId: string;
  appliedAtUtc: string;
}

export function CvAnalysisTab({ applicationId, appliedAtUtc }: CvAnalysisTabProps) {
  const { t } = useTranslation();
  const { data, isLoading, error } = useCvParseResult(applicationId);

  if (isLoading) return <Skeleton className="h-40 w-full" />;
  if (data) return <CvAnalysis result={data} />;

  const isInProgress =
    toApiError(error).code === 'application.cv_not_parsed' && !hasAnalysisTimedOut(appliedAtUtc);
  const state = isInProgress ? 'processing' : 'failed';

  return (
    <EmptyState
      title={t(`applicationDetail.analysis.${state}.title`)}
      description={t(`applicationDetail.analysis.${state}.body`)}
      action={<OpenCvButton applicationId={applicationId} />}
    />
  );
}

function CvAnalysis({ result }: { result: CvParseResult }) {
  const { t } = useTranslation();

  return (
    <>
      <section className="border-b border-border pb-5 md:pb-6.5">
        <h2>
          <span className="block text-sm text-text-muted">{t('applicationDetail.analysis.fitTitle')}</span>
          <span className="mt-1 block text-[2.5rem]/none font-extrabold tracking-[-0.03em]">
            {t(`applicationDetail.analysis.fitRating.${result.jobFitRating}`)}
          </span>
        </h2>
        {result.fitSummary && <p className="mt-3.5 wrap-break-word">{result.fitSummary}</p>}
        <p className="mt-1.5 text-text-muted">
          {t('applicationDetail.analysis.experience', { count: result.totalExperienceYears })}
        </p>
      </section>

      <TagSection title={t('applicationDetail.analysis.matchedRequirements')} items={result.matchedRequirements} />
      <TagSection title={t('applicationDetail.analysis.missingRequirements')} items={result.missingRequirements} />
      <TagSection title={t('applicationDetail.analysis.skills')} items={result.skills} />

      <EntrySection title={t('applicationDetail.analysis.positions')} hasEntries={result.recentPositions.length > 0}>
        {result.recentPositions.map((position, index) => (
          <EntryRow
            key={index}
            summary={{
              title: position.title,
              subtitle: position.company,
              meta: `${position.startDate} – ${position.endDate}`,
            }}
          />
        ))}
      </EntrySection>
      <EntrySection title={t('applicationDetail.analysis.education')} hasEntries={result.education.length > 0}>
        {result.education.map((entry, index) => (
          <EntryRow
            key={index}
            summary={{ title: entry.degree, subtitle: entry.institution, meta: String(entry.year) }}
          />
        ))}
      </EntrySection>
    </>
  );
}

function TagSection({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;

  return (
    <ProfileSection title={title}>
      <ul className="flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item} className="max-w-full">
            <Tag>{item}</Tag>
          </li>
        ))}
      </ul>
    </ProfileSection>
  );
}

function EntrySection({ title, hasEntries, children }: { title: string; hasEntries: boolean; children: ReactNode }) {
  if (!hasEntries) return null;

  return (
    <ProfileSection title={title}>
      <ul>{children}</ul>
    </ProfileSection>
  );
}
