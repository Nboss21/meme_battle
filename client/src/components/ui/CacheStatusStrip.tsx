import { useEffect, useState } from 'react';
import { Database, RefreshCw } from 'lucide-react';
import type { CacheMeta } from '../../types/domain';

export interface CacheStatusStripProps {
  cache: CacheMeta | null;
  isRefreshing: boolean;
  onRefresh: () => void;
  variant?: 'compact' | 'panel';
}

export function CacheStatusStrip({
  cache,
  isRefreshing,
  onRefresh,
  variant = 'compact',
}: CacheStatusStripProps) {
  const [remaining, setRemaining] = useState<number | null>(cache?.ttlSeconds ?? null);

  useEffect(() => {
    if (!cache || cache.ttlSeconds === null) {
      setRemaining(null);
      return;
    }

    const computeRemaining = () => {
      const elapsedSec = Math.floor((Date.now() - cache.receivedAtMs) / 1000);
      return Math.max(0, cache.ttlSeconds! - elapsedSec);
    };

    setRemaining(computeRemaining());
    const id = window.setInterval(() => {
      setRemaining(computeRemaining());
    }, 1000);

    return () => window.clearInterval(id);
  }, [cache]);

  const status = cache?.status ?? 'UNKNOWN';
  const badgeTone =
    status === 'HIT'
      ? 'bg-success text-on-success'
      : status === 'MISS'
        ? 'bg-primary text-on-primary'
        : 'bg-light-surface text-ink';

  const statusLabel =
    status === 'HIT'
      ? remaining !== null
        ? `Redis HIT • ${remaining}s`
        : 'Redis HIT'
      : status === 'MISS'
        ? remaining !== null
          ? `Redis MISS • ${remaining}s`
          : 'Redis MISS'
        : status === 'BYPASS'
          ? 'Redis BYPASS'
          : 'Cache unavailable';

  if (variant === 'panel') {
    return (
      <div className="nb-shadow-sm bg-light-surface-muted border-2 border-ink rounded-md px-md py-xs flex flex-wrap items-center gap-sm">
        <Database className="w-4 h-4 text-ink shrink-0" aria-hidden="true" />
        <span className="font-mono text-mono-sm text-ink uppercase">
          {cache?.simulated ? 'SIMULATED REDIS' : 'POWERED BY REDIS'}
        </span>
        <span
          role="status"
          className={[
            'border-2 border-ink rounded px-sm py-xs font-mono text-mono-sm uppercase tabular-nums',
            badgeTone,
          ].join(' ')}
        >
          {status === 'UNKNOWN' ? 'UNAVAILABLE' : status}
        </span>
        {remaining !== null && (status === 'HIT' || status === 'MISS') && (
          <span className="font-mono text-mono-sm text-ink tabular-nums">
            {remaining === 0 ? 'TTL 0s' : `Expires in ${remaining}s`}
          </span>
        )}
        {status === 'BYPASS' && (
          <span className="font-mono text-mono-sm text-ink/80">
            Uncached
          </span>
        )}
        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh Redis leaderboard cache"
          className="nb-btn ml-auto inline-flex items-center justify-center min-w-[44px] min-h-[44px] bg-light-surface border-2 border-ink rounded hover:bg-primary cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={['w-4 h-4 text-ink', isRefreshing ? 'animate-spin' : ''].join(' ')}
            aria-hidden="true"
          />
        </button>
      </div>
    );
  }

  return (
    <div className="bg-light-surface-muted border-t-2 border-ink px-sm sm:px-md py-sm flex flex-wrap items-center justify-between gap-xs sm:gap-sm">
      <div className="flex flex-wrap items-center gap-xs min-w-0">
        <span
          role="status"
          className={[
            'nb-shadow-sm inline-flex items-center gap-xs border-2 border-ink rounded-full px-sm py-xs font-mono text-mono-sm tabular-nums truncate',
            badgeTone,
          ].join(' ')}
        >
          {statusLabel}
        </span>
        {cache?.simulated && (
          <span className="font-mono text-mono-sm text-ink/75 uppercase shrink-0" title="Simulated cache metadata in mock mode">
            MOCK
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={isRefreshing}
        aria-label="Refresh leaderboard cache"
        className="nb-btn inline-flex items-center justify-center min-w-[44px] min-h-[44px] bg-light-surface border-2 border-ink rounded hover:bg-primary cursor-pointer disabled:opacity-60 shrink-0"
      >
        <RefreshCw
          className={['w-4 h-4 text-ink', isRefreshing ? 'animate-spin' : ''].join(' ')}
          aria-hidden="true"
        />
      </button>
    </div>
  );
}
