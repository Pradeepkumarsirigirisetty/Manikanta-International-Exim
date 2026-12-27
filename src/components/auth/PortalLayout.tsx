import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getApiBaseUrl } from '@/api/client';
import { RevealChars } from '@/components/text/Reveals';
import { useAuth } from '@/context/AuthContext';
import { useBodyMotion } from '@/hooks/useBodyMotion';

interface PortalLayoutProps {
  kicker: string;
  title: string;
  subtitle: string;
  centered?: boolean;
  orbitEmblem?: boolean;
  children: ReactNode;
}

export function PortalLayout({
  kicker,
  title,
  subtitle,
  centered = false,
  orbitEmblem = false,
  children,
}: PortalLayoutProps) {
  useBodyMotion(true);
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const apiConfigured = Boolean(getApiBaseUrl());

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <div className="scroll-progress" aria-hidden="true">
        <span />
      </div>
      <main id="main-content" className={`portal-page${centered ? ' is-centered' : ''}`}>
        <div className={`section-inner portal-container${centered ? ' is-narrow' : ''}`}>
          <header className={`portal-hero-card${centered ? ' is-centered' : ''}`} data-reveal>
            {orbitEmblem && (
              <div className="status-emblem has-orbit">
                <img src="/logo-mie-transparent.webp" width={60} height={60} alt="" />
                <svg className="status-orbit" viewBox="0 0 100 100" aria-hidden="true">
                  <circle cx="50" cy="50" r="44" />
                </svg>
              </div>
            )}

            <p className="section-kicker">{kicker}</p>
            <RevealChars as="h1" label={title}>
              {title}
            </RevealChars>
            <p className="portal-subtitle">{subtitle}</p>

            {isAuthenticated && user && (
              <nav className="portal-subnav" aria-label="Portal sections">
                <Link
                  to="/dashboard"
                  className={`portal-pill${location.pathname === '/dashboard' ? ' is-active' : ''}`}
                >
                  Dashboard
                </Link>
                <Link
                  to="/profile"
                  className={`portal-pill${location.pathname === '/profile' ? ' is-active' : ''}`}
                >
                  My Profile
                </Link>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className={`portal-pill${location.pathname === '/admin' ? ' is-active' : ''}`}
                  >
                    Admin Console
                  </Link>
                )}
                <button type="button" className="portal-pill is-signout" onClick={handleLogout}>
                  Sign out
                </button>
              </nav>
            )}
          </header>

          {!apiConfigured && (
            <div className="portal-notice is-warning" role="status" data-reveal>
              <strong>Backend API URL not configured:</strong> Set <code>VITE_API_BASE_URL</code> to your deployed
              Render service URL (for example <code>https://api.manikantainternationalexim.com</code>) in{' '}
              <code>.env.local</code> or your hosting dashboard to enable live authentication.
            </div>
          )}

          {children}
        </div>
      </main>
    </>
  );
}
