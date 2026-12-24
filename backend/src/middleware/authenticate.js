import { auth } from 'express-oauth2-jwt-bearer';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Creates the official Auth0 RS256 JWT validation middleware.
 * Verifies signature via JWKS, issuer, audience, and expiration.
 * Any missing, malformed, expired, or invalid token fails with HTTP 401.
 */
export function createJwtAuthenticate({ issuerBaseURL, audience, issuer, jwksUri }) {
  const jwtCheck = auth({
    issuerBaseURL,
    audience,
    ...(issuer ? { issuer } : {}),
    ...(jwksUri ? { jwksUri } : {}),
    tokenSigningAlg: 'RS256',
  });

  return function jwtAuthenticate(req, res, next) {
    jwtCheck(req, res, (err) => {
      if (!err) return next();
      // Normalize malformed/missing/invalid bearer errors to 401 while keeping WWW-Authenticate.
      if (err.status >= 400 && err.status < 500) {
        err.status = 401;
        err.statusCode = 401;
      }
      return next(err);
    });
  };
}

let configuredMiddleware = null;
let configuredKey = '';

function getConfiguredMiddleware() {
  if (!env.auth0IssuerBaseUrl || !env.auth0Audience) return null;
  const key = `${env.auth0IssuerBaseUrl}|${env.auth0Audience}`;
  if (!configuredMiddleware || configuredKey !== key) {
    configuredMiddleware = createJwtAuthenticate({
      issuerBaseURL: env.auth0IssuerBaseUrl,
      audience: env.auth0Audience,
    });
    configuredKey = key;
  }
  return configuredMiddleware;
}

/**
 * Express middleware that validates Auth0 Bearer JWTs when AUTH0_ISSUER_BASE_URL
 * and AUTH0_AUDIENCE are configured. When unconfigured, refuses unauthenticated
 * requests with 401 and token-bearing requests with 503 AUTH_NOT_CONFIGURED.
 */
export function authenticate(req, res, next) {
  const middleware = getConfiguredMiddleware();
  if (middleware) {
    return middleware(req, res, next);
  }
  if (!req.headers.authorization) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  return next(new HttpError(503, 'AUTH_NOT_CONFIGURED', 'Token validation is not configured yet'));
}
