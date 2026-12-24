export type UserRole = 'user' | 'admin';

export interface User {
  id: string;
  username: string;
  displayName: string;
  email?: string | null;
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
  closesAt?: string | null;
  isClosed?: boolean;
  oneCaptionPerUser?: boolean;
}

export type ReactionEmoji = 'laugh' | 'fire' | 'skull';

export interface ReactionCounts {
  laugh: number;
  fire: number;
  skull: number;
}

export interface PlayerBadge {
  id: string;
  label: string;
  tone: 'primary' | 'secondary' | 'success' | 'danger' | 'accent-pink';
}

export interface GlobalLeaderboardEntry {
  rank: number;
  userId: string;
  displayName: string;
  initials: string;
  avatarColor: AvatarColor;
  captionCount: number;
  votesReceived: number;
  battleWins: number;
  badges: PlayerBadge[];
  isOwner?: boolean;
}

export interface CaptionReport {
  id: string;
  captionId: string;
  memeId: string;
  captionText: string;
  authorName: string;
  reporterName: string;
  reason: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
  createdAt: string;
  resolvedAt: string | null;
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
  reactions?: ReactionCounts;
  myReactions?: ReactionEmoji[];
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

export type MemeSubmissionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface MemeSummary {
  id: string;
  battleNumber: number;
  label: string;
  title: string;
  imageUrl: string;
  captionCount: number;
  winningCaption: string | null;
  winningVotes: number | null;
  isLive: boolean;
  closesAt?: string | null;
  isClosed?: boolean;
  oneCaptionPerUser?: boolean;
}

export interface UserStats {
  captionCount: number;
  votesReceived: number;
  battleWins: number;
  submissions: {
    pending: number;
    approved: number;
    rejected: number;
  };
  badges?: PlayerBadge[];
  recentCaptions: Array<{
    id: string;
    memeId: string;
    memeTitle: string;
    text: string;
    createdAt: string;
    votes: number;
  }>;
}

export interface MemeSubmission {
  id: string;
  title: string;
  imageUrl: string;
  status: MemeSubmissionStatus;
  rejectionReason: string | null;
  submittedBy: string;
  submitterName: string;
  reviewedBy: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export type MemeInput =
  | { title: string; imageUrl: string; file?: never; closesAt?: string | null; oneCaptionPerUser?: boolean }
  | { title: string; file: File; imageUrl?: never; closesAt?: string | null; oneCaptionPerUser?: boolean };

export interface MemeBattleApi {
  readonly mode: 'mock' | 'http';
  getMe(signal?: AbortSignal): Promise<User | null>;
  updateProfile(patch: { name?: string; avatarColor?: AvatarColor }): Promise<User>;
  getMyStats(signal?: AbortSignal): Promise<UserStats>;
  currentMeme(signal?: AbortSignal): Promise<Meme>;
  listMemes(signal?: AbortSignal): Promise<MemeSummary[]>;
  getMeme(memeId: string, signal?: AbortSignal): Promise<Meme>;
  updateMeme(
    memeId: string,
    patch: { title?: string; closesAt?: string | null; oneCaptionPerUser?: boolean },
  ): Promise<Meme>;
  deleteMeme(memeId: string): Promise<void>;
  listCaptions(memeId: string, sort: CaptionSort, signal?: AbortSignal, search?: string): Promise<Caption[]>;
  submitCaption(memeId: string, text: string): Promise<Caption>;
  vote(captionId: string): Promise<VoteResult>;
  unvote(captionId: string): Promise<{ captionId: string; voteCount: number; viewerHasVoted: false }>;
  toggleReaction(
    captionId: string,
    emoji: ReactionEmoji,
  ): Promise<{ captionId: string; reactions: ReactionCounts; myReactions: ReactionEmoji[] }>;
  reportCaption(captionId: string, reason: string): Promise<void>;
  listReports(status?: 'OPEN' | 'RESOLVED' | 'DISMISSED' | 'ALL'): Promise<CaptionReport[]>;
  resolveReport(reportId: string, action: 'dismiss' | 'delete_caption'): Promise<void>;
  deleteOwnCaption(captionId: string): Promise<RemoveCaptionResult>;
  leaderboard(memeId: string, options?: { bypassBrowserCache?: boolean; signal?: AbortSignal }): Promise<LeaderboardResponse>;
  globalLeaderboard(signal?: AbortSignal): Promise<{ entries: GlobalLeaderboardEntry[]; cache: CacheMeta }>;
  removeCaption(captionId: string): Promise<RemoveCaptionResult>;
  submitMeme(input: MemeInput): Promise<MemeSubmission>;
  listMySubmissions(signal?: AbortSignal): Promise<MemeSubmission[]>;
  createMemeDirect(input: MemeInput): Promise<Meme>;
  listSubmissions(status?: MemeSubmissionStatus, signal?: AbortSignal): Promise<MemeSubmission[]>;
  approveSubmission(submissionId: string): Promise<{ submission: MemeSubmission; meme: Meme }>;
  rejectSubmission(submissionId: string, reason?: string): Promise<{ submission: MemeSubmission }>;
}

export interface AuthSessionAdapter {
  readonly isMock: boolean;
  readonly isAvailable: boolean;
  readonly supportsEmailAuth?: boolean;
  signInWithGoogle(): Promise<User>;
  signInWithEmail?(email: string, password: string): Promise<User>;
  registerWithEmail?(name: string, email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
  switchDemoIdentity?(mode: DemoIdentityMode): Promise<User | null>;
}
