import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { Auth0Provider, useAuth0 } from '@auth0/auth0-react';
import { useNavigate } from 'react-router-dom';
import { createHttpMemeBattleApi } from '../services/httpApi';
import { apiUrl } from '../services/serviceFactory';
import type { ServiceContainer } from '../services/serviceFactory';
import { authConfig } from './authConfig';

export interface Auth0ServicesProps {
  /** Receives null until Auth0 knows whether the visitor is signed in. */
  children: (services: ServiceContainer | null) => ReactNode;
}

/**
 * Google sign-in through Auth0 (authorization code flow with PKCE).
 * Tokens stay in memory and are renewed with rotating refresh tokens. After a page
 * reload memory is empty, so the SDK falls back to asking Auth0 in a hidden iframe.
 */
export function Auth0Services({ children }: Auth0ServicesProps) {
  const navigate = useNavigate();
  return (
    <Auth0Provider
      domain={authConfig.domain}
      clientId={authConfig.clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: authConfig.audience,
        scope: 'openid profile email offline_access',
      }}
      cacheLocation="memory"
      useRefreshTokens
      useRefreshTokensFallback
      onRedirectCallback={(appState) => {
        void navigate(appState?.returnTo ?? '/', { replace: true });
      }}
    >
      <Auth0Bridge>{children}</Auth0Bridge>
    </Auth0Provider>
  );
}

/** Adapts the Auth0 SDK to the interfaces the rest of the app already uses. */
export function Auth0Bridge({ children }: Auth0ServicesProps) {
  const { isLoading, isAuthenticated, error, loginWithRedirect, logout, getAccessTokenSilently } =
    useAuth0();

  const services = useMemo<ServiceContainer | null>(() => {
    if (isLoading) return null;
    return {
      isMockMode: false,
      api: createHttpMemeBattleApi({
        baseUrl: apiUrl,
        async getAccessToken() {
          if (!isAuthenticated) return null;
          try {
            return (await getAccessTokenSilently()) ?? null;
          } catch {
            // The session ended. Public requests still work; protected ones get a 401.
            return null;
          }
        },
      }),
      auth: {
        isMock: false,
        isAvailable: true,
        hasSession: isAuthenticated,
        redirectError: error ? `Google sign-in failed: ${error.message}` : undefined,
        async signInWithGoogle() {
          await loginWithRedirect({
            authorizationParams: { connection: 'google-oauth2' },
            appState: { returnTo: window.location.pathname + window.location.search },
          });
          return null;
        },
        async signOut() {
          await logout({ logoutParams: { returnTo: window.location.origin } });
        },
      },
    };
  }, [isLoading, isAuthenticated, error, loginWithRedirect, logout, getAccessTokenSilently]);

  return <>{children(services)}</>;
}
