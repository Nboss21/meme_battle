/** Public identifiers from the Auth0 dashboard. A client secret must never appear here. */
export const authConfig = {
  domain: (import.meta.env.VITE_AUTH0_DOMAIN ?? '').trim(),
  clientId: (import.meta.env.VITE_AUTH0_CLIENT_ID ?? '').trim(),
  audience: (import.meta.env.VITE_AUTH0_AUDIENCE ?? '').trim(),
};

export const isAuthConfigured = Boolean(
  authConfig.domain && authConfig.clientId && authConfig.audience,
);
