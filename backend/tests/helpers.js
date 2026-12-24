import request from 'supertest';
import { createApp } from '../src/app.js';
import { openDatabase, seedDatabase } from '../src/config/database.js';
import { HttpError } from '../src/utils/httpError.js';

export const ORIGIN = 'http://localhost:5173';
export const ADMIN = 'auth0|admin';

/**
 * TEST ONLY stand-in for Member 3's middleware. It follows the same contract
 * (sets req.auth.payload or fails with 401) but reads "Bearer <sub>" unverified.
 */
function testAuthenticate(req, res, next) {
  const sub = req.headers.authorization?.replace(/^Bearer /, '');
  if (!sub) return next(new HttpError(401, 'UNAUTHORIZED', 'Authentication required'));
  req.auth = { payload: { sub, name: `Name of ${sub}` } };
  next();
}

export function setup(options = {}) {
  const db = openDatabase(':memory:');
  seedDatabase(db);
  const app = createApp({
    db,
    authenticate: testAuthenticate,
    frontendOrigin: ORIGIN,
    adminSub: ADMIN,
    ...options,
  });

  const get = (url) => request(app).get(url);
  /** A write as the real frontend sends it. */
  const write = (method, url, sub) => {
    const req = request(app)[method](url).set('Origin', ORIGIN).set('X-Requested-With', 'XMLHttpRequest');
    return sub ? req.set('Authorization', `Bearer ${sub}`) : req;
  };
  const caption = (sub, text, memeId = 1) => write('post', '/api/captions', sub).send({ memeId, text });
  const vote = (sub, id) => write('post', `/api/captions/${id}/vote`, sub);
  const remove = (sub, id) => write('delete', `/api/admin/captions/${id}`, sub);

  return { app, db, get, write, caption, vote, remove };
}
