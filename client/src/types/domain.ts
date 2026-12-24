export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  username: string;
  displayName: string;
  initials: string;
  avatarColor: AvatarColor;
  role: UserRole;
}

export type AvatarColor = 'primary' | 'secondary' | 'success' | 'danger' | 'accent-pink';

export interface Meme {
  id: string;
  battleNumber: number;
  label: string;
  imageUrl: string;
  altText: string;
  captionCount: number;
  isLive: boolean;
}

export interface Caption {
  id: string;
  memeId: string;
  authorId: string;
  authorUsername: string;
  authorInitials: string;
  authorAvatarColor: AvatarColor;
  text: string;
  voteCount: number;
  createdAt: string;
  /** True when the current viewer owns this caption. Derived from server flag or viewer ID match. */
  isOwner?: boolean;
  /** True when viewer voted, false when known not voted, undefined/null when unknown (e.g. guest). */
  viewerHasVoted?: boolean | null;
}

export type CaptionSort = 'most-votes' | 'newest';

export interface RankingEntry {
  rank: number;
  captionId: string;
  authorId: string;
  authorUsername: string;
  authorInitials: string;
  authorAvatarColor: AvatarColor;
  text: string;
  voteCount: number;
  isOwner?: boolean;
}

export type CacheStatus = 'HIT' | 'MISS' | 'BYPASS' | 'UNKNOWN';

export interface CacheMeta {
  status: CacheStatus;
  ttlSeconds: number | null;
  receivedAtMs: number;
  simulated?: boolean;
}

export interface LeaderboardResponse {
  memeId: string;
  battleNumber: number;
  totalCaptions: number;
  entries: RankingEntry[];
  cache: CacheMeta;
}

export type DemoIdentityMode = 'guest' | 'user' | 'admin';

export interface ApiErrorShape {
  status: number;
  code:
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'CONFLICT'
    | 'VALIDATION_ERROR'
    | 'RATE_LIMITED'
    | 'NETWORK_ERROR'
    | 'SERVER_ERROR'
    | 'AUTH_UNAVAILABLE';
  message: string;
}

export class ApiError extends Error implements ApiErrorShape {
  readonly status: number;
  readonly code: ApiErrorShape['code'];

  constructor(status: number, code: ApiErrorShape['code'], message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

export interface VoteResult {
  captionId: string;
  voteCount: number;
  viewerHasVoted: true;
}

export interface RemoveCaptionResult {
  captionId: string;
  removed: true;
}

export interface MemeBattleApi {
  readonly mode: 'mock' | 'http';
  getMe(signal?: AbortSignal): Promise<User | null>;
  currentMeme(signal?: AbortSignal): Promise<Meme>;
  listCaptions(memeId: string, sort: CaptionSort, signal?: AbortSignal): Promise<Caption[]>;
  submitCaption(memeId: string, text: string): Promise<Caption>;
  vote(captionId: string): Promise<VoteResult>;
  leaderboard(memeId: string, options?: { bypassBrowserCache?: boolean; signal?: AbortSignal }): Promise<LeaderboardResponse>;
  removeCaption(captionId: string): Promise<RemoveCaptionResult>;
}

export interface AuthSessionAdapter {
  readonly isMock: boolean;
  readonly isAvailable: boolean;
  signInWithGoogle(): Promise<User>;
  signOut(): Promise<void>;
  switchDemoIdentity?(mode: DemoIdentityMode): Promise<User | null>;
}
