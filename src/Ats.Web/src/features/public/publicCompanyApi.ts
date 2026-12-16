import { apiClient } from '@/lib/apiClient';
import type { Benefit, CompanySector, EmployeeCountRange } from '@/types/enums';

/* 404 for unknown slugs. Null fields were never filled in. */

export interface PublicCompanyProfile {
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
  logoId: string | null;
  openJobCount: number;
  hasResponseBadge: boolean;
}

export async function getPublicCompany(slug: string): Promise<PublicCompanyProfile> {
  const { data } = await apiClient.get<PublicCompanyProfile>(
    `/public/companies/${encodeURIComponent(slug)}`,
  );
  return data;
}
