import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuthenticatedApi } from '../api/apiClient.js';
import { Auth0ProviderWithNavigate } from '../auth/Auth0ProviderWithNavigate.jsx';
import { CaptionList } from '../components/CaptionList.jsx';
import { App } from '../App.jsx';

const mockUseAuth0 = vi.fn();
const capturedProviderProps = [];

vi.mock('@auth0/auth0-react', () => ({
  useAuth0: () => mockUseAuth0(),
  Auth0Provider: (props) => {
    capturedProviderProps.push(props);
    return <div data-testid="auth0-provider">{props.children}</div>;
  },
}));

function mockPublicFetch({
  meme = { id: 1, title: 'One does not simply deploy on a Friday', image_url: 'https://i.imgflip.com/1bij.jpg' },
  captions = [],
  leaderboard = [],
  me = { id: 'google-oauth2|123', name: 'Jane', role: 'USER' },
} = {}) {
  return vi.fn(async (url) => {
    const u = String(url);
    if (u.endsWith('/memes/current')) {
      return new Response(JSON.stringify(meme), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.endsWith('/captions')) {
      return new Response(JSON.stringify(captions), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.endsWith('/leaderboard')) {
      return new Response(JSON.stringify({ data: leaderboard }), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'X-Cache': 'HIT', 'X-Cache-TTL': '25' },
      });
    }
    if (u.endsWith('/me')) {
      return new Response(JSON.stringify(me), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } }), { status: 404 });
  });
}

beforeEach(() => {
  capturedProviderProps.length = 0;
  mockUseAuth0.mockReset();
  vi.restoreAllMocks();
});

describe('Auth0ProviderWithNavigate configuration', () => {
  it('configures Auth0 with in-memory cache, PKCE/refresh tokens, and no localStorage usage', () => {
    render(
      <MemoryRouter>
        <Auth0ProviderWithNavigate
          config={{
            domain: 'example-tenant.us.auth0.com',
            clientId: 'example-client-id',
            audience: 'https://meme-battle-api',
          }}
        >
          <span>App Child</span>
        </Auth0ProviderWithNavigate>
      </MemoryRouter>,
    );

    expect(screen.getByText('App Child')).toBeInTheDocument();
    expect(capturedProviderProps[0]).toMatchObject({
      domain: 'example-tenant.us.auth0.com',
      clientId: 'example-client-id',
      cacheLocation: 'memory',
      useRefreshTokens: true,
      authorizationParams: {
        redirect_uri: window.location.origin,
        audience: 'https://meme-battle-api',
        scope: 'openid profile email offline_access',
      },
    });
    expect(window.localStorage.length).toBe(0);
  });

  it('shows a setup warning instead of crashing when Auth0 env config is missing', () => {
    render(
      <MemoryRouter>
        <Auth0ProviderWithNavigate config={{ domain: '', clientId: '', audience: 'https://meme-battle-api' }}>
          <span>Should not render</span>
        </Auth0ProviderWithNavigate>
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Auth0 Configuration Required');
    expect(screen.queryByText('Should not render')).not.toBeInTheDocument();
  });
});

describe('Public vs protected routes and login/logout behavior', () => {
  it('allows public routes without login and triggers loginWithRedirect when Log In is clicked', async () => {
    const loginWithRedirect = vi.fn();
    mockUseAuth0.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      error: null,
      user: null,
      loginWithRedirect,
      logout: vi.fn(),
      getAccessTokenSilently: vi.fn(),
    });
    globalThis.fetch = mockPublicFetch({
      captions: [{ id: 1, memeId: 1, text: 'Public caption', author: 'Alex', votes: 2 }],
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('Public caption')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Log In' }));
    expect(loginWithRedirect).toHaveBeenCalledTimes(1);
  });

  it('allows public /leaderboard without login and shows X-Cache headers', async () => {
    mockUseAuth0.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      error: null,
      user: null,
      loginWithRedirect: vi.fn(),
      logout: vi.fn(),
      getAccessTokenSilently: vi.fn(),
    });
    globalThis.fetch = mockPublicFetch({
      leaderboard: [{ rank: 1, captionId: 1, author: 'Alex', text: 'Top joke', votes: 5 }],
    });

    render(
      <MemoryRouter initialEntries={['/leaderboard']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('Top joke')).toBeInTheDocument());
    expect(screen.getByText(/X-Cache: HIT/)).toBeInTheDocument();
  });

  it('blocks protected routes when unauthenticated and renders them when authenticated', async () => {
    const loginWithRedirect = vi.fn();
    const logout = vi.fn();
    mockUseAuth0.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      error: null,
      user: null,
      loginWithRedirect,
      logout,
      getAccessTokenSilently: vi.fn(),
    });
    globalThis.fetch = mockPublicFetch();

    const { unmount } = render(
      <MemoryRouter initialEntries={['/submit']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByText('Sign in required')).toBeInTheDocument();
    expect(screen.queryByText('Submit a Caption')).not.toBeInTheDocument();
    unmount();

    mockUseAuth0.mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      error: null,
      user: { name: 'Jane', email: 'jane@example.com', sub: 'google-oauth2|123' },
      loginWithRedirect,
      logout,
      getAccessTokenSilently: vi.fn().mockResolvedValue('jwt-access-token'),
    });

    render(
      <MemoryRouter initialEntries={['/profile']}>
        <App />
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText('Authenticated Profile')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByText('USER')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Log Out' }));
    expect(logout).toHaveBeenCalledWith({ logoutParams: { returnTo: window.location.origin } });
  });

  it('shows Auth0 loading and error states clearly', () => {
    mockUseAuth0.mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
      error: null,
      user: null,
      loginWithRedirect: vi.fn(),
      logout: vi.fn(),
      getAccessTokenSilently: vi.fn(),
    });
    globalThis.fetch = mockPublicFetch();

    const { rerender } = render(
      <MemoryRouter initialEntries={['/submit']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Checking authentication...')).toBeInTheDocument();

    mockUseAuth0.mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      error: new Error('Login cancelled'),
      user: null,
      loginWithRedirect: vi.fn(),
      logout: vi.fn(),
      getAccessTokenSilently: vi.fn(),
    });

    rerender(
      <MemoryRouter initialEntries={['/submit']}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByText('Authentication Error')).toBeInTheDocument();
    expect(screen.getByText('Login cancelled')).toBeInTheDocument();
  });
});

describe('Authenticated API headers and XSS-safe caption rendering', () => {
  it('attaches Bearer token and X-Requested-With header via getAccessTokenSilently', async () => {
    const fetchSpy = vi.fn(async () => new Response(JSON.stringify({ id: 1 }), { status: 201 }));
    globalThis.fetch = fetchSpy;
    const getAccessTokenSilently = vi.fn().mockResolvedValue('secret-access-jwt');

    const api = createAuthenticatedApi(getAccessTokenSilently);
    await api.createCaption({ memeId: 1, text: 'Hello world' });

    expect(getAccessTokenSilently).toHaveBeenCalledTimes(1);
    const [, options] = fetchSpy.mock.calls[0];
    expect(options.headers).toEqual({
      Authorization: 'Bearer secret-access-jwt',
      'X-Requested-With': 'XMLHttpRequest',
      'Content-Type': 'application/json',
    });
  });

  it('renders HTML payloads strictly as plain text with zero DOM element injection', () => {
    const xssPayload = '<script>alert("xss")</script><img src="x" onerror="alert(1)">';
    const { container } = render(
      <CaptionList
        captions={[{ id: 1, memeId: 1, text: xssPayload, author: 'Mallory', votes: 0 }]}
        isAuthenticated={false}
        isAdmin={false}
      />,
    );

    expect(screen.getByText(xssPayload)).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });
});
