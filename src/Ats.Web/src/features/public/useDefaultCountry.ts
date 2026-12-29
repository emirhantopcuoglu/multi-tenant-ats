import { useAuth } from '@/app/auth/auth-context';
import { useCandidateProfile } from '@/features/candidates/useCandidateProfile';
import { COUNTRIES, type Country } from '@/types/location';

/* A signed-in candidate's own country, or '' when there is none to start from. */
export function useDefaultCountry(): { country: Country | ''; isLoading: boolean } {
  const { user, isLoading: isAuthLoading } = useAuth();
  const profileQuery = useCandidateProfile(user?.kind === 'candidate');

  return {
    country: COUNTRIES.find((country) => country === profileQuery.data?.country) ?? '',
    isLoading: isAuthLoading || profileQuery.isLoading,
  };
}
