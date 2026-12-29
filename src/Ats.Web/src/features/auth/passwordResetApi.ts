import { apiClient, API_V1 } from '@/lib/apiClient';
import type { Audience } from './audience';

const AUTH_BASE: Record<Audience, string> = {
  candidate: `${API_V1}/candidate/auth`,
  company: `${API_V1}/auth`,
};

/* Resolves the same whether or not the address is registered. */
export async function requestPasswordReset(audience: Audience, email: string): Promise<void> {
  await apiClient.post(`${AUTH_BASE[audience]}/forgot-password`, { email });
}

/* Returns nothing: the reset ends all sessions and the user signs in again. */
export async function resetPassword(
  audience: Audience,
  request: {
    /* Only company links carry one. */
    userId?: string;
    token: string;
    newPassword: string;
  },
): Promise<void> {
  await apiClient.post(`${AUTH_BASE[audience]}/reset-password`, request);
}
