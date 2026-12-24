export function CaptionList({ captions, isAuthenticated, isAdmin, onVote, onDelete, busyId }) {
  if (!captions.length) {
    return <p>No captions yet. Be the first to submit one!</p>;
  }

  return (
    <ul className="caption-list">
      {captions.map((caption) => (
        <li key={caption.id} className="card caption-item">
          {/* Plain JSX text interpolation prevents XSS; never use dangerouslySetInnerHTML. */}
          <p className="caption-text">{caption.text}</p>
          <div className="caption-meta">
            <span>
              By <strong>{caption.author}</strong> · {caption.votes} vote{caption.votes === 1 ? '' : 's'}
            </span>
            <div className="caption-actions">
              {isAuthenticated && onVote && (
                <button
                  type="button"
                  disabled={busyId === caption.id}
                  onClick={() => onVote(caption.id)}
                >
                  Vote
                </button>
              )}
              {isAdmin && onDelete && (
                <button
                  type="button"
                  className="danger"
                  disabled={busyId === caption.id}
                  onClick={() => onDelete(caption.id)}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
