import { Briefcase, CalendarDays, FileText, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TabBar } from '@/components/layout/TabBar';

export function CandidateTabBar() {
  const { t } = useTranslation();

  return (
    <TabBar
      items={[
        { to: '/', label: t('nav.jobs'), Icon: Briefcase },
        { to: '/candidate/applications', label: t('candidateAuth.myApplications'), Icon: FileText },
        { to: '/candidate/interviews', label: t('candidateAuth.myInterviews'), Icon: CalendarDays },
        { to: '/candidate/profile', label: t('candidateProfile.title'), Icon: UserRound },
      ]}
    />
  );
}
