import { useEffect, useState } from 'react';
import { fetchCaptions } from '../api/apiClient.js';
import { CaptionList } from '../components/CaptionList.jsx';

export function AdminPage({ api, me }) {
  const [captions, setCaptions] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  async function load() {
    try {
      setCaptions(await fetchCaptions());
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    if (me?.role === 'ADMIN') {
      load();
    }
  }, [me?.role]);

  if (me?.role !== 'ADMIN') {
    return (
      <section className="card error-box" role="alert">
        <h1>Access Denied (403)</h1>
        <p>Admin permission verified by the server is required to moderate captions.</p>
      </section>
    );
  }

  async function handleDelete(id) {
    setBusyId(id);
    setError('');
    try {
      await api.deleteAdminCaption(id);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="stack">
      <h1>Admin Moderation</h1>
      {error && (
        <div className="card error-box" role="alert">
          {error}
        </div>
      )}
      <CaptionList
        captions={captions}
        isAuthenticated={false}
        isAdmin={true}
        onDelete={handleDelete}
        busyId={busyId}
      />
    </section>
  );
}
