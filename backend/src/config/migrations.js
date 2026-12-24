/**
 * Ordered schema changes. PRAGMA user_version stores how many have been applied.
 * Never edit a released entry: append a new one instead.
 */
const MIGRATIONS = [
  // 1: original schema. IF NOT EXISTS lets databases created before migrations adopt it.
  `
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
  `,

  // 2: meme submissions. Memes that already exist are public, so they become APPROVED.
  `
  ALTER TABLE memes ADD COLUMN status TEXT NOT NULL DEFAULT 'APPROVED'
    CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED'));
  ALTER TABLE memes ADD COLUMN submitted_by TEXT REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE memes ADD COLUMN reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL;
  ALTER TABLE memes ADD COLUMN created_at TEXT;
  ALTER TABLE memes ADD COLUMN reviewed_at TEXT;   -- also the publication time when APPROVED

  UPDATE memes SET created_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
                   reviewed_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now');

  CREATE INDEX idx_memes_status ON memes (status, reviewed_at);
  CREATE INDEX idx_memes_submitter ON memes (submitted_by);

  CREATE TABLE images (
    id        TEXT PRIMARY KEY,           -- random UUID, so pending images cannot be guessed
    mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/gif', 'image/webp')),
    data      BLOB NOT NULL
  );
  `,
];

export const SCHEMA_VERSION = MIGRATIONS.length;

/** Applies missing migrations, each all-or-nothing. Backs up existing data first. */
export function migrate(db) {
  const version = db.pragma('user_version', { simple: true });
  if (version > SCHEMA_VERSION) {
    throw new Error(`Database schema v${version} is newer than this code (v${SCHEMA_VERSION})`);
  }
  if (version === SCHEMA_VERSION) return;

  const hasTables = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table'").get();
  if (hasTables && !db.memory) {
    const backup = `${db.name}.v${version}-${Date.now()}.backup.db`;
    db.prepare('VACUUM INTO ?').run(backup);
    console.log(`Database backed up to ${backup}`);
  }

  for (let next = version; next < SCHEMA_VERSION; next += 1) {
    db.transaction(() => {
      db.exec(MIGRATIONS[next]);
      db.pragma(`user_version = ${next + 1}`);
    }).immediate();
  }
}
