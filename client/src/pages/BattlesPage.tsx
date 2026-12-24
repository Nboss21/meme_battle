import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, MessageSquare, Trophy } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type { MemeSummary } from '../types/domain';
import { Badge } from '../components/ui/Badge';
import { NetworkErrorPanel } from '../components/ui/StatusPanels';

export function BattlesPage() {
  const { api, dataVersion } = useAppContext();
  const [battles, setBattles] = useState<MemeSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    setError(null);
    try {
      setBattles(await api.listMemes());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load meme battles.');
    } finally {
      setLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  return (
    <div className="flex flex-col gap-lg">
      <section className="flex flex-col gap-xs">
        <Badge tone="secondary" shape="sticker" rotate="left">
          ARCHIVE
        </Badge>
        <h1 className="font-display text-display-lg-mobile md:text-display-lg text-ink uppercase">
          ALL BATTLES
        </h1>
        <p className="font-body text-body-lg text-ink">
          Jump into the live round or revisit past meme battles and their winners.
        </p>
      </section>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="nb-shadow nb-border-3 bg-light-surface rounded-lg h-80 animate-pulse"
              aria-hidden="true"
            />
          ))}
        </div>
      ) : error ? (
        <NetworkErrorPanel message={error} onRetry={() => void load()} />
      ) : battles.length === 0 ? (
        <p className="font-body text-body-md text-ink text-center py-xl">
          No meme battles published yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-lg">
          {battles.map((battle) => (
            <article
              key={battle.id}
              className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden flex flex-col"
            >
              <div className="px-md py-sm border-b-2 border-ink flex items-center justify-between gap-sm">
                <Badge tone="primary" shape="sticker" mono>
                  {battle.label}
                </Badge>
                {battle.isLive && (
                  <Badge tone="success" mono>
                    LIVE
                  </Badge>
                )}
              </div>
              <div className="bg-light-surface-muted h-52 flex items-center justify-center overflow-hidden border-b-2 border-ink">
                <img
                  src={battle.imageUrl}
                  alt={battle.title}
                  className="w-full h-full object-contain block"
                />
              </div>
              <div className="p-md flex flex-col gap-sm flex-1 justify-between">
                <div className="flex flex-col gap-xs">
                  <h2 className="font-title text-title-md text-ink break-words">{battle.title}</h2>
                  <span className="inline-flex items-center gap-xs font-label text-label-sm text-ink/80">
                    <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {battle.captionCount} {battle.captionCount === 1 ? 'caption' : 'captions'}
                    </span>
                  </span>
                  {battle.winningCaption && (
                    <div className="bg-primary/30 border-2 border-ink rounded p-sm flex items-start gap-xs mt-xs">
                      <Trophy className="w-4 h-4 text-ink shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="font-body text-body-sm text-ink break-words">
                        &ldquo;{battle.winningCaption}&rdquo; ({battle.winningVotes ?? 0}{' '}
                        {battle.winningVotes === 1 ? 'vote' : 'votes'})
                      </p>
                    </div>
                  )}
                </div>

                <Link
                  to={battle.isLive ? '/' : `/?meme=${encodeURIComponent(battle.id)}`}
                  className="nb-btn nb-shadow-sm min-h-[44px] w-full inline-flex items-center justify-center gap-xs bg-primary text-on-primary border-2 border-ink rounded px-md py-sm font-label text-label-sm uppercase hover:bg-secondary"
                >
                  <span>{battle.isLive ? 'Join Live Battle' : 'View Battle'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
