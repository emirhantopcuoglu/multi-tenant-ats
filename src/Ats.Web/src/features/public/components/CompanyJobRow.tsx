import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { formatDay } from '@/lib/formatDay';
import type { PublicJob } from '@/types/job';
import { JobFacts } from './JobFacts';

export function CompanyJobRow({ slug, job }: { slug: string; job: PublicJob }) {
  const { i18n } = useTranslation();

  return (
    <li className="border-b border-border last:border-0">
      <Link
        to={`/${slug}/jobs/${job.slug}`}
        className="sheet-padding grid grid-cols-[1fr_auto] items-center gap-x-5.5 py-4.5 text-text-muted outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent md:py-5.5"
      >
        <div className="min-w-0">
          <h3 className="wrap-break-word text-lg/tight font-extrabold tracking-tight text-text md:text-xl/tight">{job.title}</h3>
          <JobFacts {...job} />
        </div>
        {job.publishedAtUtc && <span>{formatDay(job.publishedAtUtc, i18n.language)}</span>}
      </Link>
    </li>
  );
}
