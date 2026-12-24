import memeImage from '../assets/active-meme-challenge.jpg';
import { ApiError } from '../types/domain';
import type {
  AuthSessionAdapter,
  CacheMeta,
  Caption,
  CaptionSort,
  DemoIdentityMode,
  LeaderboardResponse,
  Meme,
  MemeBattleApi,
  MemeStatus,
  NewMeme,
  RankingEntry,
  RemoveCaptionResult,
  User,
  VoteResult,
} from '../types/domain';

export const DEMO_USERS: Record<Exclude<DemoIdentityMode, 'guest'>, User> = {
  user: {
    id: 'user-bemnet',
    username: 'Bemnet',
    displayName: 'Bemnet',
    initials: 'BM',
    avatarColor: 'secondary',
    role: 'user',
  },
  admin: {
    id: 'user-bemnet-admin',
    username: 'Bemnet',
    displayName: 'Bemnet',
    initials: 'BM',
    avatarColor: 'secondary',
    role: 'admin',
  },
};

const INITIAL_MEME: Meme = {
  id: 'meme-001',
  title: 'Office cat',
  authorName: null,
  status: 'APPROVED',
  createdAt: '2026-12-24T08:00:00.000Z',
  battleNumber: 1,
  label: 'BATTLE #001',
  imageUrl: memeImage,
  altText: 'Confused orange tabby cat sitting behind a laptop in an office, looking dramatically at the screen',
  captionCount: 9,
  isLive: true,
};

function createSeedCaptions(): Caption[] {
  return [
    {
      id: 'cap-1',
      memeId: 'meme-001',
      authorId: 'user-debugdude',
      authorUsername: 'DebugDude',
      authorInitials: 'DD',
      authorAvatarColor: 'secondary',
      text: 'When you fix one bug and unlock seven more.',
      voteCount: 42,
      createdAt: '2026-12-24T12:00:00.000Z',
    },
    {
      id: 'cap-2',
      memeId: 'meme-001',
      authorId: 'user-ctrlaltelite',
      authorUsername: 'CtrlAltElite',
      authorInitials: 'CA',
      authorAvatarColor: 'accent-pink',
      text: 'It works on my machine.',
      voteCount: 35,
      createdAt: '2026-12-24T12:08:00.000Z',
    },
    {
      id: 'cap-3',
      memeId: 'meme-001',
      authorId: 'user-coffeepowered',
      authorUsername: 'CoffeePowered',
      authorInitials: 'CP',
      authorAvatarColor: 'success',
      text: 'Me pretending I understood the sprint planning meeting.',
      voteCount: 28,
      createdAt: '2026-12-24T12:15:00.000Z',
    },
    {
      id: 'cap-4',
      memeId: 'meme-001',
      authorId: 'user-stackoverflowed',
      authorUsername: 'StackOverflowed',
      authorInitials: 'SO',
      authorAvatarColor: 'primary',
      text: 'Copied the answer from 2014 and prayed.',
      voteCount: 24,
      createdAt: '2026-12-24T12:22:00.000Z',
    },
    {
      id: 'cap-5',
      memeId: 'meme-001',
      authorId: 'user-nullpointer',
      authorUsername: 'NullPointer',
      authorInitials: 'NP',
      authorAvatarColor: 'accent-pink',
      text: 'Undefined is not a function, and neither am I before coffee.',
      voteCount: 19,
      createdAt: '2026-12-24T12:30:00.000Z',
    },
    {
      id: 'cap-6',
      memeId: 'meme-001',
      authorId: 'user-bughunter',
      authorUsername: 'BugHunter',
      authorInitials: 'BH',
      authorAvatarColor: 'success',
      text: 'Closing 47 browser tabs because the bug was a typo.',
      voteCount: 16,
      createdAt: '2026-12-24T12:36:00.000Z',
    },
    {
      id: 'cap-7',
      memeId: 'meme-001',
      authorId: 'user-bemnet',
      authorUsername: 'Bemnet',
      authorInitials: 'BM',
      authorAvatarColor: 'secondary',
      text: 'When the code works but you have absolutely no idea why.',
      voteCount: 12,
      createdAt: '2026-12-24T12:42:00.000Z',
    },
    {
      id: 'cap-8',
      memeId: 'meme-001',
      authorId: 'user-githappens',
      authorUsername: 'GitHappens',
      authorInitials: 'GH',
      authorAvatarColor: 'danger',
      text: 'git push --force and immediately going on vacation.',
      voteCount: 9,
      createdAt: '2026-12-24T12:50:00.000Z',
    },
    {
      id: 'cap-9',
      memeId: 'meme-001',
      authorId: 'user-debugdude',
      authorUsername: 'DebugDude',
      authorInitials: 'DD',
      authorAvatarColor: 'secondary',
      text: "Console.log('here 14') is my primary debugging framework.",
      voteCount: 9,
      createdAt: '2026-12-24T12:55:00.000Z',
    },
  ];
}

export interface MockServiceOptions {
  initialIdentity?: DemoIdentityMode;
  initialCaptions?: Caption[];
  latencyMs?: number;
  forceError?: 'network' | 'forbidden' | 'unauthorized' | null;
}

export interface MockBundle {
  api: MemeBattleApi;
  auth: AuthSessionAdapter;
  setForceError(error: MockServiceOptions['forceError']): void;
  setLatency(ms: number): void;
  reset(): void;
}

const CACHE_TTL_FULL = 60;

export function createMockMemeBattleBundle(options: MockServiceOptions = {}): MockBundle {
  let identityMode: DemoIdentityMode = options.initialIdentity ?? 'guest';
  let memes: Meme[] = [INITIAL_MEME]; // newest first
  let captions: Caption[] = options.initialCaptions
    ? options.initialCaptions.map((c) => ({ ...c }))
    : createSeedCaptions();
  const votesByUser = new Map<string, Set<string>>([
    ['user-bemnet', new Set(['cap-2'])],
    ['user-bemnet-admin', new Set(['cap-2'])],
  ]);
  let forceError: MockServiceOptions['forceError'] = options.forceError ?? null;
  let latencyMs = options.latencyMs ?? 180;
  let cacheExpiresAtMs = Date.now() + 24_000;
  let cacheDirty = false;
  let nextId = 100;

  function currentUser(): User | null {
    if (identityMode === 'guest') return null;
    return DEMO_USERS[identityMode];
  }

  function assertNotAborted(signal?: AbortSignal) {
    if (signal?.aborted) {
      throw new DOMException('The operation was aborted.', 'AbortError');
    }
  }

  async function wait(signal?: AbortSignal) {
    assertNotAborted(signal);
    if (latencyMs <= 0) return;
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, latencyMs);
      if (signal) {
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          },
          { once: true },
        );
      }
    });
  }

  function maybeThrowForcedError() {
    if (forceError === 'network') {
      throw new ApiError(0, 'NETWORK_ERROR', "We couldn't load the battle. Give it another shot.");
    }
    if (forceError === 'unauthorized') {
      throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again to continue the battle.');
    }
    if (forceError === 'forbidden') {
      throw new ApiError(403, 'FORBIDDEN', "You don't have permission to perform this action.");
    }
  }

  function decorateCaption(caption: Caption): Caption {
    const viewer = currentUser();
    if (!viewer) {
      return {
        ...caption,
        isOwner: false,
        viewerHasVoted: null,
      };
    }
    const viewerVotes = votesByUser.get(viewer.id);
    const isOwner = caption.authorId === viewer.id;
    return {
      ...caption,
      isOwner,
      viewerHasVoted: Boolean(viewerVotes?.has(caption.id)),
    };
  }

  function sortCaptions(list: Caption[], sort: CaptionSort): Caption[] {
    const copy = [...list];
    if (sort === 'newest') {
      return copy.sort((a, b) => {
        const diff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        if (diff !== 0) return diff;
        return a.id.localeCompare(b.id);
      });
    }
    return copy.sort((a, b) => {
      if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (diff !== 0) return diff;
      return a.id.localeCompare(b.id);
    });
  }

  function requireViewer(): User {
    const viewer = currentUser();
    if (!viewer) throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again to continue the battle.');
    return viewer;
  }

  function requireAdmin() {
    if (requireViewer().role !== 'admin') {
      throw new ApiError(403, 'FORBIDDEN', "You don't have permission to perform this action.");
    }
  }

  function withCaptionCount(meme: Meme): Meme {
    return { ...meme, captionCount: captions.filter((c) => c.memeId === meme.id).length };
  }

  function findPublished(memeId: string): Meme {
    const meme = memes.find((m) => m.id === memeId && m.status === 'APPROVED');
    if (!meme) throw new ApiError(404, 'NOT_FOUND', 'Meme not found');
    return withCaptionCount(meme);
  }

  function buildRankings(memeId: string): RankingEntry[] {
    const viewer = currentUser();
    const sorted = sortCaptions(
      captions.filter((c) => c.memeId === memeId),
      'most-votes',
    );
    return sorted.map((cap, idx) => ({
      rank: idx + 1,
      captionId: cap.id,
      authorId: cap.authorId,
      authorUsername: cap.authorUsername,
      authorInitials: cap.authorInitials,
      authorAvatarColor: cap.authorAvatarColor,
      text: cap.text,
      voteCount: cap.voteCount,
      isOwner: viewer ? cap.authorId === viewer.id : false,
    }));
  }

  const api: MemeBattleApi = {
    mode: 'mock',

    async getMe(signal?: AbortSignal): Promise<User | null> {
      await wait(signal);
      return currentUser();
    },

    async currentMeme(signal?: AbortSignal): Promise<Meme> {
      await wait(signal);
      maybeThrowForcedError();
      return findPublished(memes.find((m) => m.status === 'APPROVED')?.id ?? '');
    },

    async listMemes(signal?: AbortSignal): Promise<Meme[]> {
      await wait(signal);
      maybeThrowForcedError();
      return memes.filter((m) => m.status === 'APPROVED').map(withCaptionCount);
    },

    async getMeme(memeId: string, signal?: AbortSignal): Promise<Meme> {
      await wait(signal);
      maybeThrowForcedError();
      return findPublished(memeId);
    },

    async submitMeme({ title, imageBase64 }: NewMeme): Promise<Meme> {
      await wait();
      maybeThrowForcedError();
      const viewer = requireViewer();
      const number = memes.length + 1;
      const created: Meme = {
        id: `meme-${String(number).padStart(3, '0')}`,
        title,
        authorName: viewer.displayName,
        status: viewer.role === 'admin' ? 'APPROVED' : 'PENDING',
        createdAt: new Date().toISOString(),
        battleNumber: number,
        label: `BATTLE #${String(number).padStart(3, '0')}`,
        imageUrl: `data:image/jpeg;base64,${imageBase64}`,
        altText: title,
        captionCount: 0,
        isLive: true,
      };
      memes = [created, ...memes];
      return created;
    },

    async myMemes(signal?: AbortSignal): Promise<Meme[]> {
      await wait(signal);
      const viewer = requireViewer();
      return memes.filter((m) => m.authorName === viewer.displayName);
    },

    async memesByStatus(status: MemeStatus, signal?: AbortSignal): Promise<Meme[]> {
      await wait(signal);
      requireAdmin();
      return memes.filter((m) => m.status === status);
    },

    async reviewMeme(memeId: string, decision: 'approve' | 'reject'): Promise<Meme> {
      await wait();
      requireAdmin();
      const meme = memes.find((m) => m.id === memeId);
      if (!meme) throw new ApiError(404, 'NOT_FOUND', 'Meme not found');
      if (meme.status !== 'PENDING') {
        throw new ApiError(409, 'CONFLICT', 'This meme has already been reviewed');
      }
      const reviewed: Meme = { ...meme, status: decision === 'approve' ? 'APPROVED' : 'REJECTED' };
      memes = [reviewed, ...memes.filter((m) => m.id !== memeId)];
      return reviewed;
    },

    async listCaptions(memeId: string, sort: CaptionSort, signal?: AbortSignal): Promise<Caption[]> {
      await wait(signal);
      maybeThrowForcedError();
      const filtered = captions.filter((c) => c.memeId === memeId);
      return sortCaptions(filtered, sort).map(decorateCaption);
    },

    async submitCaption(memeId: string, text: string): Promise<Caption> {
      await wait();
      maybeThrowForcedError();
      const viewer = currentUser();
      if (!viewer) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Sign in to drop a caption.');
      }
      const trimmed = text.trim();
      if (trimmed.length < 1 || trimmed.length > 150) {
        throw new ApiError(422, 'VALIDATION_ERROR', 'Keep your caption between 1 and 150 characters.');
      }
      const created: Caption = {
        id: `cap-${nextId++}`,
        memeId,
        authorId: viewer.id,
        authorUsername: viewer.username,
        authorInitials: viewer.initials,
        authorAvatarColor: viewer.avatarColor,
        text: trimmed,
        voteCount: 0,
        createdAt: new Date().toISOString(),
      };
      captions = [created, ...captions];
      cacheDirty = true;
      return decorateCaption(created);
    },

    async vote(captionId: string): Promise<VoteResult> {
      await wait();
      maybeThrowForcedError();
      const viewer = currentUser();
      if (!viewer) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Sign in to vote for your favorite caption.');
      }
      const target = captions.find((c) => c.id === captionId);
      if (!target) {
        throw new ApiError(404, 'NOT_FOUND', 'That caption is no longer in the arena.');
      }
      if (target.authorId === viewer.id) {
        throw new ApiError(403, 'FORBIDDEN', 'Let the crowd decide. You cannot vote for your own caption.');
      }
      let viewerVotes = votesByUser.get(viewer.id);
      if (!viewerVotes) {
        viewerVotes = new Set();
        votesByUser.set(viewer.id, viewerVotes);
      }
      if (viewerVotes.has(captionId)) {
        throw new ApiError(409, 'CONFLICT', 'You already voted for this one!');
      }
      viewerVotes.add(captionId);
      target.voteCount += 1;
      cacheDirty = true;
      return {
        captionId,
        voteCount: target.voteCount,
        viewerHasVoted: true,
      };
    },

    async leaderboard(
      memeId: string,
      opts?: { bypassBrowserCache?: boolean; signal?: AbortSignal },
    ): Promise<LeaderboardResponse> {
      await wait(opts?.signal);
      maybeThrowForcedError();

      const now = Date.now();
      let cache: CacheMeta;
      if (opts?.bypassBrowserCache || cacheDirty || now >= cacheExpiresAtMs) {
        cacheExpiresAtMs = now + CACHE_TTL_FULL * 1000;
        cacheDirty = false;
        cache = {
          status: 'MISS',
          ttlSeconds: CACHE_TTL_FULL,
          receivedAtMs: now,
          simulated: true,
        };
      } else {
        cache = {
          status: 'HIT',
          ttlSeconds: Math.max(0, Math.floor((cacheExpiresAtMs - now) / 1000)),
          receivedAtMs: now,
          simulated: true,
        };
      }

      const entries = buildRankings(memeId);
      return {
        memeId,
        battleNumber: findPublished(memeId).battleNumber,
        totalCaptions: entries.length,
        entries,
        cache,
      };
    },

    async removeCaption(captionId: string): Promise<RemoveCaptionResult> {
      await wait();
      maybeThrowForcedError();
      const viewer = currentUser();
      if (!viewer) {
        throw new ApiError(401, 'UNAUTHORIZED', 'Sign in again to continue the battle.');
      }
      if (viewer.role !== 'admin') {
        throw new ApiError(403, 'FORBIDDEN', "You don't have permission to perform this action.");
      }
      const idx = captions.findIndex((c) => c.id === captionId);
      if (idx === -1) {
        throw new ApiError(404, 'NOT_FOUND', 'That caption was already removed.');
      }
      captions = captions.filter((c) => c.id !== captionId);
      cacheDirty = true;
      return { captionId, removed: true };
    },
  };

  const auth: AuthSessionAdapter = {
    isMock: true,
    isAvailable: true,

    async signInWithGoogle(): Promise<User> {
      await wait();
      identityMode = 'user';
      return DEMO_USERS.user;
    },

    async signOut(): Promise<void> {
      await wait();
      identityMode = 'guest';
    },

    async switchDemoIdentity(mode: DemoIdentityMode): Promise<User | null> {
      identityMode = mode;
      return currentUser();
    },
  };

  return {
    api,
    auth,
    setForceError(error) {
      forceError = error;
    },
    setLatency(ms) {
      latencyMs = ms;
    },
    reset() {
      memes = [INITIAL_MEME];
      captions = options.initialCaptions
        ? options.initialCaptions.map((c) => ({ ...c }))
        : createSeedCaptions();
      votesByUser.clear();
      votesByUser.set('user-bemnet', new Set(['cap-2']));
      votesByUser.set('user-bemnet-admin', new Set(['cap-2']));
      cacheExpiresAtMs = Date.now() + 24_000;
      cacheDirty = false;
      forceError = null;
      identityMode = options.initialIdentity ?? 'guest';
    },
  };
}
