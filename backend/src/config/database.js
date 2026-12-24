import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS users (
    id   TEXT PRIMARY KEY,               -- verified OIDC subject
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN'))
  );

  CREATE TABLE IF NOT EXISTS memes (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    image_url TEXT NOT NULL,
    title     TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS captions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    meme_id    INTEGER NOT NULL REFERENCES memes(id) ON DELETE CASCADE,
    user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text       TEXT    NOT NULL CHECK (length(trim(text)) BETWEEN 1 AND 150),
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
  );

  CREATE TABLE IF NOT EXISTS votes (
    user_id    TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    caption_id INTEGER NOT NULL REFERENCES captions(id) ON DELETE CASCADE,
    created_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (user_id, caption_id)
  );

  CREATE INDEX IF NOT EXISTS idx_captions_meme ON captions (meme_id, created_at);
  CREATE INDEX IF NOT EXISTS idx_captions_user ON captions (user_id);
  CREATE INDEX IF NOT EXISTS idx_votes_caption ON votes (caption_id);
`;

const SEED_MEME = {
  title: 'One does not simply deploy on a Friday',
  imageUrl: 'https://i.imgflip.com/1bij.jpg',
};

/** Inserts the first challenge. Does nothing if any meme already exists. */
export function seedDatabase(db) {
  const result = db
    .prepare(
      `INSERT INTO memes (image_url, title)
       SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM memes)`,
    )
    .run(SEED_MEME.imageUrl, SEED_MEME.title);
  return result.changes === 1;
}

/** Opens the database and creates the tables. Use ':memory:' in tests. */
export function openDatabase(filename) {
  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON'); // off by default in SQLite; needed for cascades
  db.exec(SCHEMA);
  return db;
}
