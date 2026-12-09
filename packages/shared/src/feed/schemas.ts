export const FEED_CATEGORIES = [
  'all',
  'capstone',
  'career',
  'alumni',
  'research',
  'admin',
] as const;
export type FeedCategory = (typeof FEED_CATEGORIES)[number];

export interface FeedStatDto {
  label: string;
  value: string;
  to?: string;
}

export interface FeedDeadlineDto {
  id: string;
  title: string;
  category: Exclude<FeedCategory, 'all'>;
  dueAt: string;
  to: string;
}

export interface FeedItemDto {
  id: string;
  category: Exclude<FeedCategory, 'all'>;
  kind: string;
  title: string;
  subtitle: string;
  summary: string;
  metadata: string[];
  badge?: string;
  createdAt: string;
  actionLabel: string;
  actionTo: string;
  archiveId?: number;
  starCount?: number;
  starredByMe?: boolean;
  commentCount?: number;
}

export interface FeedResponseDto {
  greeting: string;
  statusLine: string;
  quickStats: FeedStatDto[];
  items: FeedItemDto[];
  deadlines: FeedDeadlineDto[];
}
