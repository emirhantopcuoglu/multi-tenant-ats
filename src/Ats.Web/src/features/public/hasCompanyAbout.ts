import { SOCIAL_LINK_FIELDS } from '@/lib/socialLinks';
import type { PublicCompanyProfile } from './publicCompanyApi';

/* False when the company filled in nothing that "About the company" would show. */
export function hasCompanyAbout(company: PublicCompanyProfile): boolean {
  return (
    Boolean(company.description || company.employeeCount || company.foundedYear || company.website) ||
    SOCIAL_LINK_FIELDS.some((field) => company[field]) ||
    company.benefits.length > 0
  );
}
