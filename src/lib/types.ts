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
  unlockAt?: number | string;
}

export interface CreateBoardResponse {
  slug: string;
  publicUrl: string;
  ownerCode: string;
  unlockAt: number;
  expiresAt: number;
  title: string;
  theme: BoardTheme;
}

export interface BoardCardItem {
  id: string;
  senderName: string;
  style: CardStyle;
  createdAt: number;
  message?: string;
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
