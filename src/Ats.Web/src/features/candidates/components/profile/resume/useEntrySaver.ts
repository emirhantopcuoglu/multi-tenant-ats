import { useTranslation } from 'react-i18next';
import { useToast } from '@/components/ui';
import type { ResumeEntryInput, ResumeSection } from '../../../resumeApi';
import { useSaveResumeEntry } from '../../../useCandidateProfile';

/* Adds when entryId is null, otherwise changes that entry. Closes the dialog only once the save worked. */
export function useEntrySaver<S extends ResumeSection>(section: S, entryId: string | null, onDone: () => void) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const mutation = useSaveResumeEntry(section);

  const save = (input: ResumeEntryInput<S>) =>
    mutation.mutate(
      { id: entryId, input },
      {
        onSuccess: () => {
          toast({ title: t('candidateProfile.resume.saved'), tone: 'success' });
          onDone();
        },
        onError: () => toast({ title: t('candidateProfile.resume.saveError'), tone: 'danger' }),
      },
    );

  return { save, isSaving: mutation.isPending };
}
