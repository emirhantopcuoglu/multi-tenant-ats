import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/app/auth/auth-context';
import { buttonClasses, EmptyState } from '@/components/ui';
import { PublicLayout } from './PublicLayout';

const NOT_FOUND_STATUS = 404;

/* Includes the layout, so callers can render it in place of the page. */
export function PublicNotFound() {
  const { t } = useTranslation();
  const { user } = useAuth();

  return (
    <PublicLayout title={<span className="text-highlight">{NOT_FOUND_STATUS}</span>}>
      <EmptyState
        title={t('public.notFound.title')}
        description={t('public.notFound.description')}
        action={
          <div className="flex flex-wrap gap-2.5">
            <Link to="/" className={buttonClasses()}>
              {t('public.notFound.backToJobs')}
            </Link>
            {!user && (
              <Link to="/candidate/login" className={buttonClasses('secondary')}>
                {t('candidateAuth.publicSignIn')}
              </Link>
            )}
          </div>
        }
      />
    </PublicLayout>
  );
}
