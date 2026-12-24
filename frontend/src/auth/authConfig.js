export function getAuthConfig() {
  return {
    domain: (import.meta.env.VITE_AUTH0_DOMAIN || '').trim(),
    clientId: (import.meta.env.VITE_AUTH0_CLIENT_ID || '').trim(),
    audience: (import.meta.env.VITE_AUTH0_AUDIENCE || 'https://meme-battle-api').trim(),
  };
}

export function isAuthConfigured(config = getAuthConfig()) {
  return Boolean(config.domain && config.clientId && config.audience);
}
