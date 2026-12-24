import { HttpError } from '../utils/httpError.js';

export function createImageController({ imageService }) {
  return {
    get(req, res) {
      const image = imageService.find(req.params.id);
      if (!image) throw new HttpError(404, 'IMAGE_NOT_FOUND', 'Image not found');
      res.set({
        'Content-Type': image.mimeType,
        'Cache-Control': 'public, max-age=31536000, immutable', // an id never changes content
        'Cross-Origin-Resource-Policy': 'cross-origin', // the frontend is on another origin
      });
      res.send(image.data);
    },
  };
}
