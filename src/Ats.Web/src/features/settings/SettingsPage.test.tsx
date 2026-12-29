// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, type AxiosResponse } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CompanyProfile } from './companyProfileApi';
import { SettingsPage } from './SettingsPage';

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
const uploadLogo = vi.fn();
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useIsMutating: () => 0,
}));
vi.mock('./useInviteUser', () => ({ useInviteUser: () => ({ mutate: vi.fn(), isPending: false }) }));
vi.mock('./useCompanyProfile', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./useCompanyProfile')>()),
  useCompanyProfile: () => ({ isLoading: false, isError: false, data: profile }),
  useUpdateCompanyProfile: () => ({ mutate, isPending: false }),
  useUploadCompanyLogo: () => ({ mutate: uploadLogo, isPending: false }),
  useRemoveCompanyLogo: () => ({ mutate: vi.fn(), isPending: false }),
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
    logoId: null,
    version: 7,
  };
}

function renderPage() {
  render(
    <MemoryRouter>
      <SettingsPage />
    </MemoryRouter>,
  );
}

describe('SettingsPage', () => {
  beforeEach(() => {
    profile = savedProfile();
    mutate.mockReset();
    uploadLogo.mockReset();
  });

  it('should send every field, with the cleared ones as null', async () => {
    const user = userEvent.setup();
    renderPage();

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
    renderPage();

    await user.type(screen.getByLabelText('Instagram'), 'https://instagram.com.example.org/acme');
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Instagram')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('settings.company.socialInvalid')).toBeInTheDocument();
  });

  /* The logo saves on its own, so the form must send the version that save returned. */
  it('should save the form with the version the logo upload returned', async () => {
    const user = userEvent.setup({ applyAccept: false });
    uploadLogo.mockImplementation((_input, options) => options.onSuccess({ ...profile, logoId: 'abc', version: 8 }));
    renderPage();

    await user.upload(screen.getByLabelText('settings.company.logo.label'), new File(['png'], 'logo.png', { type: 'image/png' }));
    await user.type(screen.getByLabelText('settings.company.location'), 'İzmir');
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(uploadLogo.mock.calls[0][0]).toMatchObject({ version: 7 });
    expect(mutate.mock.calls[0][0]).toMatchObject({ location: 'İzmir', version: 8 });
  });

  it('should not upload a file over the size limit', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderPage();
    const huge = new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'logo.png', { type: 'image/png' });

    await user.upload(screen.getByLabelText('settings.company.logo.label'), huge);

    expect(uploadLogo).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('settings.company.logo.tooLarge');
  });

  it('should explain a logo the server refused', async () => {
    const user = userEvent.setup({ applyAccept: false });
    uploadLogo.mockImplementation((_input, options) =>
      options.onError(new AxiosError('bad', '400', undefined, undefined, {
        status: 400,
        data: { code: 'logo.dimensions_too_large', message: 'too big' },
      } as AxiosResponse)),
    );
    renderPage();

    await user.upload(screen.getByLabelText('settings.company.logo.label'), new File(['png'], 'logo.png', { type: 'image/png' }));

    expect(screen.getByRole('alert')).toHaveTextContent('settings.company.logo.dimensionsTooLarge');
  });

  it('should not save a founded year in the future', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText('settings.company.foundedYear'), String(new Date().getFullYear() + 1));
    await user.click(screen.getByRole('button', { name: 'common.save' }));

    expect(mutate).not.toHaveBeenCalled();
    expect(screen.getByText('settings.company.foundedYearRange')).toBeInTheDocument();
  });
});
