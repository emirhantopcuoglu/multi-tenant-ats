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
  /* Null without a logo. Changes with every upload. */
  logoId: string | null;
  version: number;
}

/* A full replace: the server clears any field sent as null. The logo has its own endpoint. */
export type UpdateCompanyProfileRequest = Omit<CompanyProfile, 'companyName' | 'slug' | 'logoId'>;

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

/* The version goes too: a logo change is a profile save. No Content-Type, so the browser adds the
   multipart boundary. */
export async function uploadCompanyLogo(file: File, version: number): Promise<CompanyProfile> {
  const form = new FormData();
  form.append('file', file);
  form.append('version', String(version));
  const { data } = await apiClient.put<CompanyProfile>(`${API_V1}/tenant/profile/logo`, form);
  return data;
}

export async function removeCompanyLogo(version: number): Promise<CompanyProfile> {
  const { data } = await apiClient.delete<CompanyProfile>(`${API_V1}/tenant/profile/logo`, {
    params: { version },
  });
  return data;
}
