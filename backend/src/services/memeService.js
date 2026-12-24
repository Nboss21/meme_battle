export function createMemeService({ db }) {
  // The newest meme is the active challenge.
  const current = db.prepare('SELECT id, title, image_url FROM memes ORDER BY id DESC LIMIT 1');
  const byId = db.prepare('SELECT id FROM memes WHERE id = ?');

  return {
    getCurrent: () => current.get(),
    exists: (id) => byId.get(id) !== undefined,
  };
}
