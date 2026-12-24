import { createAuth0Client } from '@auth0/auth0-spa-js';
import { createHttpMemeBattleApi, localAuthRequest } from './httpApi';
import { ApiError } from '../types/domain';
import type { AuthSessionAdapter, DemoIdentityMode, MemeBattleApi } from '../types/domain';

export interface ServiceContainer {
  api: MemeBattleApi;
  auth: AuthSessionAdapter;
  isMockMode: boolean;
}

const useMocks = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true';
const auth0Domain = import.meta.env.VITE_AUTH0_DOMAIN?.trim() || '';
const auth0ClientId = import.meta.env.VITE_AUTH0_CLIENT_ID?.trim() || '';
const auth0Audience = import.meta.env.VITE_AUTH0_AUDIENCE?.trim() || '';
const useAuth0 = !useMocks && Boolean(auth0Domain && auth0ClientId);
const useDevAuthSwitcher =
  import.meta.env.DEV && !useMocks && !useAuth0 && import.meta.env.VITE_DEV_AUTH_SWITCHER === 'true';
const apiUrl = import.meta.env.VITE_API_URL || '/api';

const DEV_IDENTITY_KEY = 'meme-battle:dev-identity';
const LOCAL_TOKEN_KEY = 'meme-battle:auth-token';

const DEV_TOKEN_BY_MODE: Record<DemoIdentityMode, string> = {
  guest: 'dev:guest',
  user: 'dev:demo-player',
  admin: 'dev:dev-user-1',
};

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage access errors
  }
}

function readStoredDevIdentity(): DemoIdentityMode {
  const val = readStorage(DEV_IDENTITY_KEY);
  if (val === 'guest' || val === 'user' || val === 'admin') return val;
  return 'admin';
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

    let localToken: string | null = readStorage(LOCAL_TOKEN_KEY);

    const auth0 = useAuth0
      ? await createAuth0Client({
          domain: auth0Domain,
          clientId: auth0ClientId,
          authorizationParams: {
            redirect_uri: window.location.origin,
            ...(auth0Audience ? { audience: auth0Audience } : {}),
          },
          cacheLocation: 'localstorage',
        })
      : null;

    if (auth0) {
      const params = new URLSearchParams(window.location.search);
      if (params.has('code') && params.has('state')) {
        try {
          await auth0.handleRedirectCallback();
        } finally {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      }
    }

    let currentDevMode: DemoIdentityMode = readStoredDevIdentity();

    const api = createHttpMemeBattleApi({
      baseUrl: apiUrl,
      getAccessToken: async () => {
        if (localToken) return localToken;
        if (auth0) {
          try {
            if (await auth0.isAuthenticated()) {
              return (await auth0.getTokenSilently()) ?? null;
            }
          } catch {
            // fall through
          }
        }
        if (useDevAuthSwitcher) return DEV_TOKEN_BY_MODE[currentDevMode];
        return null;
      },
    });

    const auth: AuthSessionAdapter = {
      isMock: false,
      isAvailable: true,
      supportsEmailAuth: true,

      async signInWithEmail(email: string, password: string) {
        const res = await localAuthRequest(apiUrl, '/auth/login', { email, password });
        localToken = res.token;
        writeStorage(LOCAL_TOKEN_KEY, localToken);
        return res.user;
      },

      async registerWithEmail(name: string, email: string, password: string) {
        const res = await localAuthRequest(apiUrl, '/auth/register', { name, email, password });
        localToken = res.token;
        writeStorage(LOCAL_TOKEN_KEY, localToken);
        return res.user;
      },

      async signInWithGoogle() {
        if (auth0) {
          await auth0.loginWithRedirect({
            authorizationParams: {
              connection: 'google-oauth2',
              redirect_uri: window.location.origin,
              ...(auth0Audience ? { audience: auth0Audience } : {}),
            },
          });
          throw new ApiError(0, 'NETWORK_ERROR', 'Redirecting to Google sign-in...');
        }
        throw new ApiError(
          503,
          'AUTH_UNAVAILABLE',
          'Google sign-in is not configured yet. Use Email & Password above, or add VITE_AUTH0_DOMAIN and VITE_AUTH0_CLIENT_ID.',
        );
      },

      async signOut() {
        const hadLocal = Boolean(localToken);
        localToken = null;
        writeStorage(LOCAL_TOKEN_KEY, null);
        if (useDevAuthSwitcher) {
          currentDevMode = 'guest';
          writeStorage(DEV_IDENTITY_KEY, 'guest');
        }
        if (auth0 && !hadLocal) {
          await auth0.logout({ logoutParams: { returnTo: window.location.origin } });
        }
      },

      ...(useDevAuthSwitcher
        ? {
            async switchDemoIdentity(mode: DemoIdentityMode) {
              // Switching dev persona exits any local email/password session.
              localToken = null;
              writeStorage(LOCAL_TOKEN_KEY, null);
              currentDevMode = mode;
              writeStorage(DEV_IDENTITY_KEY, mode);
              if (mode === 'guest') return null;
              return api.getMe();
            },
          }
        : {}),
    };

    return {
      api,
      auth,
      isMockMode: false,
    };
  })();

  return cachedPromise;
}
