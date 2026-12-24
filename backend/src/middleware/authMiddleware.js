import { HttpError } from '../utils/httpError.js';

/**
 * Builds the guard for protected routes: verify the token, then load the user.
 * Afterwards req.user = { id, name, role } can be trusted by controllers.
 */
export function createRequireAuth({ authenticate, userService }) {
  async function loadUser(req, res, next) {
    try {
      const claims = req.auth?.payload;
      if (typeof claims?.sub !== 'string' || !claims.sub) {
        return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
      }
      req.user = await userService.syncFromClaims(claims);
      next();
    } catch (err) {
      next(err);
    }
  }
  return [authenticate, loadUser];
}

/**
 * Optional auth for public read routes: if a valid token is present, populates
 * req.user so responses can include viewer-specific flags (isOwner, viewerHasVoted).
 * Anonymous or unverified requests continue cleanly with req.user undefined.
 */
export function createOptionalAuth({ authenticate, userService }) {
  return function optionalAuth(req, res, next) {
    if (!req.headers.authorization) return next();
    authenticate(req, res, async (err) => {
      if (err) return next();
      try {
        const claims = req.auth?.payload;
        if (typeof claims?.sub === 'string' && claims.sub) {
          req.user = await userService.syncFromClaims(claims);
        }
        next();
      } catch (syncErr) {
        next(syncErr);
      }
    });
  };
}
