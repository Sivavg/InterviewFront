import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Home,
  Calendar,
  Building2,
  CheckSquare,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getLocalDateString, formatReadableDate } from '../utils/dateUtils';
import BrandLogo from './BrandLogo';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: Home },
  { to: '/interviews', label: 'Interviews', shortLabel: 'Interviews', icon: Calendar },
  { to: '/attended', label: 'Attended Vault', shortLabel: 'Vault', icon: Building2 },
  { to: '/daily-schedule', label: 'Daily Schedule', shortLabel: 'Schedule', icon: CheckSquare },
];

const routeTitles = {
  '/dashboard': 'Dashboard',
  '/interviews': 'Interviews',
  '/attended': 'Attended Vault',
  '/daily-schedule': 'Daily Schedule',
};

const Layout = ({ children }) => {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const userInitial = user?.name?.trim()?.charAt(0)?.toUpperCase() || 'S';
  const currentTitle = routeTitles[location.pathname] || 'Dashboard';
  const todayLabel = formatReadableDate(getLocalDateString());

  return (
    <div className="min-h-screen bg-primary text-text-primary flex flex-col">
      {/* Desktop Full-Height Fixed Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 h-screen overflow-y-auto transition-[width] duration-200 ease-smooth ${
          collapsed ? 'w-[78px]' : 'w-[260px]'
        }`}
        style={{
          backgroundColor: 'var(--sidebar-bg)',
          borderRight: '1px solid var(--sidebar-border)',
          color: 'var(--sidebar-text)',
        }}
      >
        <div
          className="h-16 px-4 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--sidebar-border)' }}
        >
          <div className="flex items-center gap-3 overflow-hidden">
            <BrandLogo size={34} />
            {!collapsed && (
              <span
                className="font-display font-bold text-[17px] tracking-tight truncate"
                style={{ color: 'var(--sidebar-text)' }}
              >
                CareerPulse
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-8 h-8 flex items-center justify-center rounded-md transition-colors hover:bg-white/10"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-[18px] h-[18px]" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className="relative flex items-center gap-3 px-3.5 min-h-[46px] rounded-md text-[15px] font-medium transition-colors"
                style={({ isActive }) => ({
                  color: isActive ? '#FFFFFF' : 'var(--sidebar-muted)',
                })}
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="desktop-nav-pill"
                        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute inset-0 rounded-md"
                        style={{
                          backgroundColor: 'var(--sidebar-surface)',
                          border: '1px solid var(--sidebar-border)',
                        }}
                      />
                    )}
                    {isActive && (
                      <span
                        className="absolute left-0 top-2.5 bottom-2.5 w-[3px] rounded-r-full z-10"
                        style={{ backgroundColor: 'var(--accent-primary)' }}
                      />
                    )}
                    <Icon className="w-[18px] h-[18px] relative z-10 shrink-0" strokeWidth={1.75} />
                    {!collapsed && <span className="relative z-10 truncate">{item.label}</span>}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 space-y-2" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          {!collapsed && user && (
            <div
              className="px-3 py-2.5 rounded-lg flex items-center gap-3"
              style={{
                backgroundColor: 'var(--sidebar-surface)',
                border: '1px solid var(--sidebar-border)',
              }}
            >
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold text-white shrink-0"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                {userInitial}
              </div>
              <div className="min-w-0">
                <p
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--sidebar-text)' }}
                >
                  {user.name}
                </p>
                <p className="text-[13px] truncate" style={{ color: 'var(--sidebar-muted)' }}>
                  {user.email}
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 min-h-[44px] rounded-md text-[15px] font-medium transition-colors hover:bg-white/5"
            style={{ color: 'var(--sidebar-muted)' }}
          >
            <LogOut className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
            {!collapsed && <span>Log out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header
        className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between"
        style={{
          backgroundColor: 'var(--sidebar-bg)',
          borderBottom: '1px solid var(--sidebar-border)',
          color: 'var(--sidebar-text)',
        }}
      >
        <div className="flex items-center gap-2.5">
          <BrandLogo size={30} />
          <span className="font-display font-bold text-base tracking-tight text-white">
            CareerPulse
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          aria-label="Log out"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center gap-1.5 px-2.5 rounded-md text-sm font-medium text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
        >
          <LogOut className="w-4 h-4" strokeWidth={1.75} />
          <span>Log out</span>
        </button>
      </header>

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 flex flex-col transition-[padding-left] duration-200 ease-smooth ${
          collapsed ? 'lg:pl-[78px]' : 'lg:pl-[260px]'
        }`}
      >
        {/* Desktop Top Bar */}
        <header className="hidden lg:flex h-16 px-8 bg-surface/95 backdrop-blur-sm border-b border-border items-center justify-between sticky top-0 z-20">
          <span className="text-[15px] font-semibold text-text-primary">{currentTitle}</span>
          <span className="text-sm font-medium text-text-secondary tabular-nums">{todayLabel}</span>
        </header>

        <main className="flex-1 pb-24 lg:pb-12">
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-7">{children}</div>
        </main>
      </div>

      {/* Mobile Sticky Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface/95 backdrop-blur-sm border-t border-border px-2 py-1.5 flex items-center justify-around">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative flex flex-col items-center justify-center min-w-[68px] min-h-[50px] px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                  isActive ? 'text-accent' : 'text-text-secondary'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-x-1 inset-y-0.5 rounded-md"
                      style={{ backgroundColor: 'var(--accent-soft)' }}
                    />
                  )}
                  <Icon className="w-[18px] h-[18px] relative z-10 mb-0.5" strokeWidth={1.75} />
                  <span className="relative z-10">{item.shortLabel}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};

export default Layout;
