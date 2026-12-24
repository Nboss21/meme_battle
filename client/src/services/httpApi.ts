import { ApiError } from '../types/domain';
import type {
  AvatarColor,
  CacheMeta,
  CacheStatus,
  Caption,
  CaptionReport,
  CaptionSort,
  GlobalLeaderboardEntry,
  LeaderboardResponse,
  Meme,
  MemeBattleApi,
  MemeInput,
  MemeSubmission,
  MemeSubmissionStatus,
  MemeSummary,
  PlayerBadge,
  RankingEntry,
  ReactionCounts,
  ReactionEmoji,
  RemoveCaptionResult,
  User,
  UserStats,
  VoteResult,
} from '../types/domain';

const ALLOWED_AVATAR_COLORS: readonly AvatarColor[] = [
  'primary',
  'secondary',
  'success',
  'danger',
  'accent-pink',
];

const DEFAULT_TIMEOUT_MS = 10_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function deriveInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'AN';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function deriveAvatarColor(name: string): AvatarColor {
  return ALLOWED_AVATAR_COLORS[hashString(name || 'anon') % ALLOWED_AVATAR_COLORS.length];
}

function asAvatarColor(value: unknown, fallbackSeed: string): AvatarColor {
  return typeof value === 'string' && ALLOWED_AVATAR_COLORS.includes(value as AvatarColor)
    ? (value as AvatarColor)
    : deriveAvatarColor(fallbackSeed);
}

function isTrustedImageUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function parseCacheHeaders(headers: Headers, receivedAtMs = Date.now()): CacheMeta {
  const rawStatus = headers.get('X-Cache')?.trim().toUpperCase();
  const status: CacheStatus =
    rawStatus === 'HIT' || rawStatus === 'MISS' || rawStatus === 'BYPASS'
      ? rawStatus
      : 'UNKNOWN';

  const rawTtl = headers.get('X-Cache-TTL')?.trim();
  let ttlSeconds: number | null = null;
  if (rawTtl !== undefined && rawTtl !== '') {
    const parsed = Number(rawTtl);
    if (Number.isFinite(parsed) && parsed >= 0) {
      ttlSeconds = Math.floor(parsed);
    }
  }

  return {
    status,
    ttlSeconds,
    receivedAtMs,
    simulated: false,
  };
}

function extractErrorDetails(body: unknown): { code: string | null; message: string | null } {
  if (!isRecord(body)) return { code: null, message: null };
  // Backend envelope: { error: { code, message } }
  if (isRecord(body.error)) {
    return {
      code: typeof body.error.code === 'string' ? body.error.code : null,
      message: typeof body.error.message === 'string' ? body.error.message : null,
    };
  }
  return {
    code: typeof body.code === 'string' ? body.code : null,
    message:
      typeof body.message === 'string'
        ? body.message
        : typeof body.error === 'string'
          ? body.error
          : null,
  };
}

function normalizeError(status: number, body: unknown): ApiError {
  const { code: serverCode, message: serverMessage } = extractErrorDetails(body);
  const msg = serverMessage || 'Something went wrong. Please try again.';

  if (status === 401) {
    return new ApiError(status, 'UNAUTHORIZED', serverMessage || 'Sign in again to continue the battle.');
  }
  if (status === 403) {
    if (serverCode === 'SELF_VOTE') {
      return new ApiError(status, 'FORBIDDEN', serverMessage || 'You cannot vote for your own caption.');
    }
    return new ApiError(status, 'FORBIDDEN', serverMessage || "You don't have permission to perform this action.");
  }
  if (status === 404) {
    return new ApiError(status, 'NOT_FOUND', serverMessage || 'That item could not be found.');
  }
  if (status === 409) {
    return new ApiError(status, 'CONFLICT', serverMessage || 'You already voted for this one!');
  }
  if (status === 429) {
    return new ApiError(status, 'RATE_LIMITED', serverMessage || 'Too many requests. Please wait a moment and try again.');
  }
  if (status === 503 && serverCode === 'AUTH_NOT_CONFIGURED') {
    return new ApiError(
      status,
      'AUTH_UNAVAILABLE',
      serverMessage || 'Backend token validation is not configured yet.',
    );
  }
  if (status === 400 || status === 415 || status === 422) {
    return new ApiError(status, 'VALIDATION_ERROR', msg);
  }
  return new ApiError(status, 'SERVER_ERROR', msg);
}

function parseUser(data: unknown): User | null {
  if (!isRecord(data)) return null;
  const id = data.id !== undefined && data.id !== null ? String(data.id) : '';
  if (!id) return null;

  const rawRole = typeof data.role === 'string' ? data.role.toUpperCase() : 'USER';
  const role = rawRole === 'ADMIN' ? 'admin' : 'user';
  const displayName = asString(data.displayName, asString(data.name, asString(data.username, 'Anonymous')));
  const username = asString(data.username, displayName);

  return {
    id,
    username,
    displayName,
    email: typeof data.email === 'string' ? data.email : null,
    initials: asString(data.initials, deriveInitials(displayName)),
    avatarColor: asAvatarColor(data.avatarColor, displayName),
    role,
  };
}

function parseMeme(data: unknown): Meme {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid meme response from server.');
  }
  const numericId = typeof data.id === 'number' ? data.id : Number(data.id) || 1;
  const id = String(data.id ?? numericId);
  const rawImageUrl = asString(data.image_url, asString(data.imageUrl));
  const title = asString(data.title, `Battle #${String(numericId).padStart(3, '0')}`);

  const closesAt = typeof data.closesAt === 'string' ? data.closesAt : null;
  const isClosed = Boolean(closesAt && new Date(closesAt).getTime() <= Date.now());
  return {
    id,
    battleNumber: asNumber(data.battleNumber, numericId),
    label: asString(data.label, `BATTLE #${String(numericId).padStart(3, '0')}`),
    imageUrl: isTrustedImageUrl(rawImageUrl) ? rawImageUrl : '',
    altText: asString(data.altText, title),
    captionCount: asNumber(data.captionCount, 0),
    isLive: typeof data.isLive === 'boolean' ? data.isLive : !isClosed,
    closesAt,
    isClosed,
    oneCaptionPerUser: Boolean(data.oneCaptionPerUser),
  };
}

function parseReactions(data: unknown): ReactionCounts {
  const r = isRecord(data) ? data : {};
  return {
    laugh: asNumber(r.laugh, 0),
    fire: asNumber(r.fire, 0),
    skull: asNumber(r.skull, 0),
  };
}

function parseMyReactions(data: unknown): ReactionEmoji[] {
  if (!Array.isArray(data)) return [];
  return data.filter((v): v is ReactionEmoji => v === 'laugh' || v === 'fire' || v === 'skull');
}

function parseBadges(data: unknown): PlayerBadge[] {
  if (!Array.isArray(data)) return [];
  return data.filter(isRecord).map((b) => ({
    id: asString(b.id),
    label: asString(b.label),
    tone:
      b.tone === 'primary' ||
      b.tone === 'secondary' ||
      b.tone === 'success' ||
      b.tone === 'danger' ||
      b.tone === 'accent-pink'
        ? b.tone
        : 'primary',
  }));
}

function parseCaption(data: unknown): Caption {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid caption response from server.');
  }
  const author = asString(data.authorUsername, asString(data.author, 'Anonymous'));
  const rawVotes =
    typeof data.votes === 'number'
      ? data.votes
      : typeof data.voteCount === 'number'
        ? data.voteCount
        : 0;

  return {
    id: String(data.id ?? ''),
    memeId: String(data.memeId ?? data.meme_id ?? ''),
    authorId: asString(data.authorId, asString(data.user_id, '')),
    authorUsername: author,
    authorInitials: asString(data.authorInitials, deriveInitials(author)),
    authorAvatarColor: asAvatarColor(data.authorAvatarColor, author),
    text: asString(data.text),
    voteCount: Number.isFinite(rawVotes) ? rawVotes : 0,
    createdAt: asString(data.createdAt, asString(data.created_at, '')),
    isOwner: typeof data.isOwner === 'boolean' ? data.isOwner : undefined,
    viewerHasVoted:
      typeof data.viewerHasVoted === 'boolean'
        ? data.viewerHasVoted
        : data.viewerHasVoted === null
          ? null
          : undefined,
    reactions: parseReactions(data.reactions),
    myReactions: parseMyReactions(data.myReactions),
  };
}

function parseRanking(data: unknown, index: number): RankingEntry {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid ranking entry from server.');
  }
  const author = asString(data.authorUsername, asString(data.author, 'Anonymous'));
  const rawVotes =
    typeof data.votes === 'number'
      ? data.votes
      : typeof data.voteCount === 'number'
        ? data.voteCount
        : 0;

  return {
    rank: asNumber(data.rank, index + 1),
    captionId: String(data.captionId ?? data.id ?? ''),
    authorId: asString(data.authorId, ''),
    authorUsername: author,
    authorInitials: asString(data.authorInitials, deriveInitials(author)),
    authorAvatarColor: asAvatarColor(data.authorAvatarColor, author),
    text: asString(data.text),
    voteCount: Number.isFinite(rawVotes) ? rawVotes : 0,
    isOwner: typeof data.isOwner === 'boolean' ? data.isOwner : undefined,
  };
}

function sortCaptionsClientSide(list: Caption[], sort: CaptionSort): Caption[] {
  if (sort === 'newest') {
    // Backend returns newest first; preserve server order when timestamps are missing.
    return list;
  }
  return [...list].sort((a, b) => {
    if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount;
    if (a.createdAt && b.createdAt) {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      if (diff !== 0) return diff;
    }
    const aNum = Number(a.id);
    const bNum = Number(b.id);
    if (Number.isFinite(aNum) && Number.isFinite(bNum)) return aNum - bNum;
    return a.id.localeCompare(b.id);
  });
}

function parseMemeSummary(data: unknown): MemeSummary {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid meme summary response.');
  }
  const numericId = typeof data.id === 'number' ? data.id : Number(data.id) || 1;
  const rawImageUrl = asString(data.image_url, asString(data.imageUrl));
  const title = asString(data.title, `Battle #${String(numericId).padStart(3, '0')}`);
  const closesAt = typeof data.closesAt === 'string' ? data.closesAt : null;
  const isClosed = Boolean(data.isClosed || (closesAt && new Date(closesAt).getTime() <= Date.now()));
  return {
    id: String(data.id ?? numericId),
    battleNumber: numericId,
    label: `BATTLE #${String(numericId).padStart(3, '0')}`,
    title,
    imageUrl: isTrustedImageUrl(rawImageUrl) ? rawImageUrl : '',
    captionCount: asNumber(data.captionCount, 0),
    winningCaption: typeof data.winningCaption === 'string' ? data.winningCaption : null,
    winningVotes: typeof data.winningVotes === 'number' ? data.winningVotes : null,
    isLive: Boolean(data.isLive),
    closesAt,
    isClosed,
    oneCaptionPerUser: Boolean(data.oneCaptionPerUser),
  };
}

function parseMemeSubmission(data: unknown): MemeSubmission {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid meme submission response.');
  }
  const rawStatus = asString(data.status, 'PENDING').toUpperCase();
  const status: MemeSubmissionStatus =
    rawStatus === 'APPROVED' || rawStatus === 'REJECTED' ? rawStatus : 'PENDING';
  const rawImageUrl = asString(data.imageUrl, asString(data.image_url));
  return {
    id: String(data.id ?? ''),
    title: asString(data.title),
    imageUrl: isTrustedImageUrl(rawImageUrl) ? rawImageUrl : '',
    status,
    rejectionReason: typeof data.rejectionReason === 'string' ? data.rejectionReason : null,
    submittedBy: asString(data.submittedBy, asString(data.submitted_by)),
    submitterName: asString(data.submitterName, asString(data.submitter_name, 'Anonymous')),
    reviewedBy: typeof data.reviewedBy === 'string' ? data.reviewedBy : null,
    createdAt: asString(data.createdAt, asString(data.created_at)),
    reviewedAt: typeof data.reviewedAt === 'string' ? data.reviewedAt : null,
  };
}

function buildMemeRequestInit(input: MemeInput): RequestInit {
  if (input.file) {
    const form = new FormData();
    form.append('title', input.title);
    form.append('image', input.file);
    if (input.closesAt) form.append('closesAt', input.closesAt);
    if (input.oneCaptionPerUser !== undefined) {
      form.append('oneCaptionPerUser', String(input.oneCaptionPerUser));
    }
    return { method: 'POST', body: form };
  }
  return {
    method: 'POST',
    body: JSON.stringify({
      title: input.title,
      imageUrl: input.imageUrl,
      ...(input.closesAt ? { closesAt: input.closesAt } : {}),
      ...(input.oneCaptionPerUser !== undefined ? { oneCaptionPerUser: input.oneCaptionPerUser } : {}),
    }),
  };
}

function buildApiUrl(baseUrl: string, path: string): string {
  const normalizedBase = baseUrl.replace(/\/+$/, '');
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedBase}${normalizedPath}`;
}

export interface HttpApiConfig {
  baseUrl: string;
  getAccessToken?: () => Promise<string | null> | string | null;
  timeoutMs?: number;
}

export function createHttpMemeBattleApi(config: HttpApiConfig): MemeBattleApi {
  const baseUrl = config.baseUrl.replace(/\/+$/, '');
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  async function request(path: string, init: RequestInit = {}): Promise<Response> {
    const method = (init.method || 'GET').toUpperCase();
    const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
    const headers = new Headers(init.headers);

    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (isWrite) {
      // Backend CSRF guard requires this custom header on every POST/DELETE.
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
    }

    if (config.getAccessToken) {
      const token = await config.getAccessToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }

    const controller = new AbortController();
    const externalSignal = init.signal;
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        throw new DOMException('The operation was aborted.', 'AbortError');
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);

    let response: Response;
    try {
      response = await fetch(buildApiUrl(baseUrl, path), {
        ...init,
        method,
        headers,
        credentials: 'include',
        signal: controller.signal,
      });
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err;
      }
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new ApiError(0, 'NETWORK_ERROR', 'Request timed out. Give it another shot.');
      }
      throw new ApiError(0, 'NETWORK_ERROR', "We couldn't reach the battle server. Give it another shot.");
    } finally {
      globalThis.clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    }

    if (!response.ok) {
      let body: unknown = null;
      const contentType = response.headers.get('Content-Type') || '';
      if (contentType.includes('application/json')) {
        try {
          body = await response.json();
        } catch {
          body = null;
        }
      }
      throw normalizeError(response.status, body);
    }

    return response;
  }

  return {
    mode: 'http',

    async getMe(signal?: AbortSignal): Promise<User | null> {
      try {
        const res = await request('/me', { method: 'GET', signal });
        const json: unknown = await res.json();
        return parseUser(json);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },

    async updateProfile(patch: { name?: string; avatarColor?: AvatarColor }): Promise<User> {
      const res = await request('/me', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const user = parseUser(await res.json());
      if (!user) throw new ApiError(500, 'SERVER_ERROR', 'Invalid profile response.');
      return user;
    },

    async getMyStats(signal?: AbortSignal): Promise<UserStats> {
      const res = await request('/me/stats', { method: 'GET', signal });
      const json: unknown = await res.json();
      if (!isRecord(json)) throw new ApiError(500, 'SERVER_ERROR', 'Invalid stats response.');
      const subs = isRecord(json.submissions) ? json.submissions : {};
      const recentRaw = Array.isArray(json.recentCaptions) ? json.recentCaptions : [];
      return {
        captionCount: asNumber(json.captionCount, 0),
        votesReceived: asNumber(json.votesReceived, 0),
        battleWins: asNumber(json.battleWins, 0),
        submissions: {
          pending: asNumber(subs.pending, 0),
          approved: asNumber(subs.approved, 0),
          rejected: asNumber(subs.rejected, 0),
        },
        badges: parseBadges(json.badges),
        recentCaptions: recentRaw.filter(isRecord).map((row) => ({
          id: String(row.id ?? ''),
          memeId: String(row.memeId ?? ''),
          memeTitle: asString(row.memeTitle, 'Battle'),
          text: asString(row.text),
          createdAt: asString(row.createdAt),
          votes: asNumber(row.votes, 0),
        })),
      };
    },

    async currentMeme(signal?: AbortSignal): Promise<Meme> {
      const res = await request('/memes/current', { method: 'GET', signal });
      const json: unknown = await res.json();
      return parseMeme(json);
    },

    async listMemes(signal?: AbortSignal): Promise<MemeSummary[]> {
      const res = await request('/memes', { method: 'GET', signal });
      const json: unknown = await res.json();
      const raw = isRecord(json) && Array.isArray(json.data) ? json.data : [];
      return raw.map(parseMemeSummary);
    },

    async getMeme(memeId: string, signal?: AbortSignal): Promise<Meme> {
      const res = await request(`/memes/${encodeURIComponent(memeId)}`, { method: 'GET', signal });
      return parseMeme(await res.json());
    },

    async updateMeme(
      memeId: string,
      patch: { title?: string; closesAt?: string | null; oneCaptionPerUser?: boolean },
    ): Promise<Meme> {
      const res = await request(`/admin/memes/${encodeURIComponent(memeId)}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      return parseMeme(await res.json());
    },

    async deleteMeme(memeId: string): Promise<void> {
      await request(`/admin/memes/${encodeURIComponent(memeId)}`, { method: 'DELETE' });
    },

    async listCaptions(memeId: string, sort: CaptionSort, signal?: AbortSignal, search?: string): Promise<Caption[]> {
      const params = new URLSearchParams();
      if (memeId) params.set('memeId', memeId);
      if (search?.trim()) params.set('q', search.trim());
      const query = params.toString() ? `?${params.toString()}` : '';
      const res = await request(`/captions${query}`, {
        method: 'GET',
        signal,
      });
      const json: unknown = await res.json();
      const rawList = Array.isArray(json)
        ? json
        : isRecord(json) && Array.isArray(json.data)
          ? json.data
          : isRecord(json) && Array.isArray(json.captions)
            ? json.captions
            : [];
      const parsed = rawList.map(parseCaption);
      const filtered = memeId ? parsed.filter((c) => !c.memeId || c.memeId === memeId) : parsed;
      return sortCaptionsClientSide(filtered, sort);
    },

    async submitCaption(memeId: string, text: string): Promise<Caption> {
      const numericMemeId = Number(memeId);
      if (!Number.isInteger(numericMemeId) || numericMemeId <= 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Invalid meme challenge ID.');
      }
      const res = await request('/captions', {
        method: 'POST',
        body: JSON.stringify({ memeId: numericMemeId, text }),
      });
      const json: unknown = await res.json();
      return parseCaption(json);
    },

    async vote(captionId: string): Promise<VoteResult> {
      const res = await request(`/captions/${encodeURIComponent(captionId)}/vote`, {
        method: 'POST',
      });
      const json: unknown = await res.json();
      const voteCount = isRecord(json)
        ? typeof json.votes === 'number'
          ? json.votes
          : asNumber(json.voteCount, 0)
        : 0;
      return {
        captionId,
        voteCount,
        viewerHasVoted: true,
      };
    },

    async unvote(captionId: string): Promise<{ captionId: string; voteCount: number; viewerHasVoted: false }> {
      const res = await request(`/captions/${encodeURIComponent(captionId)}/vote`, {
        method: 'DELETE',
      });
      const json: unknown = await res.json();
      const voteCount = isRecord(json)
        ? typeof json.votes === 'number'
          ? json.votes
          : asNumber(json.voteCount, 0)
        : 0;
      return {
        captionId,
        voteCount,
        viewerHasVoted: false,
      };
    },

    async toggleReaction(
      captionId: string,
      emoji: ReactionEmoji,
    ): Promise<{ captionId: string; reactions: ReactionCounts; myReactions: ReactionEmoji[] }> {
      const res = await request(`/captions/${encodeURIComponent(captionId)}/reactions`, {
        method: 'POST',
        body: JSON.stringify({ emoji }),
      });
      const json: unknown = await res.json();
      if (!isRecord(json)) throw new ApiError(500, 'SERVER_ERROR', 'Invalid reaction response.');
      return {
        captionId,
        reactions: parseReactions(json.reactions),
        myReactions: parseMyReactions(json.myReactions),
      };
    },

    async reportCaption(captionId: string, reason: string): Promise<void> {
      await request(`/captions/${encodeURIComponent(captionId)}/report`, {
        method: 'POST',
        body: JSON.stringify({ reason }),
      });
    },

    async listReports(status: 'OPEN' | 'RESOLVED' | 'DISMISSED' | 'ALL' = 'OPEN'): Promise<CaptionReport[]> {
      const res = await request(`/admin/reports?status=${encodeURIComponent(status)}`, { method: 'GET' });
      const json: unknown = await res.json();
      const raw = isRecord(json) && Array.isArray(json.data) ? json.data : [];
      return raw.filter(isRecord).map((r) => ({
        id: String(r.id ?? ''),
        captionId: String(r.captionId ?? ''),
        memeId: String(r.memeId ?? ''),
        captionText: asString(r.captionText),
        authorName: asString(r.authorName, 'Anonymous'),
        reporterName: asString(r.reporterName, 'Anonymous'),
        reason: asString(r.reason),
        status: r.status === 'RESOLVED' || r.status === 'DISMISSED' ? r.status : 'OPEN',
        createdAt: asString(r.createdAt),
        resolvedAt: typeof r.resolvedAt === 'string' ? r.resolvedAt : null,
      }));
    },

    async resolveReport(reportId: string, action: 'dismiss' | 'delete_caption'): Promise<void> {
      await request(`/admin/reports/${encodeURIComponent(reportId)}/resolve`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
    },

    async globalLeaderboard(signal?: AbortSignal): Promise<{ entries: GlobalLeaderboardEntry[]; cache: CacheMeta }> {
      const res = await request('/leaderboard/global', { method: 'GET', signal });
      const cache = parseCacheHeaders(res.headers);
      const json: unknown = await res.json();
      const raw = isRecord(json) && Array.isArray(json.data) ? json.data : [];
      const entries: GlobalLeaderboardEntry[] = raw.filter(isRecord).map((e, idx) => {
        const name = asString(e.displayName, 'Anonymous');
        return {
          rank: asNumber(e.rank, idx + 1),
          userId: asString(e.userId),
          displayName: name,
          initials: deriveInitials(name),
          avatarColor: asAvatarColor(e.avatarColor, name),
          captionCount: asNumber(e.captionCount, 0),
          votesReceived: asNumber(e.votesReceived, 0),
          battleWins: asNumber(e.battleWins, 0),
          badges: parseBadges(e.badges),
          isOwner: Boolean(e.isOwner),
        };
      });
      return { entries, cache };
    },

    async deleteOwnCaption(captionId: string): Promise<RemoveCaptionResult> {
      await request(`/captions/${encodeURIComponent(captionId)}`, {
        method: 'DELETE',
      });
      return { captionId, removed: true };
    },

    async leaderboard(
      memeId: string,
      options?: { bypassBrowserCache?: boolean; signal?: AbortSignal },
    ): Promise<LeaderboardResponse> {
      const query = memeId ? `?memeId=${encodeURIComponent(memeId)}` : '';
      const res = await request(`/leaderboard${query}`, {
        method: 'GET',
        cache: options?.bypassBrowserCache ? 'no-store' : 'default',
        signal: options?.signal,
      });
      const cache = parseCacheHeaders(res.headers);
      const json: unknown = await res.json();
      const entriesRaw = isRecord(json) && Array.isArray(json.data)
        ? json.data
        : isRecord(json) && Array.isArray(json.entries)
          ? json.entries
          : Array.isArray(json)
            ? json
            : [];
      const entries = entriesRaw.map((entry, idx) => parseRanking(entry, idx));
      return {
        memeId,
        battleNumber: Number(memeId) || 1,
        totalCaptions: entries.length,
        entries,
        cache,
      };
    },

    async removeCaption(captionId: string): Promise<RemoveCaptionResult> {
      await request(`/admin/captions/${encodeURIComponent(captionId)}`, {
        method: 'DELETE',
      });
      return { captionId, removed: true };
    },

    async submitMeme(input: MemeInput): Promise<MemeSubmission> {
      const res = await request('/memes/submissions', buildMemeRequestInit(input));
      return parseMemeSubmission(await res.json());
    },

    async listMySubmissions(signal?: AbortSignal): Promise<MemeSubmission[]> {
      const res = await request('/memes/submissions/mine', { method: 'GET', signal });
      const json: unknown = await res.json();
      const raw = isRecord(json) && Array.isArray(json.data) ? json.data : [];
      return raw.map(parseMemeSubmission);
    },

    async createMemeDirect(input: MemeInput): Promise<Meme> {
      const res = await request('/admin/memes', buildMemeRequestInit(input));
      return parseMeme(await res.json());
    },

    async listSubmissions(status?: MemeSubmissionStatus, signal?: AbortSignal): Promise<MemeSubmission[]> {
      const query = status ? `?status=${encodeURIComponent(status)}` : '';
      const res = await request(`/admin/submissions${query}`, { method: 'GET', signal });
      const json: unknown = await res.json();
      const raw = isRecord(json) && Array.isArray(json.data) ? json.data : [];
      return raw.map(parseMemeSubmission);
    },

    async approveSubmission(submissionId: string): Promise<{ submission: MemeSubmission; meme: Meme }> {
      const res = await request(`/admin/submissions/${encodeURIComponent(submissionId)}/approve`, {
        method: 'POST',
      });
      const json: unknown = await res.json();
      if (!isRecord(json)) {
        throw new ApiError(500, 'SERVER_ERROR', 'Invalid approval response.');
      }
      return {
        submission: parseMemeSubmission(json.submission),
        meme: parseMeme(json.meme),
      };
    },

    async rejectSubmission(submissionId: string, reason?: string): Promise<{ submission: MemeSubmission }> {
      const trimmed = reason?.trim();
      const res = await request(`/admin/submissions/${encodeURIComponent(submissionId)}/reject`, {
        method: 'POST',
        ...(trimmed ? { body: JSON.stringify({ reason: trimmed }) } : {}),
      });
      const json: unknown = await res.json();
      if (!isRecord(json)) {
        throw new ApiError(500, 'SERVER_ERROR', 'Invalid rejection response.');
      }
      return {
        submission: parseMemeSubmission(json.submission),
      };
    },
  };
}

export async function localAuthRequest(
  baseUrl: string,
  path: '/auth/login' | '/auth/register',
  payload: Record<string, string>,
): Promise<{ token: string; user: User }> {
  const res = await fetch(buildApiUrl(baseUrl, path), {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  if (!res.ok) {
    throw normalizeError(res.status, body);
  }
  if (!isRecord(body) || typeof body.token !== 'string') {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid authentication response.');
  }
  const user = parseUser(body.user);
  if (!user) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid user returned by authentication.');
  }
  return { token: body.token, user };
}
