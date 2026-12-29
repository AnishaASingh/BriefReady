import { lazy, Suspense } from 'react';
import { Routes, Route } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppShell } from '../components/layout/AppShell';
import { LoadingState } from '../components/ui/States';

import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import DashboardPage from '../pages/DashboardPage';
import ProjectsPage from '../pages/ProjectsPage';
import CreateProjectPage from '../pages/CreateProjectPage';
import ProjectDetailPage from '../pages/ProjectDetailPage';
import NotFoundPage from '../pages/NotFoundPage';

import RequirementsPage from '../pages/RequirementsPage';
import ValidationScopePage from '../pages/ValidationScopePage';
import ProjectUnderstandingPage from '../pages/ProjectUnderstandingPage';
import ClientDecisionInboxPage from '../pages/ClientDecisionInboxPage';
import BriefApprovalPage from '../pages/BriefApprovalPage';
import ScopeChangePage from '../pages/ScopeChangePage';
import EstimationPage from '../pages/EstimationPage';
import ProjectMonitoringPage from '../pages/ProjectMonitoringPage';

// Code-split standalone public portals and account settings
const ClientReviewPublicPage = lazy(() => import('../pages/ClientReviewPublicPage'));
const BriefApprovalPublicPage = lazy(() => import('../pages/BriefApprovalPublicPage'));
const PublicScopeChangeReviewPage = lazy(() => import('../pages/PublicScopeChangeReviewPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));

function RouteLoader() {
  return <LoadingState label="Loading module..." />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6"><RouteLoader /></div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/client-review/:token" element={<ClientReviewPublicPage />} />
        <Route path="/brief-approval/:token" element={<BriefApprovalPublicPage />} />
        <Route path="/scope-change-review/:token" element={<PublicScopeChangeReviewPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/projects/new" element={<CreateProjectPage />} />
            <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
            <Route path="/requirements" element={<RequirementsPage />} />
            <Route path="/validation" element={<ValidationScopePage />} />
            <Route path="/project-understanding" element={<ProjectUnderstandingPage />} />
            <Route path="/decision-inbox" element={<ClientDecisionInboxPage />} />
            <Route path="/brief-approval" element={<BriefApprovalPage />} />
            <Route path="/scope-changes" element={<ScopeChangePage />} />
            <Route path="/estimation" element={<EstimationPage />} />
            <Route path="/reports" element={<ProjectMonitoringPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
