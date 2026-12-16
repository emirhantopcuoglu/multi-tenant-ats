// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompanyProfile } from '../companyProfileApi';
import { CompanyTab } from './CompanyTab';

/* i18next is stubbed; `t` returns the key. The profile hooks return canned data. */
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@/components/ui', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/components/ui')>()),
  useToast: () => ({ toast: vi.fn() }),
}));
let profile: CompanyProfile;
const mutate = vi.fn();
vi.mock('../useCompanyProfile', () => ({
  useCompanyProfile: () => ({ isLoading: false, isError: false, data: profile }),
  useUpdateCompanyProfile: () => ({ mutate, isPending: false }),
}));

function savedProfile(): CompanyProfile {
  return {
    companyName: 'Acme Inc',
    slug: 'acme',
    description: 'We build rockets.',
    website: null,
    location: null,
    sector: null,
    employeeCount: 'From11To50',
    foundedYear: null,
    linkedInUrl: null,
    instagramUrl: null,
    xUrl: null,
    gitHubUrl: 'https://github.com/acme',
    benefits: ['Bonus'],
    version: 7,
  };
}

describe('CompanyTab', () => {
  beforeEach(() => {
    profile = savedProfile();
    mutate.mockReset();
  });

  it('should send every field, with the cleared ones as null', async () => {
    const user = userEvent.setup();
    render(<CompanyTab />);

    await user.selectOptions(screen.getByLabelText('settings.company.sector'), 'Technology');
    await user.type(screen.getByLabelText('settings.company.foundedYear'), '2015');
    await user.type(screen.getByLabelText('LinkedIn'), ' https://www.linkedin.com/company/acme ');
    await user.clear(screen.getByLabelText('GitHub'));
    await user.click(screen.getByLabelText('benefit.MealCard'));
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(mutate).toHaveBeenCalledOnce();
    expect(mutate.mock.calls[0][0]).toEqual({
      description: 'We build rockets.',
      website: null,
      location: null,
      sector: 'Technology',
      employeeCount: 'From11To50',
      foundedYear: 2015,
      linkedInUrl: 'https://www.linkedin.com/company/acme',
      instagramUrl: null,
      xUrl: null,
      gitHubUrl: null,
      benefits: ['MealCard', 'Bonus'],
      version: 7,
    });
  });

  it('should not save a social link that goes to another site', async () => {
    const user = userEvent.setup();
    render(<CompanyTab />);

    await user.type(screen.getByLabelText('Instagram'), 'https://instagram.com.example.org/acme');
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Instagram')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('settings.company.socialInvalid')).toBeInTheDocument();
  });

  it('should not save a founded year in the future', async () => {
    const user = userEvent.setup();
    render(<CompanyTab />);

    await user.type(screen.getByLabelText('settings.company.foundedYear'), String(new Date().getFullYear() + 1));
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByText('settings.company.foundedYearRange')).toBeInTheDocument();
  });
});
