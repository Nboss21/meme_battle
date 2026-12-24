import { createHttpMemeBattleApi } from './httpApi';
import { ApiError } from '../types/domain';
import type { AuthSessionAdapter, DemoIdentityMode, MemeBattleApi } from '../types/domain';

export interface ServiceContainer {
  api: MemeBattleApi;
  auth: AuthSessionAdapter;
  isMockMode: boolean;
}

const useMocks = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true';
const useDevAuthSwitcher =
  import.meta.env.DEV && !useMocks && import.meta.env.VITE_DEV_AUTH_SWITCHER === 'true';
export const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
/** Development modes that replace the real sign-in. Both are off in production builds. */
export const usesDevIdentity = useMocks || useDevAuthSwitcher;
const DEV_IDENTITY_KEY = 'meme-battle:dev-identity';

const DEV_TOKEN_BY_MODE: Record<DemoIdentityMode, string> = {
  guest: 'dev:guest',
  user: 'dev:demo-player',
  admin: 'dev:dev-user-1',
};

function readStoredDevIdentity(): DemoIdentityMode {
  try {
    const val = window.localStorage.getItem(DEV_IDENTITY_KEY);
    if (val === 'guest' || val === 'user' || val === 'admin') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'admin';
}

function storeDevIdentity(mode: DemoIdentityMode) {
  try {
    window.localStorage.setItem(DEV_IDENTITY_KEY, mode);
  } catch {
    // Ignore storage access errors
  }
}

function createUnavailableAuthAdapter(): AuthSessionAdapter {
  return {
    isMock: false,
    isAvailable: false,
    async signInWithGoogle() {
      throw new ApiError(
        503,
        'AUTH_UNAVAILABLE',
        'Google sign-in is not set up yet. You can keep browsing without an account.',
      );
    },
    async signOut() {
      return;
    },
  };
}

let cachedPromise: Promise<ServiceContainer> | null = null;

export function getServices(): Promise<ServiceContainer> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async (): Promise<ServiceContainer> => {
    if (useMocks) {
      const mod = await import('../mocks/mockService');
      const bundle = mod.createMockMemeBattleBundle({ initialIdentity: 'guest' });
      return {
        api: bundle.api,
        auth: bundle.auth,
        isMockMode: true,
      };
    }

    if (useDevAuthSwitcher) {
      let currentMode: DemoIdentityMode = readStoredDevIdentity();
      const api = createHttpMemeBattleApi({
        baseUrl: apiUrl,
        getAccessToken: () => (currentMode === 'guest' ? null : DEV_TOKEN_BY_MODE[currentMode]),
      });
      const auth: AuthSessionAdapter = {
        isMock: false,
        isAvailable: true,
        async signInWithGoogle() {
          currentMode = 'user';
          storeDevIdentity(currentMode);
          const me = await api.getMe();
          if (!me) {
            throw new ApiError(401, 'UNAUTHORIZED', 'Unable to switch to Player dev account.');
          }
          return me;
        },
        async signOut() {
          currentMode = 'guest';
          storeDevIdentity(currentMode);
        },
        async switchDemoIdentity(mode: DemoIdentityMode) {
          currentMode = mode;
          storeDevIdentity(mode);
          if (mode === 'guest') return null;
          return api.getMe();
        },
      };
      return {
        api,
        auth,
        isMockMode: false,
      };
    }

    return {
      api: createHttpMemeBattleApi({ baseUrl: apiUrl, getAccessToken: () => null }),
      auth: createUnavailableAuthAdapter(),
      isMockMode: false,
    };
  })();

  return cachedPromise;
}
