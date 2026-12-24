import { createHttpMemeBattleApi } from './httpApi';
import { ApiError } from '../types/domain';
import type { AuthSessionAdapter, MemeBattleApi } from '../types/domain';

export interface ServiceContainer {
  api: MemeBattleApi;
  auth: AuthSessionAdapter;
  isMockMode: boolean;
}

const useMocks = import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true';
const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

function createUnavailableAuthAdapter(): AuthSessionAdapter {
  return {
    isMock: false,
    isAvailable: false,
    async signInWithGoogle() {
      throw new ApiError(
        503,
        'AUTH_UNAVAILABLE',
        'Google sign-in is not connected to the live auth provider yet. Complete mb-connect to enable it.',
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

    return {
      api: createHttpMemeBattleApi({ baseUrl: apiUrl }),
      auth: createUnavailableAuthAdapter(),
      isMockMode: false,
    };
  })();

  return cachedPromise;
}
