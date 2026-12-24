import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, ImagePlus, Send } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../features/memes/PageHeader';
import { ACCEPTED_IMAGE_TYPES, prepareImage } from '../services/imageFile';
import { ApiError } from '../types/domain';

const TITLE_MAX_LENGTH = 100;

export function SubmitMemePage() {
  const { api, user, markSessionExpired, openSignInModal } = useAppContext();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
      setPreviewUrl(null);
    };
  }, [file]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!api || isSending) return;
    if (!file) return setError('Choose an image first.');
    if (!title.trim()) return setError('Give your meme a title.');

    setError(null);
    setIsSending(true);
    try {
      const imageBase64 = await prepareImage(file);
      const meme = await api.submitMeme({ title: title.trim(), imageBase64 });
      navigate(meme.status === 'APPROVED' ? `/memes/${meme.id}` : '/my-memes');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        markSessionExpired();
        openSignInModal('submit-meme');
      }
      setError(err instanceof Error ? err.message : 'Could not send your meme. Please try again.');
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col gap-lg max-w-[672px] w-full mx-auto">
      <PageHeader
        title={isAdmin ? 'Publish a meme' : 'Submit a meme'}
        intro={
          isAdmin
            ? 'It goes live right away and starts its own battle.'
            : 'An admin reviews it first. Once approved, it goes live under your name.'
        }
      />

      <form
        onSubmit={(event) => void handleSubmit(event)}
        noValidate
        className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg p-md sm:p-lg flex flex-col gap-lg"
      >
        <div className="flex flex-col gap-sm">
          <label htmlFor="meme-image" className="font-label text-label-md text-ink uppercase">
            Image
          </label>
          {previewUrl && (
            <img
              src={previewUrl}
              alt="Preview of your meme"
              className="nb-border-3 rounded-md w-full max-h-[420px] object-contain bg-light-surface-muted"
            />
          )}
          <div className="flex items-center gap-sm">
            <ImagePlus className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
            <input
              id="meme-image"
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              disabled={isSending}
              onChange={(event) => {
                setFile(event.target.files?.[0] ?? null);
                setError(null);
              }}
              className="min-w-0 flex-1 font-body text-body-sm text-ink file:mr-md file:min-h-[44px] file:px-md file:rounded file:border-2 file:border-solid file:border-ink file:bg-secondary file:text-on-secondary file:font-label file:text-label-md file:cursor-pointer"
            />
          </div>
          <p className="font-body text-body-sm text-ink/80">PNG, JPEG, WebP or GIF.</p>
        </div>

        <div className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <label htmlFor="meme-title" className="font-label text-label-md text-ink uppercase">
              Title
            </label>
            <span className="font-mono text-mono-sm text-ink tabular-nums">
              {title.length} / {TITLE_MAX_LENGTH}
            </span>
          </div>
          <input
            id="meme-title"
            type="text"
            value={title}
            maxLength={TITLE_MAX_LENGTH}
            disabled={isSending}
            onChange={(event) => {
              setTitle(event.target.value);
              setError(null);
            }}
            className="nb-shadow-sm nb-border-3 min-h-[48px] w-full bg-light-surface text-ink rounded px-md py-sm font-body text-body-md focus:outline-none focus:ring-2 focus:ring-secondary disabled:opacity-60"
          />
        </div>

        {error && (
          <div role="alert" className="flex items-center gap-xs text-danger-ink font-label text-label-md">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" size="lg" fullWidth disabled={isSending}>
          <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{isSending ? 'Sending...' : isAdmin ? 'Publish now' : 'Send for review'}</span>
        </Button>
      </form>
    </div>
  );
}
