import { Flame, Send, Trophy } from 'lucide-react';
import { useApiData } from '../app/useApiData';
import { LeaderboardSkeleton, NetworkErrorPanel } from '../components/ui/StatusPanels';
import { ActionLink } from '../features/memes/ActionLink';
import { EmptyPanel } from '../features/memes/EmptyPanel';
import { MemeRow } from '../features/memes/MemeRow';
import { PageHeader } from '../features/memes/PageHeader';
import type { MemeBattleApi } from '../types/domain';

const loadMine = (api: MemeBattleApi, signal: AbortSignal) => api.myMemes(signal);

export function MyMemesPage() {
  const { data: memes, error, reload } = useApiData(loadMine);

  const submitLink = (
    <ActionLink to="/submit" primary>
      <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
      <span>Submit a meme</span>
    </ActionLink>
  );

  return (
    <div className="flex flex-col gap-lg">
      <PageHeader title="My memes" intro="Everything you sent in, and where it stands." action={submitLink} />

      {error && !memes ? (
        <NetworkErrorPanel message={error} onRetry={reload} />
      ) : !memes ? (
        <LeaderboardSkeleton label="Loading your memes" />
      ) : memes.length === 0 ? (
        <EmptyPanel title="Nothing here yet" text="Send in a meme and follow its status here." action={submitLink} />
      ) : (
        <ul className="flex flex-col gap-md">
          {memes.map((meme) => (
            <MemeRow key={meme.id} meme={meme}>
              {meme.status === 'APPROVED' && (
                <>
                  <ActionLink to={`/memes/${meme.id}`} primary>
                    <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Open battle</span>
                  </ActionLink>
                  <ActionLink to={`/memes/${meme.id}/leaderboard`}>
                    <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Leaderboard</span>
                  </ActionLink>
                </>
              )}
            </MemeRow>
          ))}
        </ul>
      )}
    </div>
  );
}
