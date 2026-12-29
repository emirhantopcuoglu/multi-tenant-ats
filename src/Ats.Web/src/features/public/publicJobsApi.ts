import { apiClient } from '@/lib/apiClient';
import type { PagedResult } from '@/types/pagination';
import type { PublicJob, PublicJobDetail } from '@/types/job';

/* At the URL root, not /api/v1: the tenant comes from the slug. Sent anonymously. */

export async function listPublicJobs(
  slug: string,
  page = 1,
  pageSize = 20,
): Promise<PagedResult<PublicJob>> {
  const { data } = await apiClient.get<PagedResult<PublicJob>>(`/${encodeURIComponent(slug)}/jobs`, {
    params: { page, pageSize },
  });
  return data;
}

export async function getPublicJob(slug: string, jobSlug: string): Promise<PublicJobDetail> {
  const { data } = await apiClient.get<PublicJobDetail>(
    `/${encodeURIComponent(slug)}/jobs/${encodeURIComponent(jobSlug)}`,
  );
  return data;
}
