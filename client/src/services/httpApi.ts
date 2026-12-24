import { ApiError } from '../types/domain';
import type {
  AvatarColor,
  CacheMeta,
  CacheStatus,
  Caption,
  CaptionSort,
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

const ALLOWED_AVATAR_COLORS: readonly AvatarColor[] = [
  'primary',
  'secondary',
  'success',
  'danger',
  'accent-pink',
];

const DEFAULT_TIMEOUT_MS = 10_000;
const UPLOAD_TIMEOUT_MS = 60_000;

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
    initials: asString(data.initials, deriveInitials(displayName)),
    avatarColor: asAvatarColor(data.avatarColor, displayName),
    role,
  };
}

/** Uploaded images are stored as API paths; load them from the API's origin, not the page's. */
function resolveImageUrl(url: string, baseUrl: string): string {
  if (!isTrustedImageUrl(url)) return '';
  if (!url.startsWith('/api/images/')) return url;
  return new URL(url, new URL(baseUrl, window.location.href)).href;
}

function parseStatus(value: unknown): MemeStatus {
  return value === 'PENDING' || value === 'REJECTED' ? value : 'APPROVED';
}

function parseIdSet(value: unknown): Set<string> {
  return new Set(Array.isArray(value) ? value.map(String) : []);
}

function parseMeme(data: unknown, baseUrl: string): Meme {
  if (!isRecord(data)) {
    throw new ApiError(500, 'SERVER_ERROR', 'Invalid meme response from server.');
  }
  const numericId = typeof data.id === 'number' ? data.id : Number(data.id) || 1;
  const id = String(data.id ?? numericId);
  const rawImageUrl = asString(data.image_url, asString(data.imageUrl));
  const title = asString(data.title, `Battle #${String(numericId).padStart(3, '0')}`);

  return {
    id,
    title,
    authorName: asString(data.author) || null,
    status: parseStatus(data.status),
    createdAt: asString(data.createdAt),
    battleNumber: asNumber(data.battleNumber, numericId),
    label: asString(data.label, `BATTLE #${String(numericId).padStart(3, '0')}`),
    imageUrl: resolveImageUrl(rawImageUrl, baseUrl),
    altText: asString(data.altText, title),
    captionCount: asNumber(data.captionCount, 0),
    isLive: typeof data.isLive === 'boolean' ? data.isLive : true,
  };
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

  async function request(
    path: string,
    init: RequestInit = {},
    requestTimeoutMs = timeoutMs,
  ): Promise<Response> {
    const method = (init.method || 'GET').toUpperCase();
    const isWrite = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
    const headers = new Headers(init.headers);

    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (isWrite) {
      // Backend CSRF guard requires this custom header on every POST/DELETE.
      headers.set('X-Requested-With', 'XMLHttpRequest');
      if (init.body !== undefined && !headers.has('Content-Type')) {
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
    const timer = globalThis.setTimeout(() => controller.abort(), requestTimeoutMs);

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

  async function getMemes(path: string, signal?: AbortSignal): Promise<Meme[]> {
    const json: unknown = await (await request(path, { signal })).json();
    if (!Array.isArray(json)) {
      throw new ApiError(500, 'SERVER_ERROR', 'Invalid meme list from server.');
    }
    return json.map((item) => parseMeme(item, baseUrl));
  }

  /**
   * The signed-in user's own captions and votes on a meme, or null for guests.
   * It only decorates public data, so a failure must not hide that data.
   */
  async function getViewerState(memeId: string, signal?: AbortSignal) {
    if (!(await config.getAccessToken?.())) return null;
    try {
      const res = await request(`/memes/${encodeURIComponent(memeId)}/viewer`, { signal });
      const json: unknown = await res.json();
      if (!isRecord(json)) return null;
      return { own: parseIdSet(json.ownCaptionIds), voted: parseIdSet(json.votedCaptionIds) };
    } catch (err) {
      if (signal?.aborted) throw err;
      return null;
    }
  }

  return {
    mode: 'http',

    async getMe(signal?: AbortSignal): Promise<User | null> {
      // A guest needs no request: it could only answer 401.
      if (config.getAccessToken && !(await config.getAccessToken())) return null;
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

    async currentMeme(signal?: AbortSignal): Promise<Meme> {
      const res = await request('/memes/current', { method: 'GET', signal });
      const json: unknown = await res.json();
      return parseMeme(json, baseUrl);
    },

    listMemes: (signal) => getMemes('/memes', signal),
    myMemes: (signal) => getMemes('/memes/mine', signal),
    memesByStatus: (status, signal) => getMemes(`/admin/memes?status=${status}`, signal),

    async getMeme(memeId: string, signal?: AbortSignal): Promise<Meme> {
      const res = await request(`/memes/${encodeURIComponent(memeId)}`, { signal });
      return parseMeme(await res.json(), baseUrl);
    },

    async submitMeme(meme: NewMeme): Promise<Meme> {
      const res = await request(
        '/memes',
        { method: 'POST', body: JSON.stringify(meme) },
        UPLOAD_TIMEOUT_MS,
      );
      return parseMeme(await res.json(), baseUrl);
    },

    async reviewMeme(memeId: string, decision: 'approve' | 'reject'): Promise<Meme> {
      const res = await request(`/admin/memes/${encodeURIComponent(memeId)}/${decision}`, {
        method: 'POST',
      });
      return parseMeme(await res.json(), baseUrl);
    },

    async listCaptions(memeId: string, sort: CaptionSort, signal?: AbortSignal): Promise<Caption[]> {
      const [res, viewer] = await Promise.all([
        request(`/memes/${encodeURIComponent(memeId)}/captions`, { method: 'GET', signal }),
        getViewerState(memeId, signal),
      ]);
      const json: unknown = await res.json();
      const rawList = Array.isArray(json)
        ? json
        : isRecord(json) && Array.isArray(json.data)
          ? json.data
          : isRecord(json) && Array.isArray(json.captions)
            ? json.captions
            : [];
      const captions = rawList.map(parseCaption).map((caption) =>
        viewer
          ? { ...caption, isOwner: viewer.own.has(caption.id), viewerHasVoted: viewer.voted.has(caption.id) }
          : caption,
      );
      return sortCaptionsClientSide(captions, sort);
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

    async leaderboard(
      memeId: string,
      options?: { bypassBrowserCache?: boolean; signal?: AbortSignal },
    ): Promise<LeaderboardResponse> {
      const [res, viewer] = await Promise.all([
        request(`/memes/${encodeURIComponent(memeId)}/leaderboard`, {
          method: 'GET',
          cache: options?.bypassBrowserCache ? 'no-store' : 'default',
          signal: options?.signal,
        }),
        getViewerState(memeId, options?.signal),
      ]);
      const cache = parseCacheHeaders(res.headers);
      const json: unknown = await res.json();
      const entriesRaw = isRecord(json) && Array.isArray(json.data)
        ? json.data
        : isRecord(json) && Array.isArray(json.entries)
          ? json.entries
          : Array.isArray(json)
            ? json
            : [];
      const entries = entriesRaw.map((raw, idx) => {
        const entry = parseRanking(raw, idx);
        return viewer ? { ...entry, isOwner: viewer.own.has(entry.captionId) } : entry;
      });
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
  };
}
