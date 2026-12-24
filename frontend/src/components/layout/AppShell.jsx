import { Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { ToastContainer } from '../ui/ToastContainer';
import { useApp } from '../../context/AppContext';
import { EASE_PREMIUM } from '../ui/MotionPrimitives';

export function AppShell() {
  const { sidebarCollapsed } = useApp();
  const location = useLocation();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] br-text-primary">
      <Sidebar />
      <div
        className={`flex flex-col min-h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-[258px]'
        }`}
      >
        <Topbar />
        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-7">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.2, ease: EASE_PREMIUM }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t br-border px-4 sm:px-6 lg:px-8 py-4 text-[11px] br-text-muted flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="br-text-secondary font-semibold">BriefReady</strong> · From Vague Requests to Verified Project Clarity
          </span>
          <span>All 8 core modules backed by FastAPI &amp; MySQL</span>
        </footer>
      </div>
      <ToastContainer />
    </div>
  );
}
