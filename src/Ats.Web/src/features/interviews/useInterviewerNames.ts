import { fullName, useUserLookup } from '@/features/users/useUsers';

/* "Selin Yalçın, Murat Er" */
export function useInterviewerNames(): (interviewerUserIds: string[]) => string {
  const users = useUserLookup();
  return (ids) =>
    ids
      .flatMap((id) => users.get(id) ?? [])
      .map(fullName)
      .join(', ');
}
