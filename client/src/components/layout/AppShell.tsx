import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ArrowRight, ChevronDown, Flame, Images, LogOut, Send, Shield, Trophy } from 'lucide-react';
import { useAppContext } from '../../app/AppContext';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import { BrandWordmark } from '../ui/Illustrations';
import { SignInModal } from '../modals/SignInModal';
import type { DemoIdentityMode } from '../../types/domain';

export function AppShell() {
  const {
    auth,
    user,
    authLoading,
    isMockMode,
    openSignInModal,
    signOut,
    switchDemoIdentity,
  } = useAppContext();

  const showIdentitySwitcher = isMockMode || Boolean(auth?.switchDemoIdentity);

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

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
        <div className="max-w-[1240px] mx-auto px-md lg:px-lg min-h-[72px] sm:h-20 py-sm sm:py-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-sm sm:gap-md">
          <Link
            to="/"
            className="inline-flex items-center rounded focus-visible:outline-2 focus-visible:outline-ink shrink-0"
            aria-label="Meme Battle home"
          >
            <BrandWordmark />
          </Link>

          <nav aria-label="Primary navigation" className="order-last w-full sm:order-none sm:w-auto flex items-center gap-xs sm:gap-sm">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm flex-1 sm:flex-none inline-flex items-center justify-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[44px]',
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
              to="/memes"
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm flex-1 sm:flex-none inline-flex items-center justify-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[44px]',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'bg-light-surface text-ink hover:bg-secondary',
                ].join(' ')
              }
            >
              <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Memes</span>
            </NavLink>
            <NavLink
              to="/leaderboard"
              className={({ isActive }) =>
                [
                  'nb-btn nb-shadow-sm flex-1 sm:flex-none inline-flex items-center justify-center gap-xs border-2 border-ink rounded px-sm sm:px-md py-sm font-label text-label-sm sm:text-label-md uppercase min-h-[44px]',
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
          </nav>

          <div className="flex items-center gap-sm shrink-0">
            {authLoading ? (
              <div
                className="w-24 h-11 bg-light-surface-muted border-2 border-ink/20 rounded-full"
                aria-hidden="true"
              />
            ) : !user ? (
              <Button
                variant="primary"
                size="md"
                shadow="md"
                onClick={() => openSignInModal('header')}
                className="px-sm sm:px-lg"
              >
                <span>SIGN IN</span>
                <ArrowRight className="w-4 h-4 hidden sm:inline shrink-0" aria-hidden="true" />
              </Button>
            ) : (
              <div className="flex items-center gap-sm" ref={menuRef}>
                {user.role === 'admin' && (
                  <span className="nb-shadow-sm hidden sm:inline-flex items-center gap-xs bg-ink text-primary border-2 border-ink rounded px-sm py-xs font-mono text-mono-sm uppercase">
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
                    className="nb-btn nb-shadow-sm inline-flex items-center gap-xs sm:gap-sm bg-light-surface text-ink border-2 border-ink rounded-full pl-xs pr-xs sm:pr-md py-xs min-h-[44px] hover:bg-light-surface-muted cursor-pointer"
                  >
                    <Avatar initials={user.initials} color={user.avatarColor} size="sm" />
                    <span className="hidden sm:inline font-label text-label-lg text-ink max-w-[140px] truncate">
                      {user.displayName}
                    </span>
                    <ChevronDown className="w-4 h-4 text-ink hidden sm:inline shrink-0" aria-hidden="true" />
                  </button>

                  {menuOpen && (
                    <div
                      role="menu"
                      className="nb-shadow absolute right-0 top-full mt-sm w-48 bg-light-surface border-2 border-ink rounded-md p-xs z-40"
                    >
                      <div className="px-md py-xs border-b-2 border-ink/15 sm:hidden">
                        <p className="font-label text-label-md text-ink truncate">{user.displayName}</p>
                        {user.role === 'admin' && (
                          <span className="font-mono text-mono-sm text-ink uppercase">ADMIN</span>
                        )}
                      </div>
                      {[
                        { to: '/my-memes', label: 'My Memes', Icon: Images },
                        { to: '/submit', label: 'Submit a Meme', Icon: Send },
                        ...(user.role === 'admin' ? [{ to: '/admin', label: 'Admin Desk', Icon: Shield }] : []),
                      ].map(({ to, label, Icon }) => (
                        <Link
                          key={to}
                          to={to}
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className="w-full flex items-center gap-sm px-md py-sm min-h-[44px] rounded font-label text-label-md text-ink hover:bg-secondary"
                        >
                          <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </Link>
                      ))}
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
    </div>
  );
}
