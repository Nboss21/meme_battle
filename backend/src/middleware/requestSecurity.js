import { HttpError } from '../utils/httpError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const MULTIPART_ALLOWED_PATHS = new Set(['/api/memes/submissions', '/api/admin/memes']);

/**
 * CSRF checks for writes: exact Origin match, a custom header that cross-site forms
 * cannot send, and JSON-only bodies (except multipart image uploads on meme routes).
 */
export function createWriteGuard(frontendOrigins) {
  const allowed = new Set(Array.isArray(frontendOrigins) ? frontendOrigins : [frontendOrigins]);
  return function writeGuard(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const origin = req.get('Origin');
    if (!origin || !allowed.has(origin)) {
      return next(new HttpError(403, 'INVALID_ORIGIN', 'Request origin is not allowed'));
    }
    if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
      return next(new HttpError(403, 'MISSING_HEADER', 'X-Requested-With: XMLHttpRequest is required'));
    }
    // Votes and deletes have no body. Browsers then send "Content-Length: 0",
    // which req.is() would treat as a body of the wrong type.
    const isEmpty = req.get('Content-Length') === '0';
    const allowMultipart = MULTIPART_ALLOWED_PATHS.has(req.path) && Boolean(req.is('multipart/form-data'));
    if (!isEmpty && !allowMultipart && req.is('application/json') === false) {
      return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Request body must be application/json'));
    }
    next();
  };
}
