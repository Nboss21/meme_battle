import { HttpError } from '../utils/httpError.js';

/**
 * Builds the guard for protected routes: verify the token, then load the user.
 * Afterwards req.user = { id, name, role } can be trusted by controllers.
 */
export function createRequireAuth({ authenticate, userService }) {
  function loadUser(req, res, next) {
    const claims = req.auth?.payload;
    if (typeof claims?.sub !== 'string' || !claims.sub) {
      return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    req.user = userService.syncFromClaims(claims);
    next();
  }
  return [authenticate, loadUser];
}
