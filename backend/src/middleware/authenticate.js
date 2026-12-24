import { HttpError } from '../utils/httpError.js';

/**
 * MEMBER 3: replace this function with the Auth0 JWT middleware.
 *
 * Contract:
 *   - valid token:   set req.auth = { payload: <verified claims, including sub> }, call next()
 *   - invalid/none:  call next(err) with err.status = 401
 *
 * `auth()` from express-oauth2-jwt-bearer already behaves this way. See README.
 * Until then every protected route is refused; nothing is let through unverified.
 */
export function authenticate(req, res, next) {
  if (!req.headers.authorization) {
    return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
  }
  next(new HttpError(503, 'AUTH_NOT_CONFIGURED', 'Token validation is not configured yet'));
}
