import { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react';
import { authService, projectService, dashboardService } from '../api/services';
import { registerUnauthorizedHandler, setAccessToken } from '../api/axiosClient';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  // === REAL AUTH STATE (HttpOnly refresh cookie + in-memory access token) ===
  const [authUser, setAuthUser] = useState(null);
  const [authStatus, setAuthStatus] = useState('loading'); // loading | authenticated | unauthenticated

  // === REAL MYSQL-BACKED PROJECT & DASHBOARD STATE ===
  const [projects, setProjects] = useState([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState(null);
  const [activeProjectId, setActiveProjectId] = useState(null);

  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState(null);

  const [apiHealth, setApiHealth] = useState({ status: 'checking', database: 'unknown' });

  // === UI STATE ===
  const [theme, setTheme] = useState('light');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const addToast = useCallback((message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const data = await dashboardService.healthCheck();
      setApiHealth(data);
      return data;
    } catch {
      const offline = { status: 'offline', database: 'unavailable' };
      setApiHealth(offline);
      return offline;
    }
  }, []);

  const fetchProjects = useCallback(async (params = {}) => {
    setProjectsLoading(true);
    setProjectsError(null);
    try {
      const data = await projectService.list(params);
      setProjects(data);
      setActiveProjectId((prev) => {
        if (prev && data.some((p) => p.id === prev)) return prev;
        return data[0]?.id ?? null;
      });
      return data;
    } catch (err) {
      setProjectsError(err.message || 'Unable to load projects from the server.');
      return [];
    } finally {
      setProjectsLoading(false);
    }
  }, []);

  const fetchDashboardSummary = useCallback(async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const data = await dashboardService.getSummary();
      setDashboardSummary(data);
      return data;
    } catch (err) {
      setDashboardError(err.message || 'Unable to load dashboard summary.');
      return null;
    } finally {
      setDashboardLoading(false);
    }
  }, []);

  // Register global 401 handler for expired sessions
  useEffect(() => {
    registerUnauthorizedHandler(() => {
      setAccessToken(null);
      setAuthUser(null);
      setAuthStatus('unauthenticated');
      setProjects([]);
      setDashboardSummary(null);
      setActiveProjectId(null);
    });
  }, []);

  // Silent session restoration via HttpOnly refresh cookie on app boot
  useEffect(() => {
    let mounted = true;
    (async () => {
      checkHealth();
      try {
        const data = await authService.refresh();
        if (!mounted) return;
        setAuthUser(data.user);
        setAuthStatus('authenticated');
      } catch {
        if (!mounted) return;
        setAccessToken(null);
        setAuthUser(null);
        setAuthStatus('unauthenticated');
      }
    })();
    return () => {
      mounted = false;
    };
  }, [checkHealth]);

  // Load real projects & dashboard summary when authenticated
  useEffect(() => {
    if (authStatus === 'authenticated') {
      fetchProjects();
      fetchDashboardSummary();
    }
  }, [authStatus, fetchProjects, fetchDashboardSummary]);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      setAuthUser(data.user);
      setAuthStatus('authenticated');
      addToast(`Welcome back, ${data.user.full_name}.`, 'success');
      return data.user;
    },
    [addToast]
  );

  const demoLogin = useCallback(async () => {
    const data = await authService.demoLogin();
    setAuthUser(data.user);
    setAuthStatus('authenticated');
    addToast('Entered the isolated Demo Workspace.', 'success');
    return data.user;
  }, [addToast]);

  const register = useCallback(
    async (payload) => {
      const data = await authService.register(payload);
      setAuthUser(data.user);
      setAuthStatus('authenticated');
      addToast(`Account created. Welcome to BriefReady, ${data.user.full_name}.`, 'success');
      return data.user;
    },
    [addToast]
  );

  const logout = useCallback(async () => {
    await authService.logout();
    setAuthUser(null);
    setAuthStatus('unauthenticated');
    setProjects([]);
    setDashboardSummary(null);
    setActiveProjectId(null);
    addToast('Signed out successfully.', 'info');
  }, [addToast]);

  // Real project CRUD backed by FastAPI + MySQL
  const createProject = useCallback(
    async (payload) => {
      const created = await projectService.create(payload);
      setProjects((prev) => [created, ...prev]);
      setActiveProjectId(created.id);
      fetchDashboardSummary();
      addToast(`Project "${created.project_name}" saved.`, 'success');
      return created;
    },
    [fetchDashboardSummary, addToast]
  );

  const updateProjectRecord = useCallback(
    async (projectId, payload) => {
      const updated = await projectService.update(projectId, payload);
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      fetchDashboardSummary();
      addToast('Project details updated (original request preserved).', 'success');
      return updated;
    },
    [fetchDashboardSummary, addToast]
  );

  const deleteProjectRecord = useCallback(
    async (projectId) => {
      await projectService.remove(projectId);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
      setActiveProjectId((prev) => (prev === projectId ? null : prev));
      fetchDashboardSummary();
      addToast('Project deleted.', 'info');
    },
    [fetchDashboardSummary, addToast]
  );

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0] || null,
    [projects, activeProjectId]
  );

  const value = {
    // Auth
    authUser,
    authStatus,
    login,
    demoLogin,
    register,
    logout,
    // Real backend projects & dashboard
    projects,
    projectsLoading,
    projectsError,
    fetchProjects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    createProject,
    updateProjectRecord,
    deleteProjectRecord,
    dashboardSummary,
    dashboardLoading,
    dashboardError,
    fetchDashboardSummary,
    apiHealth,
    checkHealth,
    // UI state
    theme,
    toggleTheme,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    globalSearch,
    setGlobalSearch,
    toasts,
    addToast,
    dismissToast,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
