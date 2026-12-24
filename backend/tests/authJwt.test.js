import http from 'node:http';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openDatabase, seedDatabase } from '../src/config/database.js';
import { createJwtAuthenticate } from '../src/middleware/authenticate.js';

const ORIGIN = 'http://localhost:5173';
const AUDIENCE = 'https://meme-battle-api';
const ADMIN_SUB = 'google-oauth2|admin-1';
const USER_SUB = 'google-oauth2|user-1';

let server;
let issuerBaseURL;
let issuer;
let goodKeys;
let rogueKeys;

async function signToken({
  sub = USER_SUB,
  aud = AUDIENCE,
  iss = issuer,
  exp = Math.floor(Date.now() / 1000) + 300,
  privateKey = goodKeys.privateKey,
  kid = 'test-key-1',
  extra = {},
} = {}) {
  return new SignJWT({ name: `User ${sub}`, ...extra })
    .setProtectedHeader({ alg: 'RS256', kid })
    .setSubject(sub)
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(privateKey);
}

beforeAll(async () => {
  goodKeys = await generateKeyPair('RS256');
  rogueKeys = await generateKeyPair('RS256');
  const publicJwk = await exportJWK(goodKeys.publicKey);
  publicJwk.kid = 'test-key-1';
  publicJwk.alg = 'RS256';
  publicJwk.use = 'sig';

  server = http.createServer((req, res) => {
    if (req.url === '/.well-known/openid-configuration') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          issuer,
          jwks_uri: `${issuerBaseURL}/.well-known/jwks.json`,
        }),
      );
      return;
    }
    if (req.url === '/.well-known/jwks.json') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ keys: [publicJwk] }));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  issuerBaseURL = `http://127.0.0.1:${port}`;
  issuer = `${issuerBaseURL}/`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('Auth0 RS256 JWT validation & RBAC', () => {
  let app;
  let db;

  beforeEach(() => {
    db = openDatabase(':memory:');
    seedDatabase(db);
    const authenticate = createJwtAuthenticate({
      issuerBaseURL,
      audience: AUDIENCE,
    });
    app = createApp({
      db,
      authenticate,
      frontendOrigin: ORIGIN,
      adminSub: ADMIN_SUB,
    });
  });

  it('rejects missing, malformed, invalid-signature, expired, wrong-audience, and wrong-issuer tokens with 401', async () => {
    const expiredToken = await signToken({ exp: Math.floor(Date.now() / 1000) - 60 });
    const rogueToken = await signToken({ privateKey: rogueKeys.privateKey });
    const wrongAudToken = await signToken({ aud: 'https://other-api.example' });
    const wrongIssToken = await signToken({ iss: 'https://wrong-tenant.auth0.com/' });

    expect((await request(app).get('/api/me')).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', 'Basic abc')).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', 'Bearer not.a.jwt')).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', `Bearer ${rogueToken}`)).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', `Bearer ${expiredToken}`)).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', `Bearer ${wrongAudToken}`)).status).toBe(401);
    expect((await request(app).get('/api/me').set('Authorization', `Bearer ${wrongIssToken}`)).status).toBe(401);
  });

  it('allows valid RS256 tokens on protected user routes and enforces server-side RBAC', async () => {
    const userToken = await signToken({ sub: USER_SUB, extra: { role: 'ADMIN' } });
    const adminToken = await signToken({ sub: ADMIN_SUB });

    // Verified identity ignores any "role" claim inside the token or request body.
    const meRes = await request(app).get('/api/me').set('Authorization', `Bearer ${userToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body).toEqual({ id: USER_SUB, name: `User ${USER_SUB}`, role: 'USER' });

    const createRes = await request(app)
      .post('/api/captions')
      .set('Origin', ORIGIN)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ memeId: 1, text: 'Legit JWT caption', role: 'ADMIN', userId: ADMIN_SUB });
    expect(createRes.status).toBe(201);

    // Ordinary user cannot delete captions -> 403
    const forbiddenDel = await request(app)
      .delete('/api/admin/captions/1')
      .set('Origin', ORIGIN)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenDel.status).toBe(403);

    // Admin user can delete captions -> 204
    const adminMe = await request(app).get('/api/me').set('Authorization', `Bearer ${adminToken}`);
    expect(adminMe.body.role).toBe('ADMIN');

    const adminDel = await request(app)
      .delete('/api/admin/captions/1')
      .set('Origin', ORIGIN)
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminDel.status).toBe(204);
  });

  it('allows public endpoints without authentication', async () => {
    expect((await request(app).get('/api/health')).status).toBe(200);
    expect((await request(app).get('/api/memes/current')).status).toBe(200);
    expect((await request(app).get('/api/captions')).status).toBe(200);
    expect((await request(app).get('/api/leaderboard')).status).toBe(200);
  });
});
