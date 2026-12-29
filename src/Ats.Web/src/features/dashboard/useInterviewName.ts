import { useTranslation } from 'react-i18next';
import type { InterviewType } from '@/types/enums';

/* "teknik mülakat", to go inside a sentence. */
export function useInterviewName(): (type: InterviewType) => string {
  const { t, i18n } = useTranslation();
  return (type) => t(`candidatePortal.interviewName.${type}`).toLocaleLowerCase(i18n.language);
}
