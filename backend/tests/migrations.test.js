import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { openDatabase, seedDatabase } from '../src/config/database.js';
import { SCHEMA_VERSION } from '../src/config/migrations.js';

let dir;
let file;
beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meme-battle-'));
  file = path.join(dir, 'old.db');
});
afterEach(() => fs.rmSync(dir, { recursive: true }));

const backups = () => fs.readdirSync(dir).filter((name) => name.endsWith('.backup.db'));

it('upgrades a database made before migrations without losing data', () => {
  const old = new Database(file);
  old.exec(`
    CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'USER');
    CREATE TABLE memes (id INTEGER PRIMARY KEY AUTOINCREMENT, image_url TEXT NOT NULL, title TEXT NOT NULL);
    CREATE TABLE captions (id INTEGER PRIMARY KEY AUTOINCREMENT,
      meme_id INTEGER NOT NULL REFERENCES memes(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      text TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')));
    CREATE TABLE votes (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      caption_id INTEGER NOT NULL REFERENCES captions(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')), UNIQUE (user_id, caption_id));
    INSERT INTO users (id, name) VALUES ('ann', 'Ann'), ('bob', 'Bob');
    INSERT INTO memes (image_url, title) VALUES ('https://example.com/a.jpg', 'Old meme');
    INSERT INTO captions (meme_id, user_id, text) VALUES (1, 'ann', 'Old caption');
    INSERT INTO votes (user_id, caption_id) VALUES ('bob', 1);
  `);
  old.close();

  const db = openDatabase(file);
  expect(db.pragma('user_version', { simple: true })).toBe(SCHEMA_VERSION);
  expect(db.prepare('SELECT * FROM memes').get()).toMatchObject({
    id: 1, title: 'Old meme', status: 'APPROVED', submitted_by: null, created_at: expect.any(String),
  });
  expect(db.prepare('SELECT text FROM captions').get().text).toBe('Old caption');
  expect(db.prepare('SELECT COUNT(*) AS n FROM votes').get().n).toBe(1);
  expect(db.pragma('foreign_key_check')).toEqual([]);
  expect(seedDatabase(db)).toBe(false);
  db.close();

  expect(backups()).toHaveLength(1);
  openDatabase(file).close(); // already current: nothing to do
  expect(backups()).toHaveLength(1);
});

it('does not back up a brand-new database, and refuses one from newer code', () => {
  const db = openDatabase(file);
  expect(backups()).toEqual([]);
  db.pragma(`user_version = ${SCHEMA_VERSION + 1}`);
  db.close();
  expect(() => openDatabase(file)).toThrow(/newer/);
});
