import multer from 'multer';
import { HttpError } from '../utils/httpError.js';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function matchesImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return true;
  }
  // GIF: GIF87a or GIF89a
  const ascii6 = buffer.subarray(0, 6).toString('ascii');
  if (ascii6 === 'GIF87a' || ascii6 === 'GIF89a') return true;
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

export function createOptionalImageUpload(storage) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    fileFilter(_req, file, cb) {
      if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
        return cb(new HttpError(400, 'VALIDATION_ERROR', 'Only JPEG, PNG, WebP, or GIF images are allowed'));
      }
      cb(null, true);
    },
  }).single('image');

  return function optionalImageUpload(req, res, next) {
    if (!req.is('multipart/form-data')) return next();
    upload(req, res, async (err) => {
      if (err) {
        if (err instanceof HttpError) return next(err);
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new HttpError(400, 'VALIDATION_ERROR', 'Image must be 5 MB or smaller'));
        }
        return next(new HttpError(400, 'VALIDATION_ERROR', 'Invalid image upload'));
      }
      if (!req.file) return next();
      if (!matchesImageMagicBytes(req.file.buffer)) {
        return next(new HttpError(400, 'VALIDATION_ERROR', 'Uploaded file is not a valid image'));
      }
      try {
        const stored = await storage.uploadImage({
          buffer: req.file.buffer,
          mimeType: req.file.mimetype,
        });
        req.uploadedImageUrl = stored.url;
        next();
      } catch (uploadErr) {
        next(uploadErr);
      }
    });
  };
}
