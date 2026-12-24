import { STATUS_CODES } from 'node:http';
import { HttpError } from '../utils/httpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'NOT_FOUND', 'Route not found'));
}

// Express recognises error handlers by their four parameters, so keep `next`.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status >= 400 && err.status < 600 ? err.status : 500;
  if (status >= 500 && !(err instanceof HttpError)) console.error(err);

  if (err instanceof HttpError) {
    return res.status(status).json({ error: { code: err.code, message: err.message } });
  }

  // Errors from libraries (body parser, JWT validation): keep the status, hide the details.
  if (err.headers) res.set(err.headers); // e.g. WWW-Authenticate
  const message = status >= 500 ? 'Internal server error' : STATUS_CODES[status] || 'Request failed';
  const code = message.toUpperCase().replace(/[^A-Z]+/g, '_');
  res.status(status).json({ error: { code, message } });
}
