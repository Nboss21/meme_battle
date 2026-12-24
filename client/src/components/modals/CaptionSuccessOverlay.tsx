import { useEffect, useRef, useState } from 'react';
import { ArrowDown, Check, X } from 'lucide-react';
import { ChompCelebrate } from '../ui/Illustrations';

export interface CaptionSuccessOverlayProps {
  captionText: string | null;
  onDismiss: () => void;
  onSeeCaption: () => void;
}

export function CaptionSuccessOverlay({
  captionText,
  onDismiss,
  onSeeCaption,
}: CaptionSuccessOverlayProps) {
  const [paused, setPaused] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!captionText || paused) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = window.setTimeout(() => {
      onDismiss();
    }, 3500);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [captionText, paused, onDismiss]);

  if (!captionText) return null;

  return (
    <div
      className="fixed bottom-md inset-x-md sm:inset-x-auto sm:bottom-lg sm:right-lg z-40 pointer-events-none sm:max-w-[390px] sm:w-[calc(100%-32px)]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* Mobile compact toast */}
      <aside
        role="status"
        aria-live="polite"
        className="sm:hidden pointer-events-auto nb-shadow-lg nb-border-3 bg-success text-on-success rounded-lg p-md flex items-center justify-between gap-sm"
      >
        <div className="flex items-center gap-sm min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-primary border-2 border-ink shrink-0">
            <Check className="w-5 h-5 text-ink" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex flex-col">
            <span className="font-label text-label-md text-ink uppercase">CAPTION DROPPED!</span>
            <span className="font-body text-body-sm text-ink truncate">Officially in the battle.</span>
          </div>
        </div>
        <div className="flex items-center gap-xs shrink-0">
          <button
            type="button"
            onClick={onSeeCaption}
            className="nb-btn nb-shadow-sm min-h-[44px] bg-primary text-on-primary border-2 border-ink rounded px-sm py-xs font-label text-label-sm uppercase cursor-pointer"
          >
            SEE
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss toast"
            className="nb-btn nb-shadow-sm min-w-[44px] min-h-[44px] rounded-full bg-light-surface text-ink border-2 border-ink inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {/* Desktop collectible achievement sticker overlay */}
      <aside
        role="status"
        aria-live="polite"
        className="hidden sm:flex pointer-events-auto nb-shadow-lg nb-border-3 bg-success text-on-success rounded-lg p-lg relative flex-col gap-md max-h-[calc(100vh-2rem)] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="nb-btn nb-shadow-sm absolute top-sm right-sm min-w-[40px] min-h-[40px] rounded-full bg-light-surface text-ink border-2 border-ink inline-flex items-center justify-center hover:bg-danger cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex items-center justify-center pt-xs">
          <ChompCelebrate />
        </div>

        <div className="flex flex-col gap-xs text-center">
          <h3 className="font-headline text-headline-md text-ink uppercase">CAPTION DROPPED!</h3>
          <p className="font-body text-body-sm text-ink">
            Your masterpiece is officially in the battle.
          </p>
        </div>

        <div className="nb-shadow-sm bg-light-surface text-ink border-2 border-ink rounded-md p-md flex items-start gap-sm">
          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-ink text-on-ink shrink-0 mt-xs">
            <Check className="w-4 h-4" aria-hidden="true" />
          </span>
          <p className="font-body text-body-sm text-ink break-words">
            &ldquo;{captionText}&rdquo;
          </p>
        </div>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onSeeCaption}
            className="nb-btn nb-shadow-sm min-h-[44px] inline-flex items-center justify-center gap-xs bg-primary text-on-primary border-2 border-ink rounded px-md py-sm font-label text-label-md uppercase hover:bg-light-surface cursor-pointer"
          >
            <span>SEE MY CAPTION</span>
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </aside>
    </div>
  );
}
