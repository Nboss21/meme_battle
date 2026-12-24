import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProvider, useAppContext } from '../app/AppContext';
import { Auth0Bridge } from '../auth/Auth0Services';
import { SignInModal } from '../components/modals/SignInModal';

const sdk = vi.hoisted(() => ({
  isLoading: false,
  isAuthenticated: false,
  error: undefined as Error | undefined,
  loginWithRedirect: vi.fn(),
  logout: vi.fn(),
  getAccessTokenSilently: vi.fn(),
}));
vi.mock('@auth0/auth0-react', () => ({ useAuth0: () => sdk, Auth0Provider: () => null }));

function Probe() {
  const { user, isInitializing, signInWithGoogle, signOut } = useAppContext();
  return (
    <>
      <p>{isInitializing ? 'preparing' : user ? `${user.displayName} (${user.role})` : 'guest'}</p>
      <button onClick={() => void signInWithGoogle()}>in</button>
      <button onClick={() => void signOut()}>out</button>
    </>
  );
}

function renderBridge() {
  render(
    <MemoryRouter>
      <Auth0Bridge>
        {(services) => (
          <AppProvider injectedServices={services}>
            <Probe />
            <SignInModal />
          </AppProvider>
        )}
      </Auth0Bridge>
    </MemoryRouter>,
  );
}

const respond = (status: number, body: unknown) =>
  vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(
    async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  );

beforeEach(() => {
  Object.assign(sdk, { isLoading: false, isAuthenticated: false, error: undefined });
  vi.clearAllMocks();
  sdk.getAccessTokenSilently.mockResolvedValue('access-token');
});

describe('Auth0 bridge', () => {
  it('waits for Auth0 before deciding who the visitor is', () => {
    sdk.isLoading = true;
    renderBridge();
    expect(screen.getByText('preparing')).toBeInTheDocument();
  });

  it('starts a Google login and returns to the same page, without asking the API about guests', async () => {
    const fetchSpy = respond(401, {});
    vi.stubGlobal('fetch', fetchSpy);
    window.history.pushState({}, '', '/memes/3');
    renderBridge();
    expect(await screen.findByText('guest')).toBeInTheDocument();
    await userEvent.click(screen.getByText('in'));
    expect(sdk.loginWithRedirect).toHaveBeenCalledWith({
      authorizationParams: { connection: 'google-oauth2' },
      appState: { returnTo: '/memes/3' },
    });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('uses the access token and takes the role from the API, then signs out through Auth0', async () => {
    sdk.isAuthenticated = true;
    const fetchSpy = respond(200, { id: 'google-oauth2|1', name: 'Bemnet', role: 'ADMIN' });
    vi.stubGlobal('fetch', fetchSpy);
    renderBridge();
    expect(await screen.findByText('Bemnet (admin)')).toBeInTheDocument();
    const init = fetchSpy.mock.calls[0][1];
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer access-token');
    await userEvent.click(screen.getByText('out'));
    expect(sdk.logout).toHaveBeenCalledWith({ logoutParams: { returnTo: window.location.origin } });
  });

  it('explains when Google worked but the API refused the token', async () => {
    sdk.isAuthenticated = true;
    vi.stubGlobal('fetch', respond(401, { error: { code: 'UNAUTHORIZED', message: 'no' } }));
    renderBridge();
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't verify your sign-in");
  });

  it('shows why a login was refused', async () => {
    sdk.error = new Error('access_denied');
    renderBridge();
    expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in failed: access_denied');
  });
});
