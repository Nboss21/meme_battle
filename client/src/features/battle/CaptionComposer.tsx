import { AlertCircle, Pencil, Send, Zap } from 'lucide-react';
import { Button } from '../../components/ui/Button';

export const CAPTION_MAX_LENGTH = 150;

export interface CaptionComposerProps {
  draft: string;
  onDraftChange: (value: string) => void;
  isGuest: boolean;
  isSubmitting: boolean;
  disabled?: boolean;
  validationError: string | null;
  submitError: string | null;
  onSubmit: () => void;
  onGuestPrompt: () => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

export function CaptionComposer({
  draft,
  onDraftChange,
  isGuest,
  isSubmitting,
  disabled = false,
  validationError,
  submitError,
  onSubmit,
  onGuestPrompt,
  inputRef,
}: CaptionComposerProps) {
  const charCount = draft.length;
  const hasError = Boolean(validationError || submitError);
  const isLocked = isSubmitting || disabled;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (isGuest) {
          onGuestPrompt();
          return;
        }
        onSubmit();
      }}
      noValidate
      className="flex flex-col gap-md"
    >
      <div className="flex items-center justify-between gap-sm">
        <label
          htmlFor="caption-composer-input"
          className="inline-flex items-center gap-xs font-label text-label-md text-ink uppercase"
        >
          <Pencil className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>YOUR CAPTION</span>
        </label>
        <span
          className={[
            'font-mono text-mono-sm tabular-nums',
            charCount >= CAPTION_MAX_LENGTH ? 'text-danger-ink' : 'text-ink',
          ].join(' ')}
        >
          {charCount} / {CAPTION_MAX_LENGTH}
        </span>
      </div>

      <div className="relative">
        <textarea
          ref={inputRef}
          id="caption-composer-input"
          rows={3}
          maxLength={CAPTION_MAX_LENGTH}
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          disabled={isLocked}
          aria-invalid={hasError ? 'true' : undefined}
          aria-describedby={hasError ? 'caption-composer-error' : undefined}
          placeholder={disabled ? 'This battle round is closed.' : 'Your funniest thought goes here...'}
          className={[
            'nb-shadow w-full min-h-[104px] bg-light-surface text-ink rounded px-md py-md font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 resize-none disabled:opacity-60',
            hasError ? 'nb-border-danger-3 focus:ring-danger' : 'nb-border-3 focus:ring-secondary',
          ].join(' ')}
        />
      </div>

      {hasError && (
        <div
          id="caption-composer-error"
          role="alert"
          className="flex items-center gap-xs text-danger-ink font-label text-label-md"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{validationError || submitError}</span>
        </div>
      )}

      {disabled ? (
        <p className="nb-border-2 bg-light-surface-muted rounded px-md py-sm font-label text-label-md text-ink text-center uppercase">
          Round closed — voting and new captions are locked.
        </p>
      ) : isGuest ? (
        <>
          <Button type="submit" variant="primary" size="lg" fullWidth>
            <Zap className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>SIGN IN TO JOIN THE BATTLE</span>
          </Button>
          <p className="font-body text-body-sm text-ink text-center">
            Free to play. Funny is optional.
          </p>
        </>
      ) : (
        <>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isSubmitting}
          >
            <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>{isSubmitting ? 'DROPPING...' : 'DROP CAPTION'}</span>
          </Button>
          <p className="font-body text-body-sm text-ink text-center">
            Make it funny. Keep it friendly.
          </p>
        </>
      )}
    </form>
  );
}
