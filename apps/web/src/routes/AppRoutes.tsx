import type { UserRole } from '@iuccarp/shared';
import { Suspense, lazy, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { useAuth } from '@/features/auth/AuthContext';

const HomePage = lazy(() => import('@/features/home/HomePage').then((m) => ({ default: m.HomePage })));
const AreaDetailPage = lazy(() => import('@/features/home/AreaDetailPage').then((m) => ({ default: m.AreaDetailPage })));
const LoginPage = lazy(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const SignUpPage = lazy(() => import('@/features/auth/SignUpPage').then((m) => ({ default: m.SignUpPage })));
const ConfirmEmailPage = lazy(() =>
  import('@/features/auth/ConfirmEmailPage').then((m) => ({ default: m.ConfirmEmailPage }))
);
const PasswordRecoveryPage = lazy(() =>
  import('@/features/auth/PasswordRecoveryPage').then((m) => ({ default: m.PasswordRecoveryPage }))
);
const PendingVerificationPage = lazy(() =>
  import('@/features/auth/PendingVerificationPage').then((m) => ({
    default: m.PendingVerificationPage,
  }))
);
const ProfilePage = lazy(() =>
  import('@/features/account/ProfilePage').then((m) => ({ default: m.ProfilePage }))
);
const ApprovalQueuePage = lazy(() =>
  import('@/features/admin/ApprovalQueuePage').then((m) => ({ default: m.ApprovalQueuePage }))
);
const PortalHomePage = lazy(() =>
  import('@/features/home/PortalHomePage').then((m) => ({ default: m.PortalHomePage }))
);
const CapstoneArchivePage = lazy(() =>
  import('@/features/capstone/CapstoneArchivePage').then((m) => ({
    default: m.CapstoneArchivePage,
  }))
);
const CapstoneTopicsPage = lazy(() =>
  import('@/features/capstone/CapstoneTopicsPage').then((m) => ({
    default: m.CapstoneTopicsPage,
  }))
);
const IdeaBoardPage = lazy(() =>
  import('@/features/capstone/IdeaBoardPage').then((m) => ({ default: m.IdeaBoardPage }))
);
const ProposalsPage = lazy(() =>
  import('@/features/capstone/ProposalsPage').then((m) => ({ default: m.ProposalsPage }))
);
const SupervisionPage = lazy(() =>
  import('@/features/capstone/SupervisionPage').then((m) => ({ default: m.SupervisionPage }))
);
const ProjectRecordPage = lazy(() =>
  import('@/features/capstone/ProjectRecordPage').then((m) => ({ default: m.ProjectRecordPage }))
);
const PortfolioPage = lazy(() =>
  import('@/features/career/PortfolioPage').then((m) => ({ default: m.PortfolioPage }))
);
const PortfolioViewPage = lazy(() =>
  import('@/features/career/PortfolioViewPage').then((m) => ({ default: m.PortfolioViewPage }))
);
const JobBoardPage = lazy(() =>
  import('@/features/career/JobBoardPage').then((m) => ({ default: m.JobBoardPage }))
);
const ApplyPostingPage = lazy(() =>
  import('@/features/career/ApplyPostingPage').then((m) => ({ default: m.ApplyPostingPage }))
);
const ApplicationsPage = lazy(() =>
  import('@/features/career/ApplicationsPage').then((m) => ({ default: m.ApplicationsPage }))
);
const EmployerPostingsPage = lazy(() =>
  import('@/features/career/EmployerPostingsPage').then((m) => ({
    default: m.EmployerPostingsPage,
  }))
);
const AlumniDirectoryPage = lazy(() =>
  import('@/features/alumni/AlumniDirectoryPage').then((m) => ({
    default: m.AlumniDirectoryPage,
  }))
);
const AlumniProfilePage = lazy(() =>
  import('@/features/alumni/AlumniProfilePage').then((m) => ({
    default: m.AlumniProfilePage,
  }))
);
const MentorshipPage = lazy(() =>
  import('@/features/alumni/MentorshipPage').then((m) => ({ default: m.MentorshipPage }))
);
const MeetupPage = lazy(() =>
  import('@/features/alumni/MeetupPage').then((m) => ({ default: m.MeetupPage }))
);
const FacultyExpertisePage = lazy(() =>
  import('@/features/research/FacultyExpertisePage').then((m) => ({
    default: m.FacultyExpertisePage,
  }))
);
const ResearchOpeningsPage = lazy(() =>
  import('@/features/research/ResearchOpeningsPage').then((m) => ({
    default: m.ResearchOpeningsPage,
  }))
);
const ResearchPiPage = lazy(() =>
  import('@/features/research/ResearchPiPage').then((m) => ({
    default: m.ResearchPiPage,
  }))
);
const AdminAnalyticsPage = lazy(() =>
  import('@/features/admin/AdminAnalyticsPage').then((m) => ({
    default: m.AdminAnalyticsPage,
  }))
);
const AuditLogsPage = lazy(() =>
  import('@/features/dashboard/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);
const MaintenancePage = lazy(() =>
  import('@/features/dashboard/MaintenancePage').then((m) => ({ default: m.MaintenancePage }))
);

function RouteLoading() {
  const { t } = useTranslation('common');
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-muted-foreground">
      {t('loading')}
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { data, isLoading } = useAuth();
  if (isLoading) return <RouteLoading />;
  if (!data) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function RequireActive({ children }: { children: ReactNode }) {
  const { data } = useAuth();
  if (!data) return <Navigate to="/login" replace />;
  if (data.user.status === 'pending_admin') {
    return <Navigate to="/app/pending" replace />;
  }
  if (data.user.status !== 'active') {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RequireRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { data } = useAuth();
  if (!data) return <Navigate to="/login" replace />;
  if (!roles.includes(data.user.role)) {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

function RequireResearcher({ children }: { children: ReactNode }) {
  const { data } = useAuth();
  if (!data) return <Navigate to="/login" replace />;
  if (data.user.role !== 'faculty' || !data.user.isResearcher) {
    return <Navigate to="/app" replace />;
  }
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/areas/:slug" element={<AreaDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/forgot-password" element={<PasswordRecoveryPage />} />

        <Route
          path="/app"
          element={
            <RequireAuth>
              <AppShell />
            </RequireAuth>
          }
        >
          <Route path="pending" element={<PendingVerificationPage />} />
          <Route path="profile" element={<ProfilePage />} />

          <Route
            index
            element={
              <RequireActive>
                <PortalHomePage />
              </RequireActive>
            }
          />
          <Route
            path="audit-logs"
            element={
              <RequireActive>
                <RequireRole roles={['admin', 'maintenance']}>
                  <AuditLogsPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="maintenance"
            element={
              <RequireActive>
                <RequireRole roles={['maintenance']}>
                  <MaintenancePage />
                </RequireRole>
              </RequireActive>
            }
          />

          {/* Phase 2: Capstone routes */}
          <Route
            path="capstone/archive"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <CapstoneArchivePage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="capstone/topics"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <CapstoneTopicsPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="capstone/ideas"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <IdeaBoardPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="capstone/proposals"
            element={
              <RequireActive>
                <RequireRole roles={['student']}>
                  <ProposalsPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="capstone/supervision"
            element={
              <RequireActive>
                <RequireRole roles={['faculty']}>
                  <SupervisionPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="capstone/projects/:proposalId"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <ProjectRecordPage />
                </RequireRole>
              </RequireActive>
            }
          />

          {/* Phase 3: Career routes */}
          <Route
            path="career/portfolio"
            element={
              <RequireActive>
                <RequireRole roles={['student']}>
                  <PortfolioPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="career/portfolio/:studentId"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'employer', 'admin']}>
                  <PortfolioViewPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="career/jobs"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <JobBoardPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="career/jobs/:postingId/apply"
            element={
              <RequireActive>
                <RequireRole roles={['student']}>
                  <ApplyPostingPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="career/applications"
            element={
              <RequireActive>
                <RequireRole roles={['student']}>
                  <ApplicationsPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="career/postings"
            element={
              <RequireActive>
                <RequireRole roles={['employer']}>
                  <EmployerPostingsPage />
                </RequireRole>
              </RequireActive>
            }
          />

          {/* Phase 4: Alumni & Meetup routes */}
          <Route
            path="alumni/directory"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'alumni', 'admin']}>
                  <AlumniDirectoryPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="alumni/profile"
            element={
              <RequireActive>
                <RequireRole roles={['alumni']}>
                  <AlumniProfilePage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="alumni/mentorship"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'alumni']}>
                  <MentorshipPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="alumni/meetup"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'alumni', 'admin']}>
                  <MeetupPage />
                </RequireRole>
              </RequireActive>
            }
          />

          {/* Phase 5: Research Basics & Admin Dashboard routes */}
          <Route
            path="research/expertise"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <FacultyExpertisePage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="research/openings"
            element={
              <RequireActive>
                <RequireRole roles={['student', 'faculty', 'admin']}>
                  <ResearchOpeningsPage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="research/pi"
            element={
              <RequireActive>
                <RequireResearcher>
                  <ResearchPiPage />
                </RequireResearcher>
              </RequireActive>
            }
          />
          <Route
            path="admin/queue"
            element={
              <RequireActive>
                <RequireRole roles={['admin']}>
                  <ApprovalQueuePage />
                </RequireRole>
              </RequireActive>
            }
          />
          <Route
            path="admin/analytics"
            element={
              <RequireActive>
                <RequireRole roles={['admin']}>
                  <AdminAnalyticsPage />
                </RequireRole>
              </RequireActive>
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
