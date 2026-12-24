import { randomUUID } from 'node:crypto';
import { HttpError } from '../utils/httpError.js';

/** Detects the type from the file's own bytes; a type claimed by the client is not trusted. */
export function detectImageType(data) {
  const ascii = (start, end) => data.toString('latin1', start, end);
  if (ascii(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (ascii(0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  if (['GIF87a', 'GIF89a'].includes(ascii(0, 6))) return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export function createImageService({ db }) {
  const insert = db.prepare('INSERT INTO images (id, mime_type, data) VALUES (?, ?, ?)');
  const find = db.prepare('SELECT mime_type AS mimeType, data FROM images WHERE id = ?');

  return {
    /** Stores the image and returns its path on this API. */
    save(data) {
      const type = detectImageType(data);
      if (!type) {
        throw new HttpError(400, 'INVALID_IMAGE', 'Image must be a PNG, JPEG, GIF or WebP file');
      }
      const id = randomUUID();
      insert.run(id, type, data);
      return `/api/images/${id}`;
    },
    find: (id) => find.get(id),
  };
}
