import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { CompanyLogo } from '@/components/CompanyLogo';
import { Button, useToast } from '@/components/ui';
import { isConcurrencyConflict, toApiError } from '@/lib/problemDetails';
import type { CompanyProfile } from '../companyProfileApi';
import { useRemoveCompanyLogo, useUploadCompanyLogo } from '../useCompanyProfile';

/* Mirrors TenantLogoRules; the server checks the content itself, these only save a wasted upload. */
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/* Server codes the field explains itself. A 413 comes from the request size cap, before the API. */
const ERROR_MESSAGE_KEYS = {
  'logo.too_large': 'settings.company.logo.tooLarge',
  http_413: 'settings.company.logo.tooLarge',
  'logo.unsupported_type': 'settings.company.logo.unsupportedType',
  'logo.dimensions_too_large': 'settings.company.logo.dimensionsTooLarge',
  'logo.unreadable': 'settings.company.logo.unreadable',
  'logo.empty': 'settings.company.logo.unreadable',
} as const;

interface CompanyLogoFieldProps {
  profile: CompanyProfile;
  version: number;
  onSaved: (profile: CompanyProfile) => void;
}

/* Saves at once, apart from the form: the picked file is uploaded as soon as it is chosen. */
export function CompanyLogoField({ profile, version, onSaved }: CompanyLogoFieldProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const upload = useUploadCompanyLogo();
  const remove = useRemoveCompanyLogo();
  const [error, setError] = useState<string | null>(null);
  const isBusy = upload.isPending || remove.isPending;

  const handleFailure = (failure: unknown) => {
    if (isConcurrencyConflict(failure)) {
      toast({ title: t('common.editConflict'), tone: 'danger' });
      return;
    }
    const code = toApiError(failure).code as keyof typeof ERROR_MESSAGE_KEYS;
    setError(t(ERROR_MESSAGE_KEYS[code] ?? 'settings.company.logo.saveError'));
  };

  const handleFileChosen = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ACCEPTED_TYPES.includes(file.type)) return setError(t('settings.company.logo.unsupportedType'));
    if (file.size > MAX_LOGO_SIZE_BYTES) return setError(t('settings.company.logo.tooLarge'));

    setError(null);
    upload.mutate({ file, version }, { onSuccess: onSaved, onError: handleFailure });
  };

  const handleRemove = () => {
    setError(null);
    remove.mutate(version, { onSuccess: onSaved, onError: handleFailure });
  };

  return (
    <div className="flex flex-wrap items-center gap-4">
      <CompanyLogo name={profile.companyName} slug={profile.slug} logoId={profile.logoId} size="xl" />
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-sm font-medium text-text">{t('settings.company.logo.label')}</p>
          <p className="text-xs text-text-muted">{t('settings.company.logo.hint')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={isBusy} onClick={() => fileInput.current?.click()}>
            {t(profile.logoId ? 'settings.company.logo.replace' : 'settings.company.logo.upload')}
          </Button>
          {profile.logoId && (
            <Button variant="ghost" disabled={isBusy} onClick={handleRemove}>
              {t('settings.company.logo.remove')}
            </Button>
          )}
        </div>
        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPTED_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          aria-label={t('settings.company.logo.label')}
          onChange={handleFileChosen}
        />
      </div>
    </div>
  );
}
