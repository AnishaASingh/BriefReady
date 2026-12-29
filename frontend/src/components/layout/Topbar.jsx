import { useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Menu, Plus, Sun, Moon } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SearchBar } from '../ui/SearchBar';
import { Button } from '../ui/Button';
import { Breadcrumbs } from '../ui/PageHeader';

const ROUTE_META = [
  { match: /^\/dashboard$/, title: 'Dashboard', crumbs: [{ label: 'Workspace' }, { label: 'Dashboard' }] },
  { match: /^\/projects\/new$/, title: 'New Project', crumbs: [{ label: 'My Projects', to: '/projects' }, { label: 'New Project' }] },
  { match: /^\/projects\/[^/]+$/, title: 'Project Workspace', crumbs: [{ label: 'My Projects', to: '/projects' }, { label: 'Workspace' }] },
  { match: /^\/projects$/, title: 'My Projects', crumbs: [{ label: 'Workspace' }, { label: 'My Projects' }] },
  { match: /^\/requirements$/, title: 'Requirement Intelligence', crumbs: [{ label: 'Clarity Pipeline' }, { label: 'Requirement Intelligence' }] },
  { match: /^\/validation$/, title: 'Validation & Scope', crumbs: [{ label: 'Clarity Pipeline' }, { label: 'Validation & Scope' }] },
  { match: /^\/project-understanding$/, title: 'Project Understanding', crumbs: [{ label: 'Clarity Pipeline' }, { label: 'Project Understanding' }] },
  { match: /^\/decision-inbox$/, title: 'Client Review', crumbs: [{ label: 'Clarity Pipeline' }, { label: 'Client Review' }] },
  { match: /^\/brief-approval$/, title: 'Project Brief', crumbs: [{ label: 'Delivery & Planning' }, { label: 'Project Brief' }] },
  { match: /^\/scope-changes$/, title: 'Scope Changes', crumbs: [{ label: 'Delivery & Planning' }, { label: 'Scope Changes' }] },
  { match: /^\/estimation$/, title: 'Estimation', crumbs: [{ label: 'Delivery & Planning' }, { label: 'Estimation' }] },
  { match: /^\/reports$/, title: 'Monitoring & Reports', crumbs: [{ label: 'Delivery & Planning' }, { label: 'Monitoring & Reports' }] },
  { match: /^\/settings$/, title: 'Settings', crumbs: [{ label: 'Account' }, { label: 'Settings' }] },
];

export function Topbar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { authUser, theme, toggleTheme, setMobileMenuOpen, globalSearch, setGlobalSearch } = useApp();

  const meta = useMemo(
    () => ROUTE_META.find((r) => r.match.test(location.pathname)) || { title: 'BriefReady', crumbs: [{ label: 'Workspace' }] },
    [location.pathname]
  );

  const handleSearchKey = (e) => {
    if (e.key === 'Enter' && globalSearch.trim() && location.pathname !== '/projects') {
      navigate('/projects');
    }
  };

  return (
    <header className="sticky top-0 z-20 h-16 border-b br-border bg-[var(--bg-canvas)]/92 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="lg:hidden p-1.5 -ml-1 rounded-lg br-text-secondary hover:bg-[var(--bg-hover)] cursor-pointer shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <div className="hidden sm:block">
            <Breadcrumbs items={meta.crumbs} />
          </div>
          <span className="sm:hidden text-sm font-semibold br-text-primary truncate block">
            {meta.title}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {authUser?.is_demo && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-soft-border)] bg-[var(--brand-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-text)] whitespace-nowrap"
            title="You are exploring the isolated BriefReady Demo Workspace"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-primary)]" />
            <span className="hidden sm:inline">Demo Workspace</span>
            <span className="sm:hidden">Demo</span>
          </span>
        )}
        <div className="hidden md:block w-56 lg:w-64" onKeyDown={handleSearchKey}>
          <SearchBar
            value={globalSearch}
            onChange={setGlobalSearch}
            placeholder="Find a project..."
          />
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="p-2 rounded-lg br-text-secondary hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors cursor-pointer br-focus"
          title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
        >
          {theme === 'light' ? <Moon className="h-4 w-4" strokeWidth={1.8} /> : <Sun className="h-4 w-4" strokeWidth={1.8} />}
        </button>

        {location.pathname !== '/projects/new' && (
          <Button size="sm" icon={Plus} onClick={() => navigate('/projects/new')}>
            <span className="hidden sm:inline">New Project</span>
          </Button>
        )}
      </div>
    </header>
  );
}
