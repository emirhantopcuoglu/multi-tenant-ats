const apiBaseUrl = import.meta.env.VITE_API_BASE_URL;

/* The id changes with every upload, so the browser can keep each URL cached for good. */
export function companyLogoUrl(slug: string, logoId: string): string {
  return `${apiBaseUrl}/public/companies/${encodeURIComponent(slug)}/logo/${encodeURIComponent(logoId)}`;
}

/* tr, so "ilker" starts with İ. Array.from keeps a letter outside the BMP in one piece. */
export function companyInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toLocaleUpperCase('tr');
}
