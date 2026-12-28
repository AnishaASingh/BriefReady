import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { AppShell } from '../components/layout/AppShell';
import { LoadingState } from '../components/ui/States';

import LoginPage from '../pages/LoginPage';
import RegisterPage from '../pages/RegisterPage';
import DashboardPage from '../pages/DashboardPage';
import ProjectsPage from '../pages/ProjectsPage';
import CreateProjectPage from '../pages/CreateProjectPage';
import ProjectDetailPage from '../pages/ProjectDetailPage';
import NotFoundPage from '../pages/NotFoundPage';

// Code-split heavier modules and public portals for faster initial load
const RequirementsPage = lazy(() => import('../pages/RequirementsPage'));
const ValidationScopePage = lazy(() => import('../pages/ValidationScopePage'));
const ProjectUnderstandingPage = lazy(() => import('../pages/ProjectUnderstandingPage'));
const ClientDecisionInboxPage = lazy(() => import('../pages/ClientDecisionInboxPage'));
const ClientReviewPublicPage = lazy(() => import('../pages/ClientReviewPublicPage'));
const BriefApprovalPage = lazy(() => import('../pages/BriefApprovalPage'));
const BriefApprovalPublicPage = lazy(() => import('../pages/BriefApprovalPublicPage'));
const ScopeChangePage = lazy(() => import('../pages/ScopeChangePage'));
const PublicScopeChangeReviewPage = lazy(() => import('../pages/PublicScopeChangeReviewPage'));
const EstimationPage = lazy(() => import('../pages/EstimationPage'));
const ProjectMonitoringPage = lazy(() => import('../pages/ProjectMonitoringPage'));
const SettingsPage = lazy(() => import('../pages/SettingsPage'));

function RouteLoader() {
  return <LoadingState label="Loading module..." />;
}

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg-canvas)] flex items-center justify-center p-6"><RouteLoader /></div>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/client-review/:token" element={<ClientReviewPublicPage />} />
        <Route path="/brief-approval/:token" element={<BriefApprovalPublicPage />} />
        <Route path="/scope-change-review/:token" element={<PublicScopeChangeReviewPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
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
