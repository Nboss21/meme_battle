import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { migrate } from './migrations.js';

const SEED_MEME = {
  title: 'One does not simply deploy on a Friday',
  imageUrl: 'https://i.imgflip.com/1bij.jpg',
};

/** Inserts the first challenge. Does nothing if any meme already exists. */
export function seedDatabase(db) {
  const result = db
    .prepare(
      `INSERT INTO memes (image_url, title, created_at, reviewed_at)
       SELECT ?, ?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE NOT EXISTS (SELECT 1 FROM memes)`,
    )
    .run(SEED_MEME.imageUrl, SEED_MEME.title);
  return result.changes === 1;
}

/** Opens the database and brings its schema up to date. Use ':memory:' in tests. */
export function openDatabase(filename) {
  if (filename !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });
  }
  const db = new Database(filename);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON'); // off by default in SQLite; needed for cascades
  migrate(db);
  return db;
}
