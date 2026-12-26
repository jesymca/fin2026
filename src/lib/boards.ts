import { randomUUID } from 'node:crypto';
import type { InValue } from '@libsql/client';
import {
  ANONYMOUS_SENDER_LABEL,
  BOARD_RETENTION_MS,
  DEFAULT_UNLOCK_MS,
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  RESERVED_SLUGS,
} from './constants';
import {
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
  type AdminBoardDetail,
  type AdminBoardSummary,
  type AdminCardItem,
  type AdminOverviewResponse,
  type AdminPurgeMode,
  type AdminPurgeResponse,
  type BoardCardItem,
  type BoardDetailResponse,
  type BoardTheme,
  type CardStyle,
  type CreateBoardResponse,
  type CreateCardResponse,
  type PatchCardResponse,
  type PublicBoardSummary,
} from './types';
import {
  sanitizeText,
  SLUG_LOOKUP_REGEX,
  SLUG_REGEX,
} from './validation';

const MAX_SLUG_ATTEMPTS = 12;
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
  ownerPassword: string;
  customSlug?: string;
  unlockAt?: number;
}

export interface CreateCardParams {
  slug: string;
  senderName?: string;
  message: string;
  style?: CardStyle;
}

export interface AdminUpdateBoardParams {
  title?: string;
  slug?: string;
  theme?: BoardTheme;
  unlockAt?: number;
  expiresAt?: number;
  ownerPassword?: string;
}

export interface AdminCreateCardParams {
  boardId: string;
  senderName?: string;
  message: string;
  style?: CardStyle;
  isHidden?: boolean;
}

export interface AdminUpdateCardParams {
  senderName?: string | null;
  message?: string;
  style?: CardStyle;
  isHidden?: boolean;
}

export type CreateCardResult =
  | CreateCardResponse
  | {
      ok: false;
      code: 'NOT_FOUND' | 'RATE_LIMITED' | 'FORBIDDEN';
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
  if (
    typeof value === 'string' &&
    (BOARD_THEMES as readonly string[]).includes(value)
  ) {
    return value as BoardTheme;
  }
  return 'gold-night';
}

function normalizeCardStyle(value: unknown): CardStyle {
  if (
    typeof value === 'string' &&
    (CARD_STYLES as readonly string[]).includes(value)
  ) {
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

function mapAdminCardRow(row: Record<string, unknown>): AdminCardItem {
  const rawSender = typeof row.sender_name === 'string' ? row.sender_name : null;
  return {
    id: String(row.id),
    boardId: String(row.board_id),
    senderName: normalizeSenderLabel(rawSender),
    rawSenderName: rawSender,
    message: String(row.message),
    style: normalizeCardStyle(row.style),
    isHidden: Number(row.is_hidden) === 1,
    createdAt: Number(row.created_at),
  };
}

function mapAdminBoardSummaryRow(
  row: Record<string, unknown>,
  now: number
): AdminBoardSummary {
  const unlockAt = Number(row.unlock_at);
  const expiresAt = Number(row.expires_at);
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    theme: normalizeBoardTheme(row.theme),
    unlockAt,
    expiresAt,
    createdAt: Number(row.created_at),
    isUnlocked: now >= unlockAt,
    isExpired: expiresAt <= now,
    totalCards: Number(row.total_cards ?? 0),
    hiddenCards: Number(row.hidden_cards ?? 0),
  };
}

export async function createBoard(
  input: CreateBoardParams,
  baseUrl: string,
  options?: { nowOverride?: number; allowCustomUnlockAt?: boolean }
): Promise<CreateBoardResponse> {
  const now = options?.nowOverride ?? Date.now();
  const title = sanitizeText(input.title);
  if (title.length < 2 || title.length > MAX_TITLE_LENGTH) {
    throw new BoardValidationError(
      `Tu nombre debe tener entre 2 y ${MAX_TITLE_LENGTH} caracteres.`
    );
  }

  const cleanPassword = normalizeOwnerCode(input.ownerPassword);
  if (
    cleanPassword.length < MIN_OWNER_PASSWORD_LENGTH ||
    cleanPassword.length > MAX_OWNER_PASSWORD_LENGTH
  ) {
    throw new BoardValidationError(
      `La clave privada debe tener entre ${MIN_OWNER_PASSWORD_LENGTH} y ${MAX_OWNER_PASSWORD_LENGTH} caracteres.`
    );
  }

  const theme = normalizeBoardTheme(input.theme);
  const unlockAt =
    input.unlockAt !== undefined ? Math.trunc(input.unlockAt) : DEFAULT_UNLOCK_MS;

  if (!Number.isFinite(unlockAt)) {
    throw new BoardValidationError('La fecha de apertura no es válida.');
  }

  if (!options?.allowCustomUnlockAt && unlockAt < now - PAST_UNLOCK_GRACE_MS) {
    throw new BoardValidationError(
      'La fecha de apertura no puede ser anterior a hace 7 días.'
    );
  }

  const expiresAt = unlockAt + BOARD_RETENTION_MS;
  if (!options?.allowCustomUnlockAt && expiresAt <= now) {
    throw new BoardValidationError(
      'La fecha de expiración resultante debe estar en el futuro.'
    );
  }

  const db = await getReadyDbClient();
  const id = randomUUID();
  const ownerHash = hashOwnerCode(cleanPassword);
  const cleanBaseUrl = baseUrl.replace(/\/+$/, '');

  const customSlug = input.customSlug?.trim().toLowerCase();
  if (customSlug !== undefined && customSlug.length > 0) {
    if (!SLUG_REGEX.test(customSlug)) {
      throw new BoardValidationError(
        'El slug debe tener entre 4 y 80 caracteres (a-z, 0-9 o guiones).'
      );
    }
    if (RESERVED_SLUGS.has(customSlug)) {
      throw new BoardValidationError('Ese slug está reservado por el sistema.');
    }

    try {
      await db.execute({
        sql: `INSERT INTO boards (id, slug, owner_hash, title, theme, unlock_at, expires_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [id, customSlug, ownerHash, title, theme, unlockAt, expiresAt, now],
      });

      return {
        slug: customSlug,
        publicUrl: `${cleanBaseUrl}/${customSlug}`,
        unlockAt,
        expiresAt,
        title,
        theme,
      };
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new BoardValidationError(
          'Ya existe un mural con ese identificador corto.',
          409
        );
      }
      throw error;
    }
  }

  for (let attempt = 0; attempt < MAX_SLUG_ATTEMPTS; attempt += 1) {
    const slug = generateSlug();
    try {
      await db.execute({
        sql: `INSERT INTO boards (id, slug, owner_hash, title, theme, unlock_at, expires_at, created_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [id, slug, ownerHash, title, theme, unlockAt, expiresAt, now],
      });

      return {
        slug,
        publicUrl: `${cleanBaseUrl}/${slug}`,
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

export async function listPublicBoards(
  nowOverride?: number
): Promise<PublicBoardSummary[]> {
  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const result = await db.execute({
    sql: `SELECT
            b.slug,
            b.title,
            b.theme,
            b.created_at,
            COALESCE(SUM(CASE WHEN c.is_hidden = 0 THEN 1 ELSE 0 END), 0) AS visible_cards
          FROM boards b
          LEFT JOIN cards c ON c.board_id = b.id
          WHERE b.expires_at > ?
          GROUP BY b.id
          ORDER BY b.created_at DESC`,
    args: [now],
  });

  return result.rows.map((row) => ({
    slug: String(row.slug),
    title: String(row.title),
    theme: normalizeBoardTheme(row.theme),
    cardCount: Number(row.visible_cards ?? 0),
    createdAt: Number(row.created_at),
  }));
}

export async function getBoardDetail(
  slug: string,
  ownerCode?: string,
  nowOverride?: number
): Promise<BoardDetailResponse | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!SLUG_LOOKUP_REGEX.test(cleanSlug)) {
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

  if (isOwner && isUnlocked) {
    // Solo el propietario, al sonar el cañonazo del 31 (unlock_at = 2027-01-01T00:00:00-04:00), puede leer los mensajes.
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
  } else if (isOwner) {
    // Antes del cañonazo del 31, incluso para el propietario, los mensajes permanecen sellados.
    const cardsResult = await db.execute({
      sql: `SELECT id, sender_name, style, is_hidden, created_at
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
      isHidden: Number(row.is_hidden) === 1,
    }));
  } else {
    // Visitantes externos nunca reciben el texto de message (ni antes ni después del 31/12).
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
  nowOverride?: number,
  ownerCode?: string
): Promise<CreateCardResult> {
  const cleanSlug = input.slug.trim().toLowerCase();
  if (!SLUG_LOOKUP_REGEX.test(cleanSlug)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      error: 'El mural no existe o ya expiró.',
    };
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const boardResult = await db.execute({
    sql: `SELECT id, owner_hash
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

  if (ownerCode && verifyOwnerCode(ownerCode, String(boardRow.owner_hash))) {
    return {
      ok: false,
      code: 'FORBIDDEN',
      error: 'El propietario no puede dejarse una tarjeta a sí mismo.',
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

// --- Superadmin (/admin) domain functions ---

export async function getAdminOverview(
  nowOverride?: number
): Promise<AdminOverviewResponse> {
  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const [boardsResult, rateLimitResult] = await Promise.all([
    db.execute({
      sql: `SELECT
              b.id,
              b.slug,
              b.title,
              b.theme,
              b.unlock_at,
              b.expires_at,
              b.created_at,
              COUNT(c.id) AS total_cards,
              COALESCE(SUM(CASE WHEN c.is_hidden = 1 THEN 1 ELSE 0 END), 0) AS hidden_cards
            FROM boards b
            LEFT JOIN cards c ON c.board_id = b.id
            GROUP BY b.id
            ORDER BY b.created_at DESC`,
      args: [],
    }),
    db.execute({
      sql: `SELECT COUNT(*) AS count FROM rate_limits`,
      args: [],
    }),
  ]);

  const boards = boardsResult.rows.map((row) =>
    mapAdminBoardSummaryRow(row as Record<string, unknown>, now)
  );

  let expiredBoards = 0;
  let totalCards = 0;
  let hiddenCards = 0;

  for (const board of boards) {
    if (board.isExpired) {
      expiredBoards += 1;
    }
    totalCards += board.totalCards;
    hiddenCards += board.hiddenCards;
  }

  const totalBoards = boards.length;
  const activeBoards = totalBoards - expiredBoards;
  const rateLimitEntries = Number(rateLimitResult.rows[0]?.count ?? 0);

  return {
    stats: {
      totalBoards,
      activeBoards,
      expiredBoards,
      totalCards,
      hiddenCards,
      rateLimitEntries,
    },
    boards,
  };
}

export async function getAdminBoardDetail(
  boardId: string,
  nowOverride?: number
): Promise<AdminBoardDetail | null> {
  const cleanId = boardId.trim();
  if (!cleanId) {
    return null;
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const boardResult = await db.execute({
    sql: `SELECT id, slug, title, theme, unlock_at, expires_at, created_at
          FROM boards
          WHERE id = ?
          LIMIT 1`,
    args: [cleanId],
  });

  const boardRow = boardResult.rows[0];
  if (!boardRow) {
    return null;
  }

  const cardsResult = await db.execute({
    sql: `SELECT id, board_id, sender_name, message, style, is_hidden, created_at
          FROM cards
          WHERE board_id = ?
          ORDER BY created_at DESC`,
    args: [cleanId],
  });

  const cards = cardsResult.rows.map((row) =>
    mapAdminCardRow(row as Record<string, unknown>)
  );

  const hiddenCards = cards.reduce(
    (count, card) => (card.isHidden ? count + 1 : count),
    0
  );

  const unlockAt = Number(boardRow.unlock_at);
  const expiresAt = Number(boardRow.expires_at);

  return {
    id: String(boardRow.id),
    slug: String(boardRow.slug),
    title: String(boardRow.title),
    theme: normalizeBoardTheme(boardRow.theme),
    unlockAt,
    expiresAt,
    createdAt: Number(boardRow.created_at),
    isUnlocked: now >= unlockAt,
    isExpired: expiresAt <= now,
    totalCards: cards.length,
    hiddenCards,
    cards,
  };
}

export async function adminUpdateBoard(
  boardId: string,
  input: AdminUpdateBoardParams,
  nowOverride?: number
): Promise<AdminBoardSummary | null> {
  const cleanId = boardId.trim();
  if (!cleanId) {
    return null;
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const existingResult = await db.execute({
    sql: `SELECT id FROM boards WHERE id = ? LIMIT 1`,
    args: [cleanId],
  });

  if (existingResult.rows.length === 0) {
    return null;
  }

  const setClauses: string[] = [];
  const args: InValue[] = [];

  if (input.title !== undefined) {
    const cleanTitle = sanitizeText(input.title);
    if (cleanTitle.length < 2 || cleanTitle.length > MAX_TITLE_LENGTH) {
      throw new BoardValidationError(
        `El título debe tener entre 2 y ${MAX_TITLE_LENGTH} caracteres.`
      );
    }
    setClauses.push('title = ?');
    args.push(cleanTitle);
  }

  if (input.slug !== undefined) {
    const cleanSlug = input.slug.trim().toLowerCase();
    if (!SLUG_REGEX.test(cleanSlug)) {
      throw new BoardValidationError(
        'El slug debe tener entre 4 y 80 caracteres (a-z, 0-9 o guiones).'
      );
    }
    if (RESERVED_SLUGS.has(cleanSlug)) {
      throw new BoardValidationError('Ese slug está reservado por el sistema.');
    }
    setClauses.push('slug = ?');
    args.push(cleanSlug);
  }

  if (input.theme !== undefined) {
    setClauses.push('theme = ?');
    args.push(normalizeBoardTheme(input.theme));
  }

  if (input.unlockAt !== undefined) {
    const unlockAt = Math.trunc(input.unlockAt);
    if (!Number.isFinite(unlockAt)) {
      throw new BoardValidationError('La fecha de apertura no es válida.');
    }
    setClauses.push('unlock_at = ?');
    args.push(unlockAt);
  }

  if (input.expiresAt !== undefined) {
    const expiresAt = Math.trunc(input.expiresAt);
    if (!Number.isFinite(expiresAt)) {
      throw new BoardValidationError('La fecha de expiración no es válida.');
    }
    setClauses.push('expires_at = ?');
    args.push(expiresAt);
  }

  if (input.ownerPassword !== undefined) {
    const cleanPassword = normalizeOwnerCode(input.ownerPassword);
    if (
      cleanPassword.length < MIN_OWNER_PASSWORD_LENGTH ||
      cleanPassword.length > MAX_OWNER_PASSWORD_LENGTH
    ) {
      throw new BoardValidationError(
        `La clave privada debe tener entre ${MIN_OWNER_PASSWORD_LENGTH} y ${MAX_OWNER_PASSWORD_LENGTH} caracteres.`
      );
    }
    setClauses.push('owner_hash = ?');
    args.push(hashOwnerCode(cleanPassword));
  }

  if (setClauses.length > 0) {
    try {
      await db.execute({
        sql: `UPDATE boards SET ${setClauses.join(', ')} WHERE id = ?`,
        args: [...args, cleanId],
      });
    } catch (error: unknown) {
      if (isUniqueConstraintError(error)) {
        throw new BoardValidationError(
          'Ya existe otro mural con ese identificador corto.',
          409
        );
      }
      throw error;
    }
  }

  const summaryResult = await db.execute({
    sql: `SELECT
            b.id,
            b.slug,
            b.title,
            b.theme,
            b.unlock_at,
            b.expires_at,
            b.created_at,
            COUNT(c.id) AS total_cards,
            COALESCE(SUM(CASE WHEN c.is_hidden = 1 THEN 1 ELSE 0 END), 0) AS hidden_cards
          FROM boards b
          LEFT JOIN cards c ON c.board_id = b.id
          WHERE b.id = ?
          GROUP BY b.id
          LIMIT 1`,
    args: [cleanId],
  });

  const row = summaryResult.rows[0];
  if (!row) {
    return null;
  }

  return mapAdminBoardSummaryRow(row as Record<string, unknown>, now);
}

export async function adminDeleteBoard(boardId: string): Promise<boolean> {
  const cleanId = boardId.trim();
  if (!cleanId) {
    return false;
  }

  const db = await getReadyDbClient();
  const results = await db.batch(
    [
      {
        sql: `DELETE FROM cards WHERE board_id = ?`,
        args: [cleanId],
      },
      {
        sql: `DELETE FROM boards WHERE id = ?`,
        args: [cleanId],
      },
    ],
    'write'
  );

  return (results[1]?.rowsAffected ?? 0) > 0;
}

export async function adminCreateCard(
  input: AdminCreateCardParams,
  nowOverride?: number
): Promise<AdminCardItem | null> {
  const cleanBoardId = input.boardId.trim();
  if (!cleanBoardId) {
    return null;
  }

  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  const boardResult = await db.execute({
    sql: `SELECT id FROM boards WHERE id = ? LIMIT 1`,
    args: [cleanBoardId],
  });

  if (boardResult.rows.length === 0) {
    return null;
  }

  const cleanSender = input.senderName ? sanitizeText(input.senderName) : '';
  const cleanMessage = sanitizeText(input.message);
  if (cleanMessage.length < 1) {
    throw new BoardValidationError('Escribe un mensaje para la tarjeta.');
  }

  const style = normalizeCardStyle(input.style);
  const isHidden = Boolean(input.isHidden);
  const cardId = randomUUID();

  await db.execute({
    sql: `INSERT INTO cards (id, board_id, sender_name, message, style, is_hidden, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
    args: [
      cardId,
      cleanBoardId,
      cleanSender || null,
      cleanMessage,
      style,
      isHidden ? 1 : 0,
      now,
    ],
  });

  return {
    id: cardId,
    boardId: cleanBoardId,
    senderName: cleanSender || ANONYMOUS_SENDER_LABEL,
    rawSenderName: cleanSender || null,
    message: cleanMessage,
    style,
    isHidden,
    createdAt: now,
  };
}

export async function adminUpdateCard(
  cardId: string,
  input: AdminUpdateCardParams
): Promise<AdminCardItem | null> {
  const cleanId = cardId.trim();
  if (!cleanId) {
    return null;
  }

  const db = await getReadyDbClient();

  const existingResult = await db.execute({
    sql: `SELECT id FROM cards WHERE id = ? LIMIT 1`,
    args: [cleanId],
  });

  if (existingResult.rows.length === 0) {
    return null;
  }

  const setClauses: string[] = [];
  const args: InValue[] = [];

  if (input.senderName !== undefined) {
    const cleanSender =
      input.senderName === null ? '' : sanitizeText(input.senderName);
    setClauses.push('sender_name = ?');
    args.push(cleanSender || null);
  }

  if (input.message !== undefined) {
    const cleanMessage = sanitizeText(input.message);
    if (cleanMessage.length < 1) {
      throw new BoardValidationError('El mensaje no puede estar vacío.');
    }
    setClauses.push('message = ?');
    args.push(cleanMessage);
  }

  if (input.style !== undefined) {
    setClauses.push('style = ?');
    args.push(normalizeCardStyle(input.style));
  }

  if (input.isHidden !== undefined) {
    setClauses.push('is_hidden = ?');
    args.push(input.isHidden ? 1 : 0);
  }

  if (setClauses.length > 0) {
    await db.execute({
      sql: `UPDATE cards SET ${setClauses.join(', ')} WHERE id = ?`,
      args: [...args, cleanId],
    });
  }

  const updatedResult = await db.execute({
    sql: `SELECT id, board_id, sender_name, message, style, is_hidden, created_at
          FROM cards
          WHERE id = ?
          LIMIT 1`,
    args: [cleanId],
  });

  const row = updatedResult.rows[0];
  if (!row) {
    return null;
  }

  return mapAdminCardRow(row as Record<string, unknown>);
}

export async function adminDeleteCard(cardId: string): Promise<boolean> {
  const cleanId = cardId.trim();
  if (!cleanId) {
    return false;
  }

  const db = await getReadyDbClient();
  const result = await db.execute({
    sql: `DELETE FROM cards WHERE id = ?`,
    args: [cleanId],
  });

  return (result.rowsAffected ?? 0) > 0;
}

export async function adminPurgeSystem(
  mode: AdminPurgeMode,
  nowOverride?: number
): Promise<AdminPurgeResponse> {
  const now = nowOverride ?? Date.now();
  const db = await getReadyDbClient();

  if (mode === 'expired') {
    const counts = await cleanupExpiredBoards(now);
    return {
      ok: true,
      mode,
      deletedBoards: counts.deletedBoards,
      deletedCards: counts.deletedCards,
      deletedRateLimits: counts.deletedRateLimits,
    };
  }

  if (mode === 'rate_limits') {
    const result = await db.execute({
      sql: `DELETE FROM rate_limits`,
      args: [],
    });
    return {
      ok: true,
      mode,
      deletedBoards: 0,
      deletedCards: 0,
      deletedRateLimits: result.rowsAffected ?? 0,
    };
  }

  const results = await db.batch(
    [
      { sql: `DELETE FROM cards`, args: [] },
      { sql: `DELETE FROM boards`, args: [] },
      { sql: `DELETE FROM rate_limits`, args: [] },
    ],
    'write'
  );

  return {
    ok: true,
    mode: 'all',
    deletedCards: results[0]?.rowsAffected ?? 0,
    deletedBoards: results[1]?.rowsAffected ?? 0,
    deletedRateLimits: results[2]?.rowsAffected ?? 0,
  };
}
