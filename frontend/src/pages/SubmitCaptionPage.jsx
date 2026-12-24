import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { captionFormSchema, fetchCurrentMeme } from '../api/apiClient.js';

export function SubmitCaptionPage({ api }) {
  const navigate = useNavigate();
  const [memeId, setMemeId] = useState(1);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchCurrentMeme()
      .then((meme) => {
        if (meme?.id) setMemeId(meme.id);
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    const parsed = captionFormSchema.safeParse({ memeId, text });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Invalid caption');
      return;
    }

    setSubmitting(true);
    try {
      await api.createCaption(parsed.data);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card stack">
      <h1>Submit a Caption</h1>
      <form onSubmit={handleSubmit} className="stack">
        <label htmlFor="caption-input">Caption (1–150 characters)</label>
        <textarea
          id="caption-input"
          rows={3}
          maxLength={150}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Write your funniest caption..."
        />
        <small>{text.trim().length} / 150</small>
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Submitting...' : 'Submit Caption'}
        </button>
      </form>
    </section>
  );
}
