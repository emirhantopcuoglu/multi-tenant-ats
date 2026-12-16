import { useQuery } from '@tanstack/react-query';
import { getResponseRate } from './dashboardApi';

/* Under 'applications' so a move, rejection or hire, which refreshes that key, refreshes this too.
   Otherwise the figures move by the day, so a few minutes stale is fine. */
const RESPONSE_RATE_STALE_MS = 5 * 60_000;

export function useResponseRate() {
  return useQuery({
    queryKey: ['applications', 'response-rate'],
    queryFn: getResponseRate,
    staleTime: RESPONSE_RATE_STALE_MS,
  });
}
