import crypto from 'node:crypto';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { initDatabase, openDatabase, seedDatabase } from '../src/config/database.js';
import { env } from '../src/config/env.js';
import { HttpError } from '../src/utils/httpError.js';

export const ORIGIN = 'http://localhost:5173';
export const ADMIN = 'auth0|admin';
// Isolated test schemas use SET search_path via startup options, which requires Neon's direct (non-pooled) host.
const rawTestUrl = process.env.TEST_DATABASE_URL || env.databaseUrl;
export const TEST_DB_URL = rawTestUrl ? rawTestUrl.replace('-pooler.', '.') : '';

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

export async function setup(options = {}) {
  const schema = `mb_test_${crypto.randomUUID().replace(/-/g, '')}`;
  const adminDb = openDatabase(TEST_DB_URL, { max: 1 });
  await adminDb.query(`CREATE SCHEMA "${schema}"`);

  const db = openDatabase(TEST_DB_URL, { schema, max: 5 });
  await initDatabase(db);
  await seedDatabase(db);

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

  async function cleanup() {
    await db.end();
    await adminDb.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
    await adminDb.end();
  }

  return { app, db, get, write, caption, vote, remove, cleanup };
}
