import { Auth0Provider } from '@auth0/auth0-react';
import { useNavigate } from 'react-router-dom';
import { getAuthConfig, isAuthConfigured } from './authConfig.js';

export function Auth0ProviderWithNavigate({ children, config = getAuthConfig() }) {
  const navigate = useNavigate();

  if (!isAuthConfigured(config)) {
    return (
      <main className="container">
        <section className="card error-box" role="alert">
          <h1>Auth0 Configuration Required</h1>
          <p>
            Copy <code>frontend/.env.example</code> to <code>frontend/.env</code> and set{' '}
            <code>VITE_AUTH0_DOMAIN</code> and <code>VITE_AUTH0_CLIENT_ID</code>.
          </p>
          <p>Never place a Client Secret in frontend files.</p>
        </section>
      </main>
    );
  }

  const onRedirectCallback = (appState) => {
    navigate(appState?.returnTo || '/', { replace: true });
  };

  return (
    <Auth0Provider
      domain={config.domain}
      clientId={config.clientId}
      authorizationParams={{
        redirect_uri: window.location.origin,
        audience: config.audience,
        scope: 'openid profile email offline_access',
      }}
      useRefreshTokens={true}
      cacheLocation="memory"
      onRedirectCallback={onRedirectCallback}
    >
      {children}
    </Auth0Provider>
  );
}
