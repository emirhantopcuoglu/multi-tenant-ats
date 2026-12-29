import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { FullPageSpinner } from '@/app/auth/FullPageSpinner';
import { RequireAuth } from '@/app/auth/RequireAuth';
import { RequireCandidateAuth } from '@/app/auth/RequireCandidateAuth';
import { RequireActiveCandidate } from '@/app/auth/RequireActiveCandidate';
import { RequireRole } from '@/app/auth/RequireRole';
import { SignInPage } from '@/features/auth/pages/SignInPage';
import { SignUpPage } from '@/features/auth/pages/SignUpPage';
import { AcceptInvitationPage } from '@/features/auth/pages/AcceptInvitationPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ConfirmEmailPage } from '@/features/auth/pages/ConfirmEmailPage';
import { MarketplacePage } from '@/features/public/MarketplacePage';
import { PublicCareersPage } from '@/features/public/PublicCareersPage';
import { PublicJobDetailPage } from '@/features/public/PublicJobDetailPage';
import { PublicNotFound } from '@/features/public/components/PublicNotFound';
import { PublicApplyPage } from '@/features/public/PublicApplyPage';
import { ConfirmEmailChangePage } from '@/features/candidates/pages/ConfirmEmailChangePage';
import { CandidateVerifyEmailPage } from '@/features/candidates/pages/CandidateVerifyEmailPage';

/* Visitors only download the public pages. The rest comes in three files when it is first opened; the
   router keeps the current page on screen meanwhile. */
const companyPages = () => import('@/app/pages/companyPages');
const AppShell = lazy(async () => ({ default: (await companyPages()).AppShell }));
const CandidateSearchPage = lazy(async () => ({ default: (await companyPages()).CandidateSearchPage }));
const JobsPage = lazy(async () => ({ default: (await companyPages()).JobsPage }));
const JobFormPage = lazy(async () => ({ default: (await companyPages()).JobFormPage }));
const ApplicationsPage = lazy(async () => ({ default: (await companyPages()).ApplicationsPage }));
const ApplicationCandidateProfilePage = lazy(async () => ({ default: (await companyPages()).ApplicationCandidateProfilePage }));
const ApplicationDetailPage = lazy(async () => ({ default: (await companyPages()).ApplicationDetailPage }));
const InterviewsPage = lazy(async () => ({ default: (await companyPages()).InterviewsPage }));
const InterviewDetailPage = lazy(async () => ({ default: (await companyPages()).InterviewDetailPage }));
const OverviewPage = lazy(async () => ({ default: (await companyPages()).OverviewPage }));
const SettingsPage = lazy(async () => ({ default: (await companyPages()).SettingsPage }));
const CompanyNotificationsPage = lazy(async () => ({ default: (await companyPages()).CompanyNotificationsPage }));

const candidatePages = () => import('@/app/pages/candidatePages');
const CandidateApplicationsPage = lazy(async () => ({ default: (await candidatePages()).CandidateApplicationsPage }));
const CandidateApplicationDetailPage = lazy(async () => ({ default: (await candidatePages()).CandidateApplicationDetailPage }));
const CandidateInterviewsPage = lazy(async () => ({ default: (await candidatePages()).CandidateInterviewsPage }));
const CandidateNotificationsPage = lazy(async () => ({ default: (await candidatePages()).CandidateNotificationsPage }));
const CandidateSettingsPage = lazy(async () => ({ default: (await candidatePages()).CandidateSettingsPage }));
const CandidateProfilePage = lazy(async () => ({ default: (await candidatePages()).CandidateProfilePage }));
const CandidateReactivatePage = lazy(async () => ({ default: (await candidatePages()).CandidateReactivatePage }));
const CandidateCancelDeletionPage = lazy(async () => ({ default: (await candidatePages()).CandidateCancelDeletionPage }));

const InterviewRoomPage = lazy(async () => ({
  default: (await import('@/features/interview-room/InterviewRoomPage')).InterviewRoomPage,
}));

/* The component gallery is a development tool, so the production build leaves it out. */
const PlaygroundPage = import.meta.env.DEV
  ? lazy(async () => ({ default: (await import('@/features/playground/PlaygroundPage')).PlaygroundPage }))
  : null;

/* Authenticated screens nest under RequireAuth → AppShell; role-restricted ones nest again under
   RequireRole. */
export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route path="/" element={<MarketplacePage />} />

        <Route path="/login" element={<SignInPage audience="company" />} />
        <Route path="/register" element={<SignUpPage audience="company" />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
        {/* Both paths are reserved in SlugPolicy so a company slug can't shadow them. */}
        <Route path="/forgot-password" element={<ForgotPasswordPage audience="company" />} />
        <Route path="/reset-password" element={<ResetPasswordPage audience="company" />} />
        <Route path="/candidate/login" element={<SignInPage audience="candidate" />} />
        <Route path="/candidate/register" element={<SignUpPage audience="candidate" />} />
        <Route path="/candidate/confirm-email" element={<ConfirmEmailChangePage />} />
        {/* Anonymous: opened from an email client with no session; the token is the credential. */}
        <Route path="/candidate/verify-email" element={<CandidateVerifyEmailPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/candidate/forgot-password" element={<ForgotPasswordPage audience="candidate" />} />
        <Route path="/candidate/reset-password" element={<ResetPasswordPage audience="candidate" />} />
        {PlaygroundPage && <Route path="/playground" element={<PlaygroundPage />} />}
        {/* Either a candidate or a company interviewer may open it; the page checks which. */}
        <Route path="/interview-room/:roomToken" element={<InterviewRoomPage />} />

        <Route element={<RequireCandidateAuth />}>
          {/* Outside RequireActiveCandidate: the one screen a frozen or deleting account may see. */}
          <Route path="/candidate/reactivate" element={<CandidateReactivatePage />} />
          <Route path="/candidate/cancel-deletion" element={<CandidateCancelDeletionPage />} />
          <Route element={<RequireActiveCandidate />}>
            <Route path="/candidate/applications" element={<CandidateApplicationsPage />} />
            <Route path="/candidate/applications/:id" element={<CandidateApplicationDetailPage />} />
            <Route path="/candidate/interviews" element={<CandidateInterviewsPage />} />
            <Route path="/candidate/notifications" element={<CandidateNotificationsPage />} />
            <Route path="/candidate/profile" element={<CandidateProfilePage />} />
            <Route path="/candidate/settings" element={<CandidateSettingsPage />} />
            {/* The settings had tabs before; old links still work. */}
            <Route path="/candidate/settings/profile" element={<Navigate to="/candidate/profile" replace />} />
            <Route path="/candidate/settings/*" element={<Navigate to="/candidate/settings" replace />} />
          </Route>
        </Route>

        {/* Careers pages. Static routes outrank these dynamic patterns, so they only match a tenant slug. */}
        <Route path="/:slug" element={<PublicCareersPage />} />
        <Route path="/:slug/jobs/:jobSlug" element={<PublicJobDetailPage />} />
        <Route path="/:slug/jobs/:jobSlug/apply" element={<PublicApplyPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<OverviewPage />} />
            <Route path="/notifications" element={<CompanyNotificationsPage />} />
            <Route path="/jobs" element={<JobsPage />} />
            <Route path="/jobs/new" element={<JobFormPage />} />
            <Route path="/jobs/:id/edit" element={<JobFormPage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/applications/:id" element={<ApplicationDetailPage />} />
            <Route path="/applications/:id/profile" element={<ApplicationCandidateProfilePage />} />
            <Route path="/interviews" element={<InterviewsPage />} />
            <Route path="/interviews/:id" element={<InterviewDetailPage />} />
            <Route path="/candidates" element={<CandidateSearchPage />} />
            <Route element={<RequireRole roles={['Admin']} />}>
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<PublicNotFound />} />
      </Routes>
    </Suspense>
  );
}
