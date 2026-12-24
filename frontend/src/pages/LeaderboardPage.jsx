import { useEffect, useState } from 'react';
import { fetchLeaderboard } from '../api/apiClient.js';

export function LeaderboardPage() {
  const [rows, setRows] = useState([]);
  const [cacheInfo, setCacheInfo] = useState({ status: 'UNKNOWN', ttl: '0' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchLeaderboard()
      .then(({ data, cacheStatus, cacheTtl }) => {
        if (cancelled) return;
        setRows(data);
        setCacheInfo({ status: cacheStatus, ttl: cacheTtl });
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) return <p>Loading leaderboard...</p>;

  return (
    <section className="stack">
      <div className="row-between">
        <h1>Leaderboard</h1>
        <span className="status-pill">
          X-Cache: {cacheInfo.status} (TTL: {cacheInfo.ttl}s)
        </span>
      </div>

      {error && (
        <div className="card error-box" role="alert">
          {error}
        </div>
      )}

      {!rows.length ? (
        <p>No ranked captions yet.</p>
      ) : (
        <ol className="caption-list">
          {rows.map((entry) => (
            <li key={entry.captionId} className="card caption-item">
              <div className="row-between">
                <strong>#{entry.rank}</strong>
                <span>{entry.votes} votes</span>
              </div>
              <p className="caption-text">{entry.text}</p>
              <small>By {entry.author}</small>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
