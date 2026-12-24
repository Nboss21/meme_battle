import { HttpError } from '../utils/httpError.js';

/** Must run after requireAuth. */
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'ADMIN') {
    return next(new HttpError(403, 'FORBIDDEN', 'Admin access required'));
  }
  next();
}
