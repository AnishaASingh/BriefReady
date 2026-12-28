/**
 * Central FastAPI REST endpoint definitions for BriefReady (MySQL-backed backend).
 * Base URL configured via VITE_API_BASE_URL (default: http://127.0.0.1:8000/api).
 */
export const ENDPOINTS = {
  HEALTH: '/health',

  AUTH: {
    REGISTER: '/auth/register',
    LOGIN: '/auth/login',
    DEMO_INFO: '/auth/demo-info',
    DEMO_LOGIN: '/auth/demo-login',
    REFRESH: '/auth/refresh',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
  },

  PROJECTS: {
    LIST: '/projects',
    CREATE: '/projects',
    DETAIL: (projectId) => `/projects/${projectId}`,
    UPDATE: (projectId) => `/projects/${projectId}`,
    DELETE: (projectId) => `/projects/${projectId}`,
  },

  DASHBOARD: {
    SUMMARY: '/dashboard/summary',
  },

  // Live backend modules (MySQL-backed FastAPI REST API)
  REQUIREMENTS: {
    ANALYZE: (projectId) => `/projects/${projectId}/requirements/analyze`,
    LATEST: (projectId) => `/projects/${projectId}/requirements`,
    HISTORY: (projectId) => `/projects/${projectId}/requirements/history`,
    DETAIL: (projectId, requirementId) => `/projects/${projectId}/requirements/${requirementId}`,
    UPDATE: (projectId, requirementId) => `/projects/${projectId}/requirements/${requirementId}`,
    AMBIGUITIES: (projectId) => `/projects/${projectId}/ambiguities`,
    UPDATE_AMBIGUITY: (projectId, ambiguityId) => `/projects/${projectId}/ambiguities/${ambiguityId}`,
    MISSING_INFO: (projectId) => `/projects/${projectId}/missing-information`,
    UPDATE_MISSING_INFO: (projectId, itemId) => `/projects/${projectId}/missing-information/${itemId}`,
    IMPORTANT_DECISIONS: (projectId) => `/projects/${projectId}/important-decisions`,
    UPDATE_IMPORTANT_DECISION: (projectId, decisionId) =>
      `/projects/${projectId}/important-decisions/${decisionId}`,
  },
  VALIDATION: {
    OVERVIEW: (projectId) => `/projects/${projectId}/validation`,
    REVIEW_REQUIREMENT: (projectId, requirementId) =>
      `/projects/${projectId}/validation/requirements/${requirementId}/review`,
    REQUIREMENT_REVIEWS: (projectId, requirementId) =>
      `/projects/${projectId}/validation/requirements/${requirementId}/reviews`,
    SCOPE_ITEMS: (projectId) => `/projects/${projectId}/scope-items`,
    SCOPE_ITEM_DETAIL: (projectId, itemId) => `/projects/${projectId}/scope-items/${itemId}`,
    AUDIT: (projectId) => `/projects/${projectId}/validation/audit`,
  },
  UNDERSTANDING: {
    OVERVIEW: (projectId) => `/projects/${projectId}/understanding`,
    GENERATE: (projectId) => `/projects/${projectId}/understanding/generate`,
    RISKS: (projectId) => `/projects/${projectId}/risks`,
    RISK_DETAIL: (projectId, riskId) => `/projects/${projectId}/risks/${riskId}`,
  },
  DECISIONS: {
    GENERATE: (projectId) => `/projects/${projectId}/client-reviews/generate`,
    LIST: (projectId) => `/projects/${projectId}/client-reviews`,
    DETAIL: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}`,
    UPDATE: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}`,
    PUBLISH: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}/publish`,
    REVOKE: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}/revoke`,
    REGENERATE_LINK: (projectId, reviewId) =>
      `/projects/${projectId}/client-reviews/${reviewId}/regenerate-link`,
    RESPONSES: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}/responses`,
    AUDIT: (projectId, reviewId) => `/projects/${projectId}/client-reviews/${reviewId}/audit`,
    PUBLIC_GET: (token) => `/public/client-reviews/${token}`,
    PUBLIC_SAVE: (token) => `/public/client-reviews/${token}/responses`,
    PUBLIC_SUBMIT: (token) => `/public/client-reviews/${token}/submit`,
  },
  BRIEFS: {
    RECONCILIATION: (projectId) => `/projects/${projectId}/reconciliation`,
    RECONCILE_ONE: (projectId, responseId) => `/projects/${projectId}/reconciliation/${responseId}`,
    GENERATE: (projectId) => `/projects/${projectId}/briefs/generate`,
    LIST: (projectId) => `/projects/${projectId}/briefs`,
    DETAIL: (projectId, briefId) => `/projects/${projectId}/briefs/${briefId}`,
    UPDATE: (projectId, briefId) => `/projects/${projectId}/briefs/${briefId}`,
    PUBLISH: (projectId, briefId) => `/projects/${projectId}/briefs/${briefId}/publish`,
    REGENERATE_LINK: (projectId, briefId) =>
      `/projects/${projectId}/briefs/${briefId}/regenerate-link`,
    REVOKE: (projectId, briefId) => `/projects/${projectId}/briefs/${briefId}/revoke`,
    EXPORT_HTML: (projectId, briefId) => `/projects/${projectId}/briefs/${briefId}/export-html`,
    PUBLIC_GET: (token) => `/public/briefs/${token}`,
    PUBLIC_APPROVE: (token) => `/public/briefs/${token}/approve`,
    PUBLIC_REQUEST_CHANGES: (token) => `/public/briefs/${token}/request-changes`,
  },
  SCOPE_CHANGES: {
    LIST: (projectId) => `/projects/${projectId}/scope-changes`,
    CREATE: (projectId) => `/projects/${projectId}/scope-changes`,
    DETAIL: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}`,
    ANALYZE: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/analyze`,
    UPDATE_ITEM: (projectId, changeId, itemId) =>
      `/projects/${projectId}/scope-changes/${changeId}/items/${itemId}`,
    REVIEW: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/review`,
    ESTIMATE: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/estimate`,
    PUBLISH: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/publish`,
    REVOKE: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/revoke`,
    AUDIT: (projectId, changeId) => `/projects/${projectId}/scope-changes/${changeId}/audit`,
    PUBLIC_GET: (token) => `/public/scope-change-reviews/${token}`,
    PUBLIC_APPROVE: (token) => `/public/scope-change-reviews/${token}/approve`,
    PUBLIC_REJECT: (token) => `/public/scope-change-reviews/${token}/reject`,
    PUBLIC_CLARIFY: (token) => `/public/scope-change-reviews/${token}/request-clarification`,
  },
  MONITORING: {
    OVERVIEW: (projectId) => `/projects/${projectId}/monitoring`,
    ACTIVITY: (projectId, limit = 100) => `/projects/${projectId}/monitoring/activity?limit=${limit}`,
    REPORT: (projectId, reportType) => `/projects/${projectId}/reports/${reportType}`,
    EXPORT_CSV: (projectId, reportType) => `/projects/${projectId}/reports/${reportType}/export-csv`,
  },
  ESTIMATIONS: {
    GENERATE: (projectId) => `/projects/${projectId}/estimations/generate`,
    LIST: (projectId) => `/projects/${projectId}/estimations`,
    LATEST: (projectId) => `/projects/${projectId}/estimations/latest`,
    DETAIL: (projectId, estimationId) => `/projects/${projectId}/estimations/${estimationId}`,
    ADJUST: (projectId, estimationId) => `/projects/${projectId}/estimations/${estimationId}`,
    EXPORT_CSV: (projectId, estimationId) => `/projects/${projectId}/estimations/${estimationId}/export-csv`,
    DELETE: (projectId, estimationId) => `/projects/${projectId}/estimations/${estimationId}`,
  },
  NOTIFICATIONS: {
    STATUS: '/notifications/status',
    LIST: (projectId, limit = 50) => `/projects/${projectId}/notifications?limit=${limit}`,
    SEND: (projectId) => `/projects/${projectId}/notifications/send`,
  },
};
