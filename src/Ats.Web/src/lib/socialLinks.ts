/* Keyed by the profile field; key order is the order the careers page shows them in. Hosts mirror
   TenantProfileValidator on the server. */
export const SOCIAL_PLATFORMS = {
  linkedInUrl: {
    name: 'LinkedIn',
    hosts: ['linkedin.com'],
    placeholder: 'https://www.linkedin.com/company/…',
    errorCode: 'tenant_profile.linkedin_invalid',
  },
  instagramUrl: {
    name: 'Instagram',
    hosts: ['instagram.com'],
    placeholder: 'https://www.instagram.com/…',
    errorCode: 'tenant_profile.instagram_invalid',
  },
  xUrl: {
    name: 'X',
    hosts: ['x.com', 'twitter.com'],
    placeholder: 'https://x.com/…',
    errorCode: 'tenant_profile.x_invalid',
  },
  gitHubUrl: {
    name: 'GitHub',
    hosts: ['github.com'],
    placeholder: 'https://github.com/…',
    errorCode: 'tenant_profile.github_invalid',
  },
} as const;

export type SocialLinkField = keyof typeof SOCIAL_PLATFORMS;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[SocialLinkField];

export const SOCIAL_LINK_FIELDS = Object.keys(SOCIAL_PLATFORMS) as SocialLinkField[];
