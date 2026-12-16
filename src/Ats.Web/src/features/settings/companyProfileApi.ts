import { apiClient, API_V1 } from '@/lib/apiClient';
import type { Benefit, CompanySector, EmployeeCountRange } from '@/types/enums';

/* Name and slug are read-only. */

export interface CompanyProfile {
  companyName: string;
  slug: string;
  description: string | null;
  website: string | null;
  location: string | null;
  sector: CompanySector | null;
  employeeCount: EmployeeCountRange | null;
  foundedYear: number | null;
  linkedInUrl: string | null;
  instagramUrl: string | null;
  xUrl: string | null;
  gitHubUrl: string | null;
  benefits: Benefit[];
  version: number;
}

/* A full replace: the server clears any field sent as null. */
export type UpdateCompanyProfileRequest = Omit<CompanyProfile, 'companyName' | 'slug'>;

export async function getCompanyProfile(): Promise<CompanyProfile> {
  const { data } = await apiClient.get<CompanyProfile>(`${API_V1}/tenant/profile`);
  return data;
}

export async function updateCompanyProfile(
  request: UpdateCompanyProfileRequest,
): Promise<CompanyProfile> {
  const { data } = await apiClient.put<CompanyProfile>(`${API_V1}/tenant/profile`, request);
  return data;
}
