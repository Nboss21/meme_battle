import { auth } from 'express-oauth2-jwt-bearer';
import { HttpError } from '../utils/httpError.js';

/**
 * Default stub middleware used when Auth0 is not configured yet.
 * Contract:
 *   - valid token:   set req.auth = { payload: <verified claims, including sub> }, call next()
 *   - invalid/none:  call next(err) with err.status = 401
 */
export function authenticate(req, res, next) {
  if (!req.headers.authorization) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  next(new HttpError(503, 'AUTH_NOT_CONFIGURED', 'Token validation is not configured yet'));
}

/**
 * Creates the Auth0 JWT bearer middleware when issuerBaseUrl and audience are set.
 * Falls back to the strict stub otherwise so unverified tokens are never accepted.
 */
export function createAuthenticate({ issuerBaseUrl, audience }) {
  if (!issuerBaseUrl || !audience) {
    return authenticate;
  }
  const verifyJwt = auth({
    issuerBaseURL: issuerBaseUrl,
    audience,
    tokenSigningAlg: 'RS256',
  });
  return (req, res, next) => {
    verifyJwt(req, res, (err) => {
      if (!err) return next();
      if (err.status === 401 || err.statusCode === 401) {
        return next(new HttpError(401, 'UNAUTHORIZED', 'Invalid or missing access token'));
      }
      next(err);
    });
  };
}
