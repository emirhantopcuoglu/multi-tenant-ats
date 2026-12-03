import { apiClient, API_V1 } from '@/lib/apiClient';
import type { EducationLevel } from '@/types/enums';

/* Dates are "yyyy-MM-01": entries have month precision. A null end means it is still going on. */

export interface CandidateEducation {
  id: string;
  level: EducationLevel;
  school: string;
  /* Null for high school. */
  department: string | null;
  startedOn: string;
  endedOn: string | null;
}

export interface CandidateExperience {
  id: string;
  company: string;
  position: string;
  startedOn: string;
  endedOn: string | null;
}

export interface CandidateCertificate {
  id: string;
  name: string;
  issuer: string;
  issuedOn: string;
}

/* Keyed by the URL segment, so one pair of functions serves all three sections. */
export interface ResumeEntries {
  educations: CandidateEducation;
  experiences: CandidateExperience;
  certificates: CandidateCertificate;
}

export type ResumeSection = keyof ResumeEntries;
export type ResumeEntryInput<S extends ResumeSection> = Omit<ResumeEntries[S], 'id'>;

/* Both answer with the section's entries in display order. */
export async function saveResumeEntry<S extends ResumeSection>(
  section: S,
  id: string | null,
  input: ResumeEntryInput<S>,
): Promise<ResumeEntries[S][]> {
  const url = `${API_V1}/candidate/profile/${section}`;
  const { data } = id
    ? await apiClient.put<ResumeEntries[S][]>(`${url}/${id}`, input)
    : await apiClient.post<ResumeEntries[S][]>(url, input);
  return data;
}

export async function removeResumeEntry<S extends ResumeSection>(
  section: S,
  id: string,
): Promise<ResumeEntries[S][]> {
  const { data } = await apiClient.delete<ResumeEntries[S][]>(`${API_V1}/candidate/profile/${section}/${id}`);
  return data;
}
