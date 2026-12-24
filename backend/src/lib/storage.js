import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

const MIME_TO_EXT = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

/**
 * Creates a branch-aware storage adapter for meme images.
 * - Uses Neon Object Storage (S3-compatible, path-style addressing) when AWS_* env vars are set.
 * - Falls back cleanly to local disk (`uploadsDir`) during offline/local dev before `neon deploy`.
 */
export function createImageStorage({
  uploadsDir = './data/uploads',
  endpoint = '',
  region = 'us-east-2',
  accessKeyId = '',
  secretAccessKey = '',
  bucket = 'meme-images',
} = {}) {
  const useS3 = Boolean(endpoint && accessKeyId && secretAccessKey && bucket);

  if (useS3) {
    const normalizedEndpoint = endpoint.replace(/\/+$/, '');
    const client = new S3Client({
      region,
      endpoint: normalizedEndpoint,
      forcePathStyle: true, // Required by Neon Object Storage
      credentials: { accessKeyId, secretAccessKey },
    });

    return {
      mode: 'neon-s3',
      bucket,
      async uploadImage({ buffer, mimeType }) {
        const ext = MIME_TO_EXT.get(mimeType);
        if (!ext) throw new Error(`Unsupported MIME type: ${mimeType}`);
        const key = `memes/${crypto.randomUUID()}${ext}`;
        await client.send(
          new PutObjectCommand({
            Bucket: bucket,
            Key: key,
            Body: buffer,
            ContentType: mimeType,
            CacheControl: 'public, max-age=31536000, immutable',
          }),
        );
        return {
          key,
          url: `${normalizedEndpoint}/${bucket}/${key}`,
        };
      },

      async deleteImage(imageUrl) {
        const prefix = `${normalizedEndpoint}/${bucket}/`;
        if (typeof imageUrl !== 'string' || !imageUrl.startsWith(prefix)) return;
        const key = imageUrl.slice(prefix.length);
        if (!key) return;
        try {
          await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
        } catch {
          // Best-effort cleanup
        }
      },
    };
  }

  const resolvedDir = path.resolve(uploadsDir);
  return {
    mode: 'local-disk',
    bucket: null,
    async uploadImage({ buffer, mimeType }) {
      const ext = MIME_TO_EXT.get(mimeType);
      if (!ext) throw new Error(`Unsupported MIME type: ${mimeType}`);
      await fs.mkdir(resolvedDir, { recursive: true });
      const filename = `${crypto.randomUUID()}${ext}`;
      await fs.writeFile(path.join(resolvedDir, filename), buffer);
      return {
        key: filename,
        url: `/uploads/${filename}`,
      };
    },

    async deleteImage(imageUrl) {
      if (typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) return;
      const filename = path.basename(imageUrl);
      try {
        await fs.unlink(path.join(resolvedDir, filename));
      } catch {
        // Best-effort cleanup
      }
    },
  };
}
