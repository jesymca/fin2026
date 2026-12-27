export const BOARD_THEMES = [
  'gold-night',
  'midnight-blue',
  'warm-spark',
  'minimal-white',
] as const;

export type BoardTheme = (typeof BOARD_THEMES)[number];

export const CARD_STYLES = [
  'classic',
  'spark',
  'pine',
  'crimson',
  'snow',
  'aurora',
] as const;

export type CardStyle = (typeof CARD_STYLES)[number];

export interface CreateBoardRequest {
  title: string;
  theme: BoardTheme;
  ownerPassword: string;
}

export interface CreateBoardResponse {
  slug: string;
  publicUrl: string;
  unlockAt: number;
  expiresAt: number;
  title: string;
  theme: BoardTheme;
}

export interface PublicBoardSummary {
  slug: string;
  title: string;
  theme: BoardTheme;
  cardCount: number;
  createdAt: number;
}

export interface CardMessageSegment {
  type: 'text' | 'moderation-notice' | 'moderation-wish';
  text: string;
}

export interface BoardCardItem {
  id: string;
  senderName: string;
  style: CardStyle;
  createdAt: number;
  message?: string;
  messageSegments?: CardMessageSegment[];
  isHidden?: boolean;
}

export interface BoardDetailResponse {
  slug: string;
  title: string;
  theme: BoardTheme;
  unlockAt: number;
  expiresAt: number;
  createdAt: number;
  isUnlocked: boolean;
  isOwner: boolean;
  cardCount: number;
  cards: BoardCardItem[];
}

export interface CreateCardRequest {
  slug: string;
  senderName?: string;
  message: string;
  style: CardStyle;
  website?: string; // honeypot
}

export interface CreateCardResponse {
  ok: true;
  card: {
    id: string;
    senderName: string;
    style: CardStyle;
    createdAt: number;
  };
}

export interface PatchCardRequest {
  isHidden?: boolean;
}

export interface PatchCardResponse {
  ok: true;
  id: string;
  isHidden: boolean;
}

// --- Superadmin (/admin) DTOs ---

export interface AdminBoardSummary {
  id: string;
  slug: string;
  title: string;
  theme: BoardTheme;
  unlockAt: number;
  expiresAt: number;
  createdAt: number;
  isUnlocked: boolean;
  isExpired: boolean;
  totalCards: number;
  hiddenCards: number;
}

export interface AdminCardItem {
  id: string;
  boardId: string;
  senderName: string;
  rawSenderName: string | null;
  message: string;
  style: CardStyle;
  isHidden: boolean;
  createdAt: number;
}

export interface AdminBoardDetail extends AdminBoardSummary {
  cards: AdminCardItem[];
}

export interface AdminSystemStats {
  totalBoards: number;
  activeBoards: number;
  expiredBoards: number;
  totalCards: number;
  hiddenCards: number;
  rateLimitEntries: number;
}

export interface AdminOverviewResponse {
  stats: AdminSystemStats;
  boards: AdminBoardSummary[];
}

export type AdminPurgeMode = 'expired' | 'rate_limits' | 'all';

export interface AdminPurgeResponse {
  ok: true;
  mode: AdminPurgeMode;
  deletedBoards: number;
  deletedCards: number;
  deletedRateLimits: number;
}

// --- Superadmin Profanity Moderation DTOs ---

export type ProfanityRuleCategory = 'strong' | 'venezuelan' | 'general' | 'custom';

export interface ProfanityRuleSummary {
  id: string;
  label: string;
  category: ProfanityRuleCategory;
  enabled: boolean;
  isCustom: boolean;
  detectedCount: number;
}

export interface AdminModerationMatch {
  matchKey: string;
  termId: string;
  termLabel: string;
  matchedText: string;
  start: number;
  end: number;
  ruleDisabled: boolean;
  occurrenceDisabled: boolean;
  effectiveFiltered: boolean;
  replacementWish: string;
}

export interface AdminFlaggedCardItem {
  cardId: string;
  boardId: string;
  boardSlug: string;
  boardTitle: string;
  senderName: string;
  rawMessage: string;
  filteredMessage: string;
  filteredSegments: CardMessageSegment[];
  isHidden: boolean;
  cardFilterDisabled: boolean;
  createdAt: number;
  matches: AdminModerationMatch[];
}

export interface AdminModerationOverview {
  globalEnabled: boolean;
  stats: {
    totalCardsScanned: number;
    totalWordsDetected: number;
    activeFilteredWords: number;
    disabledWordsCount: number;
    flaggedCardsCount: number;
    disabledRulesCount: number;
  };
  rules: ProfanityRuleSummary[];
  flaggedCards: AdminFlaggedCardItem[];
}
