import { Link } from 'react-router-dom';
import { MessageSquare, Send, Trophy } from 'lucide-react';
import { useApiData } from '../app/useApiData';
import { Badge } from '../components/ui/Badge';
import { LeaderboardSkeleton, NetworkErrorPanel } from '../components/ui/StatusPanels';
import { ActionLink } from '../features/memes/ActionLink';
import { EmptyPanel } from '../features/memes/EmptyPanel';
import { MemeImage } from '../features/memes/MemeImage';
import { PageHeader } from '../features/memes/PageHeader';
import type { MemeBattleApi } from '../types/domain';

const loadMemes = (api: MemeBattleApi, signal: AbortSignal) => api.listMemes(signal);

export function MemesPage() {
  const { data: memes, error, reload } = useApiData(loadMemes);

  const submitLink = (
    <ActionLink to="/submit" primary>
      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Submit a meme</span>
    </ActionLink>
  );

  return (
    <div className="flex flex-col gap-lg">
      <PageHeader
        title="Pick your battle"
        intro="Every meme has its own captions and its own leaderboard."
        action={submitLink}
      />

      {error && !memes ? (
        <NetworkErrorPanel message={error} onRetry={reload} />
      ) : !memes ? (
        <LeaderboardSkeleton label="Loading memes" />
      ) : memes.length === 0 ? (
        <EmptyPanel title="No battles yet" text="Send in the first meme." action={submitLink} />
      ) : (
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-lg">
          {memes.map((meme) => (
            <li
              key={meme.id}
              className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden flex flex-col min-w-0"
            >
              <Link to={`/memes/${meme.id}`} className="group flex flex-col flex-1">
                <MemeImage src={meme.imageUrl} alt="" className="aspect-[4/3] border-b-2 border-ink" />
                <div className="p-md flex flex-col gap-xs flex-1">
                  <Badge tone="primary" shape="sticker" mono className="self-start">
                    {meme.label}
                  </Badge>
                  <h2 className="font-title text-title-lg text-ink break-words group-hover:underline">
                    {meme.title}
                  </h2>
                  <p className="font-body text-body-sm text-ink break-words">
                    Posted by <strong>{meme.authorName ?? 'Meme Battle'}</strong>
                  </p>
                </div>
              </Link>
              <div className="px-md pb-md flex items-center justify-between gap-sm">
                <span className="inline-flex items-center gap-xs font-label text-label-md text-ink tabular-nums">
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {meme.captionCount} {meme.captionCount === 1 ? 'caption' : 'captions'}
                </span>
                <ActionLink to={`/memes/${meme.id}/leaderboard`}>
                  <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Leaderboard</span>
                  <span className="sr-only"> for {meme.title}</span>
                </ActionLink>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
