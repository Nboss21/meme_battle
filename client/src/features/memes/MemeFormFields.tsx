import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ImagePlus, Link2, Upload, X } from 'lucide-react';
import type { MemeInput } from '../../types/domain';

export const MEME_TITLE_MAX_LENGTH = 120;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface MemeFormFieldsProps {
  titleId: string;
  submitLabel: string;
  submittingLabel: string;
  isSubmitting: boolean;
  showSchedule?: boolean;
  error: string | null;
  onClearError: () => void;
  onSubmit: (input: MemeInput) => Promise<boolean>;
}

const SCHEDULE_PRESETS = [
  { label: 'Open-ended', hours: 0 },
  { label: '1 hour', hours: 1 },
  { label: '24 hours', hours: 24 },
  { label: '3 days', hours: 72 },
  { label: '7 days', hours: 168 },
];

export function MemeFormFields({
  titleId,
  submitLabel,
  submittingLabel,
  isSubmitting,
  showSchedule = false,
  error,
  onClearError,
  onSubmit,
}: MemeFormFieldsProps) {
  const [mode, setMode] = useState<'file' | 'url'>('file');
  const [title, setTitle] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [scheduleHours, setScheduleHours] = useState(0);
  const [oneCaptionPerUser, setOneCaptionPerUser] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [previewBroken, setPreviewBroken] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!file) {
      setFilePreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setFilePreview(url);
    setPreviewBroken(false);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const validateAndPickFile = (candidate: File | null) => {
    if (!candidate) return;
    if (!ALLOWED_MIME_TYPES.has(candidate.type)) {
      setLocalError('Please choose a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (candidate.size > MAX_UPLOAD_BYTES) {
      setLocalError(`Image is too large (${formatBytes(candidate.size)}). Max size is 5 MB.`);
      return;
    }
    setLocalError(null);
    onClearError();
    setMode('file');
    setFile(candidate);
  };

  const previewUrl =
    mode === 'file'
      ? filePreview
      : imageUrl.trim().match(/^https?:\/\//i)
        ? imageUrl.trim()
        : null;
  const displayError = localError || error;

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imageItem = items.find((item) => item.kind === 'file' && ALLOWED_MIME_TYPES.has(item.type));
    if (imageItem) {
      const pasted = imageItem.getAsFile();
      if (pasted) {
        e.preventDefault();
        validateAndPickFile(pasted);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isSubmitting) return;
    const dropped = e.dataTransfer.files?.[0] ?? null;
    validateAndPickFile(dropped);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.length > MEME_TITLE_MAX_LENGTH) {
      setLocalError(`Title must be between 1 and ${MEME_TITLE_MAX_LENGTH} characters.`);
      return;
    }

    const closesAt =
      showSchedule && scheduleHours > 0
        ? new Date(Date.now() + scheduleHours * 3_600_000).toISOString()
        : null;

    let payload: MemeInput;
    if (mode === 'file') {
      if (!file) {
        setLocalError('Drop, paste, or pick an image file (JPEG, PNG, WebP, or GIF, up to 5 MB).');
        return;
      }
      payload = {
        title: trimmedTitle,
        file,
        ...(closesAt ? { closesAt } : {}),
        ...(showSchedule ? { oneCaptionPerUser } : {}),
      };
    } else {
      const trimmedUrl = imageUrl.trim();
      if (!/^https?:\/\//i.test(trimmedUrl)) {
        setLocalError('Enter a valid image URL starting with http:// or https://.');
        return;
      }
      if (previewBroken) {
        setLocalError('That image URL could not be loaded. Check the link and try again.');
        return;
      }
      payload = {
        title: trimmedTitle,
        imageUrl: trimmedUrl,
        ...(closesAt ? { closesAt } : {}),
        ...(showSchedule ? { oneCaptionPerUser } : {}),
      };
    }

    setLocalError(null);
    onClearError();
    const ok = await onSubmit(payload);
    if (ok) {
      setTitle('');
      setImageUrl('');
      setFile(null);
      setPreviewBroken(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      onPaste={handlePaste}
      noValidate
      className="flex flex-col gap-md"
    >
      <div className="flex flex-col gap-xs">
        <div className="flex items-center justify-between gap-sm">
          <label htmlFor={titleId} className="font-label text-label-md text-ink uppercase">
            Meme Title
          </label>
          <span className="font-mono text-mono-sm text-ink tabular-nums">
            {title.length} / {MEME_TITLE_MAX_LENGTH}
          </span>
        </div>
        <input
          id={titleId}
          type="text"
          maxLength={MEME_TITLE_MAX_LENGTH}
          value={title}
          disabled={isSubmitting}
          onChange={(e) => {
            setTitle(e.target.value);
            setLocalError(null);
            onClearError();
          }}
          placeholder="e.g. When the build passes on the first try"
          className="nb-shadow-sm nb-border-2 w-full min-h-[48px] bg-light-surface text-ink rounded px-md py-sm font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60"
        />
      </div>

      <div
        role="group"
        aria-label="Image source"
        className="inline-flex border-2 border-ink rounded overflow-hidden nb-shadow-sm self-start"
      >
        <button
          type="button"
          aria-pressed={mode === 'file'}
          onClick={() => {
            setMode('file');
            setLocalError(null);
            setPreviewBroken(false);
            onClearError();
          }}
          className={[
            'px-md py-xs min-h-[44px] inline-flex items-center gap-xs font-label text-label-sm uppercase border-r-2 border-ink cursor-pointer',
            mode === 'file' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
          ].join(' ')}
        >
          <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Upload File</span>
        </button>
        <button
          type="button"
          aria-pressed={mode === 'url'}
          onClick={() => {
            setMode('url');
            setLocalError(null);
            setPreviewBroken(false);
            onClearError();
          }}
          className={[
            'px-md py-xs min-h-[44px] inline-flex items-center gap-xs font-label text-label-sm uppercase cursor-pointer',
            mode === 'url' ? 'bg-primary text-on-primary' : 'bg-light-surface text-ink hover:bg-light-surface-muted',
          ].join(' ')}
        >
          <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Image URL</span>
        </button>
      </div>

      {mode === 'file' ? (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!isSubmitting) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={[
            'nb-shadow-sm nb-border-2 border-dashed rounded-md p-md transition-colors',
            isDragging ? 'bg-primary/40 border-ink' : 'bg-light-background hover:bg-light-surface-muted',
          ].join(' ')}
        >
          <label className="flex flex-col items-center justify-center gap-xs text-center cursor-pointer">
            <ImagePlus className="w-7 h-7 text-ink" aria-hidden="true" />
            <span className="font-label text-label-md text-ink">
              {isDragging
                ? 'Drop your meme image here!'
                : file
                  ? 'Click, drop, or paste to replace'
                  : 'Drag & drop, paste (Ctrl+V), or click to pick'}
            </span>
            <span className="font-body text-body-sm text-ink/75">
              JPEG, PNG, WebP, or GIF · Max 5 MB
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="sr-only"
              disabled={isSubmitting}
              onChange={(e) => validateAndPickFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {file && (
            <div className="mt-sm pt-sm border-t-2 border-ink/15 flex items-center justify-between gap-sm">
              <span className="font-mono text-mono-sm text-ink truncate">
                {file.name} ({formatBytes(file.size)})
              </span>
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove selected image"
                className="nb-btn inline-flex items-center justify-center min-w-[32px] min-h-[32px] rounded-full bg-light-surface border-2 border-ink hover:bg-danger cursor-pointer shrink-0"
              >
                <X className="w-4 h-4 text-ink" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <input
          type="url"
          aria-label="Meme image URL"
          value={imageUrl}
          disabled={isSubmitting}
          onChange={(e) => {
            setImageUrl(e.target.value);
            setPreviewBroken(false);
            setLocalError(null);
            onClearError();
          }}
          placeholder="https://i.imgflip.com/..."
          className="nb-shadow-sm nb-border-2 w-full min-h-[48px] bg-light-surface text-ink rounded px-md py-sm font-body text-body-md placeholder:text-ink/50 focus:outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60"
        />
      )}

      {previewUrl && (
        <div className="nb-border-2 rounded-md overflow-hidden bg-light-surface-muted max-h-[240px] flex items-center justify-center relative">
          {previewBroken ? (
            <div className="p-md text-center flex flex-col gap-xs">
              <span className="font-label text-label-md text-danger-ink uppercase">
                Image failed to load
              </span>
              <span className="font-body text-body-sm text-ink/80">
                Make sure the link points directly to an image file.
              </span>
            </div>
          ) : (
            <img
              src={previewUrl}
              alt="Meme preview"
              onLoad={() => setPreviewBroken(false)}
              onError={() => setPreviewBroken(true)}
              className="max-h-[240px] w-full object-contain block"
            />
          )}
        </div>
      )}

      {showSchedule && (
        <div className="flex flex-col gap-xs">
          <span className="font-label text-label-sm text-ink uppercase">Round Duration</span>
          <div className="flex flex-wrap gap-xs" role="group" aria-label="Round duration preset">
            {SCHEDULE_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                aria-pressed={scheduleHours === preset.hours}
                onClick={() => setScheduleHours(preset.hours)}
                className={[
                  'px-sm py-xs min-h-[36px] rounded border-2 border-ink font-label text-label-sm cursor-pointer',
                  scheduleHours === preset.hours
                    ? 'bg-secondary text-on-secondary'
                    : 'bg-light-surface text-ink hover:bg-light-surface-muted',
                ].join(' ')}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <label className="mt-xs inline-flex items-center gap-sm cursor-pointer select-none font-label text-label-sm text-ink">
            <input
              type="checkbox"
              checked={oneCaptionPerUser}
              onChange={(e) => setOneCaptionPerUser(e.target.checked)}
              className="w-4 h-4 accent-[#191919] cursor-pointer"
            />
            <span>Limit to 1 caption per player</span>
          </label>
        </div>
      )}

      {displayError && (
        <div role="alert" className="flex items-center gap-xs text-danger-ink font-label text-label-sm">
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{displayError}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="nb-btn nb-shadow nb-border-3 w-full min-h-[48px] bg-primary text-on-primary rounded px-lg py-sm font-label text-label-md uppercase hover:bg-secondary cursor-pointer disabled:opacity-60"
      >
        {isSubmitting ? submittingLabel : submitLabel}
      </button>
    </form>
  );
}
