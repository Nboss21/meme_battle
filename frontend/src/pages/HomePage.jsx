import { useAuth0 } from '@auth0/auth0-react';
import { useEffect, useState } from 'react';
import { fetchCaptions, fetchCurrentMeme } from '../api/apiClient.js';
import { CaptionList } from '../components/CaptionList.jsx';

export function HomePage({ api, me }) {
  const { isAuthenticated, loginWithRedirect } = useAuth0();
  const [meme, setMeme] = useState(null);
  const [captions, setCaptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function loadArena() {
    setError('');
    try {
      const [memeData, captionData] = await Promise.all([fetchCurrentMeme(), fetchCaptions()]);
      setMeme(memeData);
      setCaptions(captionData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadArena();
  }, []);

  async function handleVote(captionId) {
    setBusyId(captionId);
    setError('');
    try {
      await api.voteCaption(captionId);
      await loadArena();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(captionId) {
    setBusyId(captionId);
    setError('');
    try {
      await api.deleteAdminCaption(captionId);
      await loadArena();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p>Loading meme challenge...</p>;

  return (
    <section className="stack">
      {error && (
        <div className="card error-box" role="alert">
          {error}
        </div>
      )}

      {meme && (
        <article className="card meme-card">
          <h1>{meme.title}</h1>
          <img src={meme.image_url} alt={meme.title} className="meme-image" />
        </article>
      )}

      {!isAuthenticated && (
        <div className="card notice-box">
          <p>Viewing captions is public. Sign in to submit captions or vote.</p>
          <button type="button" onClick={() => loginWithRedirect()}>
            Log In to Participate
          </button>
        </div>
      )}

      <h2>Captions</h2>
      <CaptionList
        captions={captions}
        isAuthenticated={isAuthenticated}
        isAdmin={me?.role === 'ADMIN'}
        onVote={handleVote}
        onDelete={handleDelete}
        busyId={busyId}
      />
    </section>
  );
}
