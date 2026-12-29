import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from '@/app/auth/RequireAuth';
import { RequireCandidateAuth } from '@/app/auth/RequireCandidateAuth';
import { RequireActiveCandidate } from '@/app/auth/RequireActiveCandidate';
import { RequireRole } from '@/app/auth/RequireRole';
import { AppShell } from '@/components/layout/AppShell';
import { CandidateSearchPage } from '@/features/candidate-search/CandidateSearchPage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { JobFormPage } from '@/features/jobs/JobFormPage';
import { ApplicationsPage } from '@/features/applications/ApplicationsPage';
import { ApplicationCandidateProfilePage } from '@/features/applications/ApplicationCandidateProfilePage';
import { ApplicationDetailPage } from '@/features/applications/ApplicationDetailPage';
import { InterviewsPage } from '@/features/interviews/InterviewsPage';
import { InterviewDetailPage } from '@/features/interviews/InterviewDetailPage';
import { OverviewPage } from '@/features/dashboard/OverviewPage';
import { LoginPage } from '@/features/auth/pages/LoginPage';
import { RegisterPage } from '@/features/auth/pages/RegisterPage';
import { AcceptInvitationPage } from '@/features/auth/pages/AcceptInvitationPage';
import { ForgotPasswordPage } from '@/features/auth/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/features/auth/pages/ResetPasswordPage';
import { ConfirmEmailPage } from '@/features/auth/pages/ConfirmEmailPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { MarketplacePage } from '@/features/public/MarketplacePage';
import { PublicCareersPage } from '@/features/public/PublicCareersPage';
import { PublicJobDetailPage } from '@/features/public/PublicJobDetailPage';
import { PublicNotFound } from '@/features/public/components/PublicNotFound';
import { PublicApplyPage } from '@/features/public/PublicApplyPage';
import { PlaygroundPage } from '@/features/playground/PlaygroundPage';
import { CandidateLoginPage } from '@/features/candidates/pages/CandidateLoginPage';
import { CandidateRegisterPage } from '@/features/candidates/pages/CandidateRegisterPage';
import { ConfirmEmailChangePage } from '@/features/candidates/pages/ConfirmEmailChangePage';
import { CandidateForgotPasswordPage } from '@/features/candidates/pages/CandidateForgotPasswordPage';
import { CandidateResetPasswordPage } from '@/features/candidates/pages/CandidateResetPasswordPage';
import { CandidateVerifyEmailPage } from '@/features/candidates/pages/CandidateVerifyEmailPage';
import { CandidateApplicationsPage } from '@/features/candidates/pages/CandidateApplicationsPage';
import { CandidateApplicationDetailPage } from '@/features/candidates/pages/CandidateApplicationDetailPage';
import { CandidateInterviewsPage } from '@/features/candidates/pages/CandidateInterviewsPage';
import { InterviewRoomPage } from '@/features/interview-room/InterviewRoomPage';
import { CandidateNotificationsPage } from '@/features/notifications/pages/CandidateNotificationsPage';
import { CandidateSettingsPage } from '@/features/candidates/pages/CandidateSettingsPage';
import { CandidateProfilePage } from '@/features/candidates/pages/CandidateProfilePage';
import { CandidateSecuritySettingsTab } from '@/features/candidates/pages/CandidateSecuritySettingsTab';
import { CandidateAccountSettingsTab } from '@/features/candidates/pages/CandidateAccountSettingsTab';
import { CandidateReactivatePage } from '@/features/candidates/pages/CandidateReactivatePage';
import { CandidateCancelDeletionPage } from '@/features/candidates/pages/CandidateCancelDeletionPage';
import { CompanyNotificationsPage } from '@/features/notifications/pages/CompanyNotificationsPage';

/* Authenticated screens nest under RequireAuth → AppShell; role-restricted ones nest again under
   RequireRole. /playground is a public dev gallery. */
export default function App() {
  return (
    <Routes>
      <Route path="/" element={<MarketplacePage />} />

      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      {/* Both paths are reserved in SlugPolicy so a company slug can't shadow them. */}
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/candidate/login" element={<CandidateLoginPage />} />
      <Route path="/candidate/register" element={<CandidateRegisterPage />} />
      <Route path="/candidate/confirm-email" element={<ConfirmEmailChangePage />} />
      {/* Anonymous: opened from an email client with no session; the token is the credential. */}
      <Route path="/candidate/verify-email" element={<CandidateVerifyEmailPage />} />
      <Route path="/confirm-email" element={<ConfirmEmailPage />} />
      <Route path="/candidate/forgot-password" element={<CandidateForgotPasswordPage />} />
      <Route path="/candidate/reset-password" element={<CandidateResetPasswordPage />} />
      <Route path="/playground" element={<PlaygroundPage />} />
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
          <Route path="/candidate/settings" element={<CandidateSettingsPage />}>
            <Route index element={<Navigate to="security" replace />} />
            {/* The profile had its own tab here before; old links still land on it. */}
            <Route path="profile" element={<Navigate to="/candidate/profile" replace />} />
            <Route path="security" element={<CandidateSecuritySettingsTab />} />
            <Route path="account" element={<CandidateAccountSettingsTab />} />
          </Route>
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
  );
}
