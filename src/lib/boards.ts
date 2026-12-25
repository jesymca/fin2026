import { randomUUID } from 'node:crypto';
import {
  ANONYMOUS_SENDER_LABEL,
  BOARD_RETENTION_MS,
  DEFAULT_UNLOCK_MS,
} from './constants';
import {
  generateOwnerCode,
  generateSlug,
  hashOwnerCode,
  normalizeOwnerCode,
  verifyOwnerCode,
} from './crypto';
import { getReadyDbClient } from './db';
import { checkCardRateLimit } from './rate-limit';
import {
  BOARD_THEMES,
  CARD_STYLES,
  type BoardCardItem,
  type BoardDetailResponse,
  type BoardTheme,
  type CardStyle,
  type CreateBoardResponse,
  type CreateCardResponse,
  type PatchCardResponse,
} from './types';
import { sanitizeText, SLUG_REGEX } from './validation';

const MAX_SLUG_ATTEMPTS = 5;
const PAST_UNLOCK_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export class BoardValidationError extends Error {
  readonly status: number;

  constructor(message: string, status: number = 400) {
    super(message);
    this.name = 'BoardValidationError';
    this.status = status;
  }
}

export interface CreateBoardParams {
  title: string;
  theme?: BoardTheme;
  unlockAt?: number;
}

export interface CreateCardParams {
  slug: string;
  senderName?: string;
  message: string;
  style?: CardStyle;
}

export type CreateCardResult =
  | CreateCardResponse
  | {
      ok: false;
      code: 'NOT_FOUND' | 'RATE_LIMITED';
      error: string;
      resetAt?: number;
    };

export type ToggleCardResult = PatchCardResponse | 'UNAUTHORIZED' | 'NOT_FOUND';

export interface CleanupCounts {
  deletedBoards: number;
  deletedCards: number;
  deletedRateLimits: number;
}

function normalizeBoardTheme(value: unknown): BoardTheme {
  if (typeof value === 'string' && (BOARD_THEMES as readonly string[]).includes(value)) {
    return value as BoardTheme;
  }
  return 'gold-night';
}

function normalizeCardStyle(value: unknown): CardStyle {
  if (typeof value === 'string' && (CARD_STYLES as readonly string[]).includes(value)) {
    return value as CardStyle;
  }
  return 'classic';
}

function normalizeSenderLabel(value: unknown): string {
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return ANONYMOUS_SENDER_LABEL;
}

function isUniqueConstraintError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeError = error as {
    code?: unknown;
    extendedCode?: unknown;
    message?: unknown;
  };

  if (
    maybeError.code === 'SQLITE_CONSTRAINT' ||
    maybeError.extendedCode === 'SQLITE_CONSTRAINT_UNIQUE'
  ) {
    return true;
  }

  return (
    typeof maybeError.message === 'string' &&
    maybeError.message.includes('UNIQUE constraint failed')
  );
}

export async function createBoard(
  input: CreateBoardParams,
  baseUrl: string,
  options?: { nowOverride?: number }
): Promise<CreateBoardResponse> {
  const now = options?.nowOverride ?? Date.now();
  const title = sanitizeText(input.title);
  if (title.length < 2) {
    throw new BoardValidationError('El título debe tener al menos 2 caracteres.');
  }

  const theme = normalizeBoardTheme(input.theme);
  const unlockAt =
    input.unlockAt !== undefined ? Math.trunc(input.unlockAt) : DEFAULT_UNLOCK_MS;

  if (!Number.isFinite(unlockAt) || unlockAt < now - PAST_UNLOCK_GRACE_MS) {
    throw new BoardValidationError(
      'La fecha de apertura no puede ser anterior a hace 7 días.'
    );
  }

  const expiresAt = unlockAt + BOARD_RETENTION_MS;
  if (expiresAt <= now) {
    throw new BoardValidationError(
      'La fecha de expiración resultante debe estar en el futuro.'
    );
  }

  const db = await getReadyDbClient();
  const id = randomUUID();
  const ownerCode = generateOwnerCode();
  const ownerHash = hashOwnerCode(ownerCode);
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug = generateSlug(title);
    try {
      await db.execute({
        sql: `INSERT INTO boards (id, slug, owner_hash, title, theme, unlock_at, expires_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [id, slug, ownerHash, title, theme, unlockAt, expiresAt, now],
      });

      return {
        slug,
        publicUrl: `${cleanBaseUrl}/m/${slug}`,
        ownerCode,
        unlockAt,
        expiresAt,
        title,
        theme,
      };
    } catch (error: unknown) {
      if (isUniqueConstraintError(error) && attempt < MAX_SLUG_ATTEMPTS - 1) {
        continue;
      }
      throw error;
    }
  }

  throw new Error('No se pudo generar un identificador único para el mural.');
}

export async function getBoardDetail(
  slug: string,
  ownerCode?: string,
  nowOverride?: number
): Promise<BoardDetailResponse | null> {
  const cleanSlug = slug.trim();
  if (!SLUG_REGEX.test(cleanSlug)) {
    return null;
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const boardResult = await db.execute({
    sql: `SELECT id, slug, owner_hash, title, theme, unlock_at, expires_at, created_at
          FROM boards
          WHERE slug = ? AND expires_at > ?
          LIMIT 1`,
    args: [cleanSlug, now],
  });

  const boardRow = boardResult.rows[0];
  if (!boardRow) {
    return null;
  }

  const boardId = String(boardRow.id);
  const boardSlug = String(boardRow.slug);
  const ownerHash = String(boardRow.owner_hash);
  const title = String(boardRow.title);
  const theme = normalizeBoardTheme(boardRow.theme);
  const unlockAt = Number(boardRow.unlock_at);
  const expiresAt = Number(boardRow.expires_at);
  const createdAt = Number(boardRow.created_at);

  const isOwner = Boolean(ownerCode && verifyOwnerCode(ownerCode, ownerHash));
  const isUnlocked = now >= unlockAt;

  let cards: BoardCardItem[];

  if (isOwner) {
    const cardsResult = await db.execute({
      sql: `SELECT id, sender_name, message, style, is_hidden, created_at
            FROM cards
            WHERE board_id = ?
            ORDER BY created_at DESC`,
      args: [boardId],
    });

    cards = cardsResult.rows.map((row) => ({
      id: String(row.id),
      senderName: normalizeSenderLabel(row.sender_name),
      style: normalizeCardStyle(row.style),
      createdAt: Number(row.created_at),
      message: String(row.message),
      isHidden: Number(row.is_hidden) === 1,
    }));
  } else if (isUnlocked) {
    const cardsResult = await db.execute({
      sql: `SELECT id, sender_name, message, style, created_at
            FROM cards
            WHERE board_id = ? AND is_hidden = 0
            ORDER BY created_at DESC`,
      args: [boardId],
    });

    cards = cardsResult.rows.map((row) => ({
      id: String(row.id),
      senderName: normalizeSenderLabel(row.sender_name),
      style: normalizeCardStyle(row.style),
      createdAt: Number(row.created_at),
      message: String(row.message),
    }));
  } else {
    // Antes de unlock_at y sin código de propietario, nunca consultamos ni exponemos message.
    const cardsResult = await db.execute({
      sql: `SELECT id, sender_name, style, created_at
            FROM cards
            WHERE board_id = ? AND is_hidden = 0
            ORDER BY created_at DESC`,
      args: [boardId],
    });

    cards = cardsResult.rows.map((row) => ({
      id: String(row.id),
      senderName: normalizeSenderLabel(row.sender_name),
      style: normalizeCardStyle(row.style),
      createdAt: Number(row.created_at),
    }));
  }

  return {
    slug: boardSlug,
    title,
    theme,
    unlockAt,
    expiresAt,
    createdAt,
    isUnlocked,
    isOwner,
    cardCount: cards.length,
    cards,
  };
}

export async function createCard(
  input: CreateCardParams,
  clientIp: string,
  nowOverride?: number
): Promise<CreateCardResult> {
  const cleanSlug = input.slug.trim();
  if (!SLUG_REGEX.test(cleanSlug)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: 'El mural no existe o ya expiró.',
    };
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const boardResult = await db.execute({
    sql: `SELECT id
          FROM boards
          WHERE slug = ? AND expires_at > ?
          LIMIT 1`,
    args: [cleanSlug, now],
  });

  const boardRow = boardResult.rows[0];
  if (!boardRow) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: 'El mural no existe o ya expiró.',
    };
  }

  const rateLimit = await checkCardRateLimit(clientIp, now);
  if (!rateLimit.allowed) {
    return {
      ok: false,
      code: 'RATE_LIMITED',
      error:
        'Has alcanzado el límite diario de tarjetas enviadas desde tu conexión.',
      resetAt: rateLimit.resetAt,
    };
  }

  const boardId = String(boardRow.id);
  const cleanSender = input.senderName ? sanitizeText(input.senderName) : '';
  const cleanMessage = sanitizeText(input.message);
  const style = normalizeCardStyle(input.style);
  const cardId = randomUUID();

  await db.execute({
    sql: `INSERT INTO cards (id, board_id, sender_name, message, style, is_hidden, created_at)
          VALUES (?, ?, ?, ?, ?, 0, ?)`,
    args: [cardId, boardId, cleanSender || null, cleanMessage, style, now],
  });

  return {
    ok: true,
    card: {
      id: cardId,
      senderName: cleanSender || ANONYMOUS_SENDER_LABEL,
      style,
      createdAt: now,
    },
  };
}

export async function toggleCardHidden(
  cardId: string,
  ownerCode: string,
  desiredIsHidden?: boolean,
  nowOverride?: number
): Promise<ToggleCardResult> {
  if (!ownerCode || !normalizeOwnerCode(ownerCode)) {
    return 'UNAUTHORIZED';
  }

  const cleanCardId = cardId.trim();
  if (!cleanCardId) {
    return 'NOT_FOUND';
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const cardResult = await db.execute({
    sql: `SELECT
            c.id AS card_id,
            c.is_hidden AS is_hidden,
            b.owner_hash AS owner_hash,
            b.expires_at AS expires_at
          FROM cards c
          INNER JOIN boards b ON b.id = c.board_id
          WHERE c.id = ?
          LIMIT 1`,
    args: [cleanCardId],
  });

  const row = cardResult.rows[0];
  if (!row) {
    return 'NOT_FOUND';
  }

  if (Number(row.expires_at) <= now) {
    return 'NOT_FOUND';
  }

  const ownerHash = String(row.owner_hash);
  if (!verifyOwnerCode(ownerCode, ownerHash)) {
    return 'UNAUTHORIZED';
  }

  const currentHidden = Number(row.is_hidden) === 1;
  const nextHidden =
    desiredIsHidden !== undefined ? desiredIsHidden : !currentHidden;

  await db.execute({
    sql: `UPDATE cards SET is_hidden = ? WHERE id = ?`,
    args: [nextHidden ? 1 : 0, String(row.card_id)],
  });

  return {
    ok: true,
    id: String(row.card_id),
    isHidden: nextHidden,
  };
}

export async function cleanupExpiredBoards(
  nowOverride?: number
): Promise<CleanupCounts> {
  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const results = await db.batch(
    [
      {
        sql: `DELETE FROM cards WHERE board_id IN (SELECT id FROM boards WHERE expires_at < ?)`,
        args: [now],
      },
      {
        sql: `DELETE FROM boards WHERE expires_at < ?`,
        args: [now],
      },
      {
        sql: `DELETE FROM rate_limits WHERE expires_at < ?`,
        args: [now],
      },
    ],
    'write'
  );

  return {
    deletedCards: results[0]?.rowsAffected ?? 0,
    deletedBoards: results[1]?.rowsAffected ?? 0,
    deletedRateLimits: results[2]?.rowsAffected ?? 0,
  };
}
