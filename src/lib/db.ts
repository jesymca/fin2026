import { createClient, type Client } from '@libsql/client';
import { getTursoAuthToken, getTursoDatabaseUrl } from './env';

interface DbCacheEntry {
  client: Client;
  schemaPromise?: Promise<void>;
}

const globalForDb = globalThis as typeof globalThis & {
  __fin2026DbCache?: Map<string, DbCacheEntry>;
};

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS boards (
    id TEXT PRIMARY KEY,
    slug TEXT UNIQUE NOT NULL,
    owner_hash TEXT NOT NULL,
    title TEXT NOT NULL,
    theme TEXT NOT NULL DEFAULT 'gold-night',
    unlock_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS cards (
    id TEXT PRIMARY KEY,
    board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
    sender_name TEXT,
    message TEXT NOT NULL,
    style TEXT NOT NULL DEFAULT 'classic',
    is_hidden INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_cards_board ON cards(board_id, created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS moderation_config (
    id TEXT PRIMARY KEY,
    global_enabled INTEGER NOT NULL DEFAULT 1,
    disabled_terms TEXT NOT NULL DEFAULT '[]',
    custom_terms TEXT NOT NULL DEFAULT '[]',
    updated_at INTEGER NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS card_moderation_overrides (
    id TEXT PRIMARY KEY,
    card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
    match_key TEXT NOT NULL,
    is_disabled INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER NOT NULL,
    UNIQUE(card_id, match_key)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_card_moderation_card ON card_moderation_overrides(card_id)`,
] as const;

function getDbCache(): Map<string, DbCacheEntry> {
  if (!globalForDb.__fin2026DbCache) {
    globalForDb.__fin2026DbCache = new Map<string, DbCacheEntry>();
  }
  return globalForDb.__fin2026DbCache;
}

function isLocalUrl(url: string): boolean {
  return url.startsWith('file:') || url === ':memory:';
}

function getOrCreateEntry(): { url: string; entry: DbCacheEntry } {
  const url = getTursoDatabaseUrl();
  const cache = getDbCache();
  const existing = cache.get(url);
  if (existing) {
    return { url, entry: existing };
  }

  const authToken = getTursoAuthToken();
  const client =
    !isLocalUrl(url) && authToken
      ? createClient({ url, authToken })
      : createClient({ url });

  const entry: DbCacheEntry = { client };
  cache.set(url, entry);
  return { url, entry };
}

async function applySchema(client: Client): Promise<void> {
  try {
    await client.execute('PRAGMA foreign_keys = ON');
  } catch {
    // Algunos endpoints HTTP remotos de libSQL rechazan o ignoran PRAGMA.
  }

  for (const sql of SCHEMA_STATEMENTS) {
    await client.execute(sql);
  }
}

export function getDbClient(): Client {
  return getOrCreateEntry().entry.client;
}

export async function ensureSchema(): Promise<void> {
  const { entry } = getOrCreateEntry();
  if (!entry.schemaPromise) {
    entry.schemaPromise = applySchema(entry.client).catch((error: unknown) => {
      entry.schemaPromise = undefined;
      throw error;
    });
  }
  await entry.schemaPromise;
}

export async function getReadyDbClient(): Promise<Client> {
  const { entry } = getOrCreateEntry();
  await ensureSchema();
  return entry.client;
}

export function resetDbClientForTests(): void {
  const cache = getDbCache();
  for (const entry of cache.values()) {
    try {
      entry.client.close();
    } catch {
      // Ignora errores de cierre durante la limpieza entre pruebas.
    }
  }
  cache.clear();
}
