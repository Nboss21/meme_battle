import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUp, Award, Check, MessageSquare, Send, Trophy } from 'lucide-react';
import { useAppContext } from '../app/AppContext';
import { ApiError } from '../types/domain';
import type { AvatarColor, UserStats } from '../types/domain';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { NetworkErrorPanel, SessionExpiredPanel } from '../components/ui/StatusPanels';

const AVATAR_SWATCHES: ReadonlyArray<{ color: AvatarColor; label: string; bg: string }> = [
  { color: 'primary', label: 'Yellow', bg: 'bg-primary' },
  { color: 'secondary', label: 'Blue', bg: 'bg-secondary' },
  { color: 'success', label: 'Lime', bg: 'bg-success' },
  { color: 'danger', label: 'Coral', bg: 'bg-danger' },
  { color: 'accent-pink', label: 'Pink', bg: 'bg-accent-pink' },
];

export function ProfilePage() {
  const { api, user, openSignInModal, refreshMe, bumpDataVersion, dataVersion } = useAppContext();
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editName, setEditName] = useState(user?.displayName ?? '');
  const [editColor, setEditColor] = useState<AvatarColor>(user?.avatarColor ?? 'primary');
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setEditName(user.displayName);
      setEditColor(user.avatarColor);
    }
  }, [user]);

  const load = useCallback(async () => {
    if (!api || !user) return;
    setLoading(true);
    setError(null);
    try {
      setStats(await api.getMyStats());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load your profile stats.');
    } finally {
      setLoading(false);
    }
  }, [api, user]);

  useEffect(() => {
    void load();
  }, [load, dataVersion]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!api || !editName.trim() || saving) return;
    setSaving(true);
    setSaveMsg(null);
    setSaveError(null);
    try {
      await api.updateProfile({ name: editName.trim(), avatarColor: editColor });
      await refreshMe();
      bumpDataVersion();
      setSaveMsg('Profile updated!');
    } catch (err) {
      setSaveError(err instanceof ApiError ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return (
      <div className="max-w-lg mx-auto py-xl">
        <SessionExpiredPanel onSignIn={() => openSignInModal('profile')} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-xl">
      <section className="nb-shadow-lg nb-border-3 bg-primary rounded-lg p-md sm:p-lg flex flex-col gap-md">
        <div className="flex flex-wrap items-center justify-between gap-md">
          <div className="flex items-center gap-md min-w-0">
            <Avatar initials={user.initials} color={editColor} size="xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-xs">
                <h1 className="font-display text-headline-lg-mobile md:text-headline-lg text-ink uppercase truncate">
                  {user.displayName}
                </h1>
                {user.role === 'admin' && <Badge tone="ink" mono>ADMIN</Badge>}
              </div>
              {user.email && (
                <p className="font-mono text-mono-sm text-ink/80 truncate">{user.email}</p>
              )}
              {stats?.badges && stats.badges.length > 0 && (
                <div className="flex flex-wrap gap-xs mt-xs">
                  {stats.badges.map((b) => (
                    <Badge key={b.id} tone={b.tone} shape="sticker">
                      {b.label}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Link
            to="/"
            className="nb-btn nb-shadow-sm min-h-[44px] inline-flex items-center gap-xs bg-light-surface text-ink border-2 border-ink rounded px-md py-sm font-label text-label-sm uppercase hover:bg-secondary"
          >
            Back to Arena
          </Link>
        </div>

        {/* Customize Display Name & Avatar Color */}
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="pt-md border-t-2 border-ink/20 flex flex-col md:flex-row md:items-end gap-md"
        >
          <div className="flex-1 min-w-0 flex flex-col gap-xs">
            <label htmlFor="profile-name-input" className="font-label text-label-sm text-ink uppercase">
              Display Name
            </label>
            <input
              id="profile-name-input"
              type="text"
              maxLength={60}
              value={editName}
              onChange={(e) => {
                setEditName(e.target.value);
                setSaveMsg(null);
              }}
              className="nb-shadow-sm nb-border-2 w-full min-h-[44px] bg-light-surface text-ink rounded px-md py-xs font-body text-body-md focus:outline-none focus:ring-2 focus:ring-secondary"
            />
          </div>
          <div className="flex flex-col gap-xs">
            <span className="font-label text-label-sm text-ink uppercase">Avatar Color</span>
            <div className="flex items-center gap-xs" role="group" aria-label="Avatar color">
              {AVATAR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.color}
                  type="button"
                  aria-pressed={editColor === swatch.color}
                  aria-label={swatch.label}
                  onClick={() => {
                    setEditColor(swatch.color);
                    setSaveMsg(null);
                  }}
                  className={[
                    'w-9 h-9 rounded-full border-2 border-ink cursor-pointer transition-transform',
                    swatch.bg,
                    editColor === swatch.color ? 'scale-110 ring-2 ring-ink ring-offset-2' : 'opacity-80 hover:opacity-100',
                  ].join(' ')}
                />
              ))}
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="nb-btn nb-shadow-sm min-h-[44px] bg-ink text-on-ink border-2 border-ink rounded px-lg py-xs font-label text-label-sm uppercase hover:bg-secondary hover:text-ink cursor-pointer disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
        {saveMsg && (
          <p role="status" className="inline-flex items-center gap-xs font-label text-label-sm text-ink">
            <Check className="w-4 h-4" aria-hidden="true" />
            {saveMsg}
          </p>
        )}
        {saveError && (
          <p role="alert" className="font-label text-label-sm text-danger-ink">
            {saveError}
          </p>
        )}
      </section>

      {loading && !stats ? (
        <div className="py-xl text-center font-label text-label-md text-ink">Loading stats...</div>
      ) : error && !stats ? (
        <NetworkErrorPanel message={error} onRetry={() => void load()} />
      ) : stats ? (
        <>
          <section aria-label="Player statistics" className="grid grid-cols-2 lg:grid-cols-4 gap-md">
            <article className="nb-shadow nb-border-3 bg-light-surface rounded-lg p-md flex flex-col gap-xs">
              <MessageSquare className="w-6 h-6 text-ink" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink uppercase">Captions</span>
              <span className="font-mono text-mono-xl text-ink tabular-nums">{stats.captionCount}</span>
            </article>
            <article className="nb-shadow nb-border-3 bg-secondary rounded-lg p-md flex flex-col gap-xs">
              <ArrowUp className="w-6 h-6 text-ink" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink uppercase">Votes Earned</span>
              <span className="font-mono text-mono-xl text-ink tabular-nums">{stats.votesReceived}</span>
            </article>
            <article className="nb-shadow nb-border-3 bg-primary rounded-lg p-md flex flex-col gap-xs">
              <Trophy className="w-6 h-6 text-ink" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink uppercase">Battle Wins</span>
              <span className="font-mono text-mono-xl text-ink tabular-nums">{stats.battleWins}</span>
            </article>
            <article className="nb-shadow nb-border-3 bg-success rounded-lg p-md flex flex-col gap-xs">
              <Send className="w-6 h-6 text-ink" aria-hidden="true" />
              <span className="font-label text-label-sm text-ink uppercase">Memes Approved</span>
              <span className="font-mono text-mono-xl text-ink tabular-nums">
                {stats.submissions.approved}
              </span>
              <span className="font-body text-body-sm text-ink/80">
                {stats.submissions.pending} pending · {stats.submissions.rejected} rejected
              </span>
            </article>
          </section>

          <section className="nb-shadow-lg nb-border-3 bg-light-surface rounded-lg overflow-hidden">
            <div className="bg-light-surface-muted border-b-2 border-ink px-md sm:px-lg py-md flex items-center gap-sm">
              <Award className="w-5 h-5 text-ink shrink-0" aria-hidden="true" />
              <h2 className="font-headline text-headline-md text-ink uppercase">
                YOUR RECENT CAPTIONS
              </h2>
            </div>
            {stats.recentCaptions.length === 0 ? (
              <p className="p-lg font-body text-body-md text-ink text-center">
                You haven&apos;t dropped any captions yet. Jump into the arena!
              </p>
            ) : (
              <ul className="divide-y-2 divide-ink">
                {stats.recentCaptions.map((cap) => (
                  <li
                    key={cap.id}
                    className="p-md sm:px-lg flex flex-col sm:flex-row sm:items-center justify-between gap-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/?meme=${encodeURIComponent(cap.memeId)}`}
                        className="font-mono text-mono-sm text-ink/75 underline underline-offset-2 hover:text-ink"
                      >
                        {cap.memeTitle}
                      </Link>
                      <p className="font-body text-body-md text-ink font-bold break-words">
                        &ldquo;{cap.text}&rdquo;
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-xs shrink-0 self-end sm:self-center bg-primary border-2 border-ink rounded px-sm py-xs font-mono text-mono-md text-ink tabular-nums">
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      {cap.votes}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
