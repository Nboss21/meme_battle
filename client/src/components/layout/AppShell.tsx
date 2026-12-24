import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowRight, ChevronDown, Flame, History, ImagePlus, LogOut, Shield, Trophy, User as UserIcon } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { BrandWordmark } from '../ui/Illustrations';
import { SignInModal } from '../modals/SignInModal';
import { SubmitMemeModal } from '../modals/SubmitMemeModal';
import type { DemoIdentityMode } from '../../types/domain';

export function AppShell() {
  const {
    api,
    auth,
    user,
    authLoading,
    isMockMode,
    dataVersion,
    openSignInModal,
    signOut,
    switchDemoIdentity,
  } = useAppContext();

  const showIdentitySwitcher = isMockMode || Boolean(auth?.switchDemoIdentity);

  const [menuOpen, setMenuOpen] = useState(false);
  const [submitMemeOpen, setSubmitMemeOpen] = useState(false);
  const [adminBadgeCount, setAdminBadgeCount] = useState(0);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!api || user?.role !== 'admin') {
      setAdminBadgeCount(0);
      return;
    }
    let cancelled = false;
    Promise.all([
      api.listSubmissions('PENDING').catch(() => []),
      api.listReports('OPEN').catch(() => []),
    ]).then(([subs, reps]) => {
      if (!cancelled) setAdminBadgeCount(subs.length + reps.length);
    });
    return () => {
      cancelled = true;
    };
  }, [api, user, dataVersion]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const activeDemoMode: DemoIdentityMode = !user ? 'guest' : user.role === 'admin' ? 'admin' : 'user';

  return (
    <div className="min-h-screen flex flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] bg-primary text-on-primary nb-border-2 rounded px-md py-sm font-label text-label-md uppercase"
      >
        Skip to main content
      </a>

      {showIdentitySwitcher && (
        <div
          role="region"
          aria-label="Development identity switcher"
          className="bg-ink text-on-ink border-b-2 border-ink px-md py-xs"
        >
          <div className="max-w-[1240px] mx-auto flex flex-wrap items-center justify-between gap-sm">
            <span className="font-mono text-mono-sm uppercase tracking-wide text-primary">
              {isMockMode
                ? 'DEMO MODE · Mock Data Active (Dev Only)'
                : 'DEV MODE · Auth Bypass Active (Live Backend)'}
            </span>
            <div className="flex items-center gap-xs" role="group" aria-label="Switch demo identity">
              {(['guest', 'user', 'admin'] as const).map((mode) => {
                const isActive = activeDemoMode === mode;
                const label = mode === 'guest' ? 'Guest' : mode === 'user' ? 'Player' : 'Admin';
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => void switchDemoIdentity(mode)}
                    className={[
                      'px-sm py-xs rounded-sm font-mono text-mono-sm uppercase border-2 cursor-pointer transition-colors min-h-[32px]',
                      isActive
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-ink text-on-ink border-light-surface/40 hover:border-primary',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 bg-light-surface nb-border-b-3">
        <div className="max-w-[1240px] mx-auto px-sm sm:px-md lg:px-lg min-h-[68px] sm:min-h-[80px] py-sm flex flex-wrap items-center justify-between gap-xs sm:gap-md">
          <Link
            to="/"
            className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-ink shrink-0 order-1"
            aria-label="Meme Battle home"
          >
            <BrandWordmark />
          </Link>

          <nav
            aria-label="Primary navigation"
            className="w-full sm:w-auto flex items-center justify-center sm:justify-start gap-xs sm:gap-sm order-3 sm:order-2 pt-xs sm:pt-0 border-t-2 border-ink/10 sm:border-t-0"
          >
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-xs sm:py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[40px] sm:min-h-[44px]',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-light-surface text-ink hover:bg-secondary',
                ].join(' ')
              }
            >
              <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Battle</span>
            </NavLink>
            <NavLink
              to="/battles"
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-xs sm:py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[40px] sm:min-h-[44px]',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-light-surface text-ink hover:bg-secondary',
                ].join(' ')
              }
            >
              <History className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden md:inline">Battles</span>
              <span className="md:hidden">Past</span>
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-xs sm:py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[40px] sm:min-h-[44px]',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-light-surface text-ink hover:bg-secondary',
                ].join(' ')
              }
            >
              <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Leaderboard</span>
              <span className="sm:hidden">Ranks</span>
            </NavLink>
            {user && (
              <button
                type="button"
                onClick={() => setSubmitMemeOpen(true)}
                className="nb-btn nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-xs sm:py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[40px] sm:min-h-[44px] bg-light-surface text-ink hover:bg-secondary cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden md:inline">Send Meme</span>
                <span className="md:hidden">Send</span>
              </button>
            )}
            {user?.role === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  [
                    'nb-btn nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-xs sm:py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[40px] sm:min-h-[44px]',
                    isActive
                      ? 'bg-ink text-primary'
                      : 'bg-light-surface text-ink hover:bg-primary',
                  ].join(' ')
                }
              >
                <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Admin</span>
                {adminBadgeCount > 0 && (
                  <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-danger text-ink border border-ink font-mono text-[11px] leading-none tabular-nums">
                    {adminBadgeCount}
                  </span>
                )}
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-xs sm:gap-sm shrink-0 order-2 sm:order-3">
            {authLoading ? (
              <div
                className="w-16 sm:w-24 h-10 sm:h-11 bg-light-surface-muted border-2 border-ink/20 rounded-full"
                aria-hidden="true"
              />
            ) : !user ? (
              <Button
                variant="primary"
                size="md"
                shadow="md"
                onClick={() => openSignInModal('header')}
                className="px-sm sm:px-lg min-h-[40px] sm:min-h-[44px]"
              >
                <span>SIGN IN</span>
                <ArrowRight className="w-4 h-4 hidden sm:inline shrink-0" aria-hidden="true" />
              </Button>
            ) : (
              <div className="flex items-center gap-xs sm:gap-sm" ref={menuRef}>
                {user.role === 'admin' && (
                  <span className="nb-shadow-sm hidden lg:inline-flex items-center gap-xs bg-ink text-primary border-2 border-ink rounded px-sm py-xs font-mono text-mono-sm uppercase">
                    <Shield className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>ADMIN</span>
                  </span>
                )}
                <div className="relative">
                  <button
                    type="button"
                    aria-expanded={menuOpen}
                    aria-haspopup="menu"
                    aria-label={`Account menu for ${user.displayName}`}
                    onClick={() => setMenuOpen((o) => !o)}
                    className="nb-btn nb-shadow-sm inline-flex items-center gap-xs sm:gap-sm bg-light-surface text-ink border-2 border-ink rounded-full pl-xs pr-xs sm:pr-md py-xs min-h-[40px] sm:min-h-[44px] hover:bg-light-surface-muted cursor-pointer"
                  >
                    <Avatar initials={user.initials} color={user.avatarColor} size="sm" />
                    <span className="hidden md:inline font-label text-label-lg text-ink max-w-[140px] truncate">
                      {user.displayName}
                    </span>
                    <ChevronDown className="w-4 h-4 text-ink hidden sm:inline shrink-0" aria-hidden="true" />
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="nb-shadow absolute right-0 top-full mt-sm w-48 bg-light-surface border-2 border-ink rounded-md p-xs z-40"
                    >
                      <div className="px-md py-xs border-b-2 border-ink/15 md:hidden">
                        <p className="font-label text-label-md text-ink truncate">{user.displayName}</p>
                        {user.role === 'admin' && (
                          <span className="font-mono text-mono-sm text-ink uppercase">ADMIN</span>
                        )}
                      </div>
                      <Link
                        to="/profile"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="w-full flex items-center gap-sm px-md py-sm min-h-[44px] rounded font-label text-label-md text-ink hover:bg-primary cursor-pointer"
                      >
                        <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Profile &amp; Stats</span>
                      </Link>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          setSubmitMemeOpen(true);
                        }}
                        className="w-full flex items-center gap-sm px-md py-sm min-h-[44px] rounded font-label text-label-md text-ink hover:bg-secondary cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Send a Meme</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          void signOut();
                        }}
                        className="w-full flex items-center gap-sm px-md py-sm min-h-[44px] rounded font-label text-label-md text-ink hover:bg-danger cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="checker-strip border-t-2 border-ink sm:hidden" aria-hidden="true" />
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-[1240px] w-full mx-auto px-md lg:px-lg py-lg focus:outline-none"
      >
        <Outlet />
      </main>

      <SignInModal />
      <SubmitMemeModal open={submitMemeOpen} onClose={() => setSubmitMemeOpen(false)} />
    </div>
  );
}
