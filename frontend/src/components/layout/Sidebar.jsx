import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  FolderKanban,
  BrainCircuit,
  ShieldCheck,
  Compass,
  Inbox,
  FileCheck2,
  GitCompareArrows,
  BarChart3,
  Calculator,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useApp } from '../../context/AppContext';

export const NAV_SECTIONS = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, status: 'live' },
      { to: '/projects', label: 'My Projects', icon: FolderKanban, status: 'live', badgeKey: 'projects' },
    ],
  },
  {
    label: 'Clarity Pipeline',
    items: [
      { to: '/requirements', label: 'Requirement Intelligence', icon: BrainCircuit, status: 'live' },
      { to: '/validation', label: 'Validation & Scope', icon: ShieldCheck, status: 'live' },
      { to: '/project-understanding', label: 'Project Understanding', icon: Compass, status: 'live' },
      { to: '/decision-inbox', label: 'Client Review', icon: Inbox, status: 'live' },
    ],
  },
  {
    label: 'Delivery & Planning',
    items: [
      { to: '/brief-approval', label: 'Project Brief', icon: FileCheck2, status: 'live' },
      { to: '/scope-changes', label: 'Scope Changes', icon: GitCompareArrows, status: 'live' },
      { to: '/estimation', label: 'Estimation', icon: Calculator, status: 'live' },
      { to: '/reports', label: 'Monitoring & Reports', icon: BarChart3, status: 'live' },
    ],
  },
  {
    label: 'Account',
    items: [{ to: '/settings', label: 'Settings', icon: Settings, status: 'live' }],
  },
];

function getInitials(name) {
  if (!name) return 'BR';
  const parts = name.trim().split(/\s+/);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
    : parts[0].slice(0, 2).toUpperCase();
}

function SidebarContent({ collapsed, onNavigate, isMobile = false }) {
  const navigate = useNavigate();
  const { projects, apiHealth, authUser, logout, setSidebarCollapsed } = useApp();

  const dbConnected = apiHealth?.status === 'ok' && apiHealth?.database === 'connected';
  const apiReachable = apiHealth?.status === 'ok' || apiHealth?.status === 'degraded';

  const badges = { projects: projects.length };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex h-full flex-col">
      {/* Top brand bar */}
      <div
        className={`flex items-center h-16 px-4 shrink-0 ${
          collapsed && !isMobile ? 'justify-center' : 'justify-between'
        }`}
      >
        <BrandLogo collapsed={collapsed && !isMobile} />
        {isMobile ? (
          <button
            type="button"
            onClick={onNavigate}
            className="p-1.5 rounded-lg br-text-muted hover:bg-[var(--bg-hover)] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 rounded-lg br-text-muted hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            </button>
          )
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-6" aria-label="Main navigation">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            {(!collapsed || isMobile) && (
              <div className="px-2.5 mb-2 br-label-eyebrow">{section.label}</div>
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const badgeCount = item.badgeKey ? badges[item.badgeKey] : 0;
                return (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      onClick={isMobile ? onNavigate : undefined}
                      title={collapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        `relative group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors duration-150 br-focus ${
                          collapsed && !isMobile ? 'justify-center' : 'justify-between'
                        } ${
                          isActive
                            ? 'br-text-primary'
                            : 'br-text-secondary hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId={isMobile ? 'sidebar-active-mobile' : 'sidebar-active-desktop'}
                              transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                              className="absolute inset-0 rounded-lg bg-[var(--bg-surface)] border br-border shadow-xs"
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-colors ${
                                isActive
                                  ? 'text-[var(--brand-primary)]'
                                  : 'opacity-80 group-hover:opacity-100'
                              }`}
                              strokeWidth={isActive ? 2.1 : 1.75}
                            />
                            {(!collapsed || isMobile) && (
                              <span className="truncate">{item.label}</span>
                            )}
                          </span>
                          {(!collapsed || isMobile) && badgeCount > 0 && (
                            <span className="relative z-10 text-[11px] font-mono tabular-nums br-text-muted shrink-0">
                              {badgeCount}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ul>
            {section.label === 'Account' && (
              <button
                type="button"
                onClick={handleSignOut}
                title={collapsed && !isMobile ? 'Logout' : undefined}
                className={`mt-0.5 w-full group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium br-text-secondary hover:bg-[#FEF3F2] hover:text-[#B42318] dark:hover:bg-rose-500/10 transition-colors cursor-pointer br-focus ${
                  collapsed && !isMobile ? 'justify-center' : ''
                }`}
              >
                <LogOut className="h-4 w-4 shrink-0 opacity-80 group-hover:opacity-100" strokeWidth={1.75} />
                {(!collapsed || isMobile) && <span>Logout</span>}
              </button>
            )}
          </div>
        ))}
      </nav>

      {/* Expand toggle when collapsed */}
      {!isMobile && collapsed && (
        <div className="p-3 border-t br-border flex justify-center">
          <button
            type="button"
            onClick={() => setSidebarCollapsed(false)}
            className="p-2 rounded-lg br-text-muted hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Bottom user profile & subtle connectivity dot */}
      <div className="border-t br-border p-3 shrink-0 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="flex items-center gap-2 px-2 py-1 text-[11px] br-text-muted">
            <span
              className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                dbConnected ? 'bg-[#12B76A]' : apiReachable ? 'bg-[#F79009]' : 'bg-[#F04438]'
              }`}
            />
            <span className="truncate">
              {dbConnected ? 'Database connected' : apiReachable ? 'Database unavailable' : 'API offline'}
            </span>
          </div>
        )}

        <div
          className={`flex items-center gap-2.5 rounded-lg p-1.5 ${
            collapsed && !isMobile ? 'justify-center' : 'justify-between'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              navigate('/settings');
              if (isMobile) onNavigate?.();
            }}
            className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition-opacity cursor-pointer"
          >
            <div className="h-8 w-8 rounded-full bg-[var(--text-primary)] text-[var(--bg-surface)] text-[11px] font-semibold flex items-center justify-center shrink-0">
              {getInitials(authUser?.full_name)}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-semibold br-text-primary truncate">
                  {authUser?.full_name || 'User'}
                </div>
                <div className="text-[11px] br-text-muted truncate">{authUser?.email || ''}</div>
              </div>
            )}
          </button>
          {(!collapsed || isMobile) && (
            <button
              type="button"
              onClick={handleSignOut}
              className="p-1.5 rounded-lg br-text-muted hover:text-[#B42318] hover:bg-[#FEF3F2] dark:hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function Sidebar() {
  const { sidebarCollapsed, mobileMenuOpen, setMobileMenuOpen } = useApp();

  return (
    <>
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 border-r br-border bg-[var(--bg-sidebar)] transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[258px]'
        }`}
      >
        <SidebarContent collapsed={sidebarCollapsed} />
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-[272px] max-w-[85vw] bg-[var(--bg-sidebar)] border-r br-border h-full shadow-xl z-10">
            <SidebarContent collapsed={false} isMobile onNavigate={() => setMobileMenuOpen(false)} />
          </aside>
        </div>
      )}
    </>
  );
}
