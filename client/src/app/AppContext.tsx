import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { getServices } from '../services/serviceFactory';
import type { ServiceContainer } from '../services/serviceFactory';
import { ApiError } from '../types/domain';
import type {
  AuthSessionAdapter,
  DemoIdentityMode,
  MemeBattleApi,
  User,
} from '../types/domain';

export interface AppContextValue {
  api: MemeBattleApi | null;
  auth: AuthSessionAdapter | null;
  isMockMode: boolean;
  isInitializing: boolean;
  user: User | null;
  authLoading: boolean;
  authError: string | null;
  sessionExpired: boolean;
  signInModalOpen: boolean;
  openSignInModal: (intent?: string) => void;
  closeSignInModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  switchDemoIdentity: (mode: DemoIdentityMode) => Promise<void>;
  markSessionExpired: () => void;
  refreshMe: () => Promise<User | null>;
  clearAuthError: () => void;
  signInIntent: string | null;
  dataVersion: number;
  bumpDataVersion: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export interface AppProviderProps {
  children: ReactNode;
  injectedServices?: ServiceContainer;
}

export function AppProvider({ children, injectedServices }: AppProviderProps) {
  const [services, setServices] = useState<ServiceContainer | null>(injectedServices ?? null);
  const [isInitializing, setIsInitializing] = useState<boolean>(!injectedServices);
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [signInModalOpen, setSignInModalOpen] = useState<boolean>(false);
  const [signInIntent, setSignInIntent] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (injectedServices) {
      setServices(injectedServices);
      setIsInitializing(false);
      return;
    }

    let cancelled = false;
    getServices()
      .then((container) => {
        if (!cancelled && mountedRef.current) {
          setServices(container);
          setIsInitializing(false);
        }
      })
      .catch(() => {
        if (!cancelled && mountedRef.current) {
          setIsInitializing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [injectedServices]);

  const refreshMe = useCallback(async (): Promise<User | null> => {
    if (!services) return null;
    setAuthLoading(true);
    try {
      const me = await services.api.getMe();
      if (mountedRef.current) {
        setUser(me);
        if (me) setSessionExpired(false);
      }
      return me;
    } catch {
      if (mountedRef.current) {
        setUser(null);
      }
      return null;
    } finally {
      if (mountedRef.current) {
        setAuthLoading(false);
      }
    }
  }, [services]);

  useEffect(() => {
    if (!services) return;
    void refreshMe();
  }, [services, refreshMe]);

  const bumpDataVersion = useCallback(() => {
    setDataVersion((v) => v + 1);
  }, []);

  // Subscribe to realtime SSE updates in live HTTP mode so other tabs/LAN PCs stay in sync.
  useEffect(() => {
    if (!services || services.isMockMode || typeof EventSource === 'undefined') return;
    let timer: number | null = null;
    const base = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
    const source = new EventSource(`${base}/events`);
    source.addEventListener('update', () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (mountedRef.current) bumpDataVersion();
      }, 250);
    });
    return () => {
      if (timer !== null) window.clearTimeout(timer);
      source.close();
    };
  }, [services, bumpDataVersion]);

  const openSignInModal = useCallback((intent?: string) => {
    setAuthError(null);
    setSignInIntent(intent ?? null);
    setSignInModalOpen(true);
  }, []);

  const closeSignInModal = useCallback(() => {
    setSignInModalOpen(false);
    setAuthError(null);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const markSessionExpired = useCallback(() => {
    setUser(null);
    setSessionExpired(true);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!services) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      const signedIn = await services.auth.signInWithGoogle();
      if (mountedRef.current) {
        setUser(signedIn);
        setSessionExpired(false);
        setSignInModalOpen(false);
        setSignInIntent(null);
        bumpDataVersion();
      }
    } catch (err) {
      if (mountedRef.current) {
        setAuthError(
          err instanceof ApiError
            ? err.message
            : 'Unable to complete sign-in. Please try again.',
        );
      }
    } finally {
      if (mountedRef.current) {
        setAuthLoading(false);
      }
    }
  }, [services, bumpDataVersion]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      if (!services?.auth.signInWithEmail) return;
      setAuthError(null);
      setAuthLoading(true);
      try {
        const signedIn = await services.auth.signInWithEmail(email, password);
        if (mountedRef.current) {
          setUser(signedIn);
          setSessionExpired(false);
          setSignInModalOpen(false);
          setSignInIntent(null);
          bumpDataVersion();
        }
      } catch (err) {
        if (mountedRef.current) {
          setAuthError(
            err instanceof ApiError ? err.message : 'Invalid email or password.',
          );
        }
      } finally {
        if (mountedRef.current) {
          setAuthLoading(false);
        }
      }
    },
    [services, bumpDataVersion],
  );

  const registerWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      if (!services?.auth.registerWithEmail) return;
      setAuthError(null);
      setAuthLoading(true);
      try {
        const signedIn = await services.auth.registerWithEmail(name, email, password);
        if (mountedRef.current) {
          setUser(signedIn);
          setSessionExpired(false);
          setSignInModalOpen(false);
          setSignInIntent(null);
          bumpDataVersion();
        }
      } catch (err) {
        if (mountedRef.current) {
          setAuthError(
            err instanceof ApiError ? err.message : 'Could not create account.',
          );
        }
      } finally {
        if (mountedRef.current) {
          setAuthLoading(false);
        }
      }
    },
    [services, bumpDataVersion],
  );

  const signOut = useCallback(async () => {
    if (!services) return;
    setAuthLoading(true);
    try {
      await services.auth.signOut();
    } finally {
      if (mountedRef.current) {
        setUser(null);
        setSessionExpired(false);
        setAuthError(null);
        bumpDataVersion();
        setAuthLoading(false);
      }
    }
  }, [services, bumpDataVersion]);

  const switchDemoIdentity = useCallback(
    async (mode: DemoIdentityMode) => {
      if (!services?.auth.switchDemoIdentity) return;
      setAuthLoading(true);
      try {
        const nextUser = await services.auth.switchDemoIdentity(mode);
        if (mountedRef.current) {
          setUser(nextUser);
          setSessionExpired(false);
          setAuthError(null);
          bumpDataVersion();
        }
      } finally {
        if (mountedRef.current) {
          setAuthLoading(false);
        }
      }
    },
    [services, bumpDataVersion],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      api: services?.api ?? null,
      auth: services?.auth ?? null,
      isMockMode: Boolean(services?.isMockMode),
      isInitializing,
      user,
      authLoading,
      authError,
      sessionExpired,
      signInModalOpen,
      openSignInModal,
      closeSignInModal,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signOut,
      switchDemoIdentity,
      markSessionExpired,
      refreshMe,
      clearAuthError,
      signInIntent,
      dataVersion,
      bumpDataVersion,
    }),
    [
      services,
      isInitializing,
      user,
      authLoading,
      authError,
      sessionExpired,
      signInModalOpen,
      openSignInModal,
      closeSignInModal,
      signInWithGoogle,
      signInWithEmail,
      registerWithEmail,
      signOut,
      switchDemoIdentity,
      markSessionExpired,
      refreshMe,
      clearAuthError,
      signInIntent,
      dataVersion,
      bumpDataVersion,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppContext must be used inside an AppProvider.');
  }
  return ctx;
}
