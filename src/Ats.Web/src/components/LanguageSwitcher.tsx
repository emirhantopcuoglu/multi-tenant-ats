import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '@/i18n';
import { IconButton } from '@/components/ui';

/* The i18n layer persists the choice; this only switches the language. */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const current = i18n.resolvedLanguage;
  const other = SUPPORTED_LANGUAGES.find((language) => language !== current);

  return (
    <IconButton
      aria-label={t('common.switchLanguage')}
      icon={<span className="text-sm font-semibold uppercase">{current}</span>}
      onClick={() => void i18n.changeLanguage(other)}
    />
  );
}
