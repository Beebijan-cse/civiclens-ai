import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, X } from 'lucide-react';

function CivicLensMark() {
  return (
    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-[#1D4ED8] to-[#0284C7] text-white shadow-sm shrink-0">
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3l7 3v5c0 5-3.2 8.7-7 10-3.8-1.3-7-5-7-10V6l7-3z" />
        <circle cx="12" cy="11.5" r="2.75" />
      </svg>
    </span>
  );
}

export function Navbar() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const isActive = (path) => {
    if (path === '/') return location.pathname === '/' && !location.hash;
    return location.pathname.startsWith(path);
  };

  const navItems = [
    { label: 'Overview', to: '/' },
    { label: 'Report Issue', to: '/report' },
    { label: 'Command Center', to: '/dashboard' },
    { label: 'Intelligence Engine', to: '/#intelligence-engine' },
  ];

  const onReportPage = location.pathname === '/report';

  return (
    <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-[#E2E8F0]/90 shadow-[0_1px_12px_rgba(15,23,42,0.03)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] rounded-md"
        >
          <CivicLensMark />
          <span className="font-display text-xl font-bold tracking-tight text-[#0B1324]">
            CivicLens
          </span>
          <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-[#EFF6FF] text-[#1D4ED8] border border-[#BFDBFE]">
            AI Triage
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-1.5 text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = item.to.startsWith('/#')
              ? location.pathname === '/' && location.hash === '#intelligence-engine'
              : isActive(item.to);
            return (
              <Link
                key={item.label}
                to={item.to}
                className={`px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'text-[#475569] hover:text-[#0B1324] hover:bg-[#F1F5F9]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to={onReportPage ? '/dashboard' : '/report'}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg cl-btn-primary whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <span>{onReportPage ? 'Command Center' : 'Report an Issue'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#334155] hover:bg-[#F1F5F9] border border-transparent hover:border-[#E2E8F0] focus-visible:outline-2 focus-visible:outline-[#1D4ED8]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E2E8F0] bg-white/98 backdrop-blur-md px-4 py-4 space-y-1.5 shadow-lg">
          {navItems.map((item) => {
            const active = item.to.startsWith('/#')
              ? location.pathname === '/' && location.hash === '#intelligence-engine'
              : isActive(item.to);
            return (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`block py-2.5 px-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 mt-2 border-t border-[#E2E8F0]">
            <Link
              to={onReportPage ? '/dashboard' : '/report'}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 text-sm font-semibold rounded-lg cl-btn-primary"
            >
              <span>{onReportPage ? 'Open Command Center' : 'Report an Issue'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
