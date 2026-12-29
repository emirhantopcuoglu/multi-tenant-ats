import type { CurrentUser } from '@/types/auth';
import type { PublicJobDetail } from '@/types/job';
import { toApiError } from '@/lib/problemDetails';

/* Why this visitor can't apply to this job. */
export type ApplyBlocker =
  | 'closed'
  | 'closedMeanwhile'
  | 'companyAccount'
  | 'pendingDeletion'
  | 'frozen'
  | 'emailNotVerified'
  | 'alreadyApplied';

/* Things that changed after the page loaded. Trying again can't fix them. */
const BLOCKER_BY_ERROR_CODE: Partial<Record<string, ApplyBlocker>> = {
  'application.job_not_available': 'closedMeanwhile',
  http_404: 'closedMeanwhile',
  'application.account_frozen': 'frozen',
  'application.email_not_verified': 'emailNotVerified',
  'application.duplicate': 'alreadyApplied',
};

export function blockerFromError(error: unknown): ApplyBlocker | undefined {
  return error ? BLOCKER_BY_ERROR_CODE[toApiError(error).code] : undefined;
}

/* The order matters: nobody can apply to a closed job, and the server checks the account's status
   before its email. */
export function findApplyBlocker(
  job: PublicJobDetail,
  user: CurrentUser | null,
  hasApplied: boolean,
): ApplyBlocker | undefined {
  if (job.status !== 'Published') return 'closed';
  if (user?.kind === 'company') return 'companyAccount';
  if (user?.status === 'PendingDeletion') return 'pendingDeletion';
  if (user?.status === 'Frozen') return 'frozen';
  if (user && !user.isEmailVerified) return 'emailNotVerified';
  if (hasApplied) return 'alreadyApplied';
  return undefined;
}
