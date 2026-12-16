/* Each mirrors a backend rule; the backend stays the authority. */

export function isAbsoluteHttpUrl(value: string): boolean {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/* TenantProfileValidator.IsLinkTo: https on the default port, no user info, and the site's own host
   or a subdomain of it. */
export function isLinkToSite(value: string, hosts: readonly string[]): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.port !== '' || url.username !== '' || url.password !== '') {
    return false;
  }
  const host = url.hostname.toLowerCase();
  return hosts.some((site) => host === site || host.endsWith(`.${site}`));
}
