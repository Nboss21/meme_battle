import { useState } from 'react';

/** A whole meme, never cropped: its text is often at the very edge. */
export function MemeImage({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  return (
    <div
      className={`bg-light-surface-muted flex items-center justify-center overflow-hidden ${className}`}
    >
      {!src || brokenSrc === src ? (
        <span className="p-md font-label text-label-md text-ink uppercase text-center">Image unavailable</span>
      ) : (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setBrokenSrc(src)}
          className="w-full h-full object-contain block"
        />
      )}
    </div>
  );
}
