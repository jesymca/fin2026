-- Esquema de Base de Datos para Tarjetas de Fin de Año (Turso / libSQL)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS boards (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  owner_hash TEXT NOT NULL,
  title TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT 'gold-night',
  unlock_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cards (
  id TEXT PRIMARY KEY,
  board_id TEXT NOT NULL REFERENCES boards(id) ON DELETE CASCADE,
  sender_name TEXT,
  message TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT 'classic',
  is_hidden INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cards_board ON cards(board_id, created_at DESC);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_config (
  id TEXT PRIMARY KEY,
  global_enabled INTEGER NOT NULL DEFAULT 1,
  disabled_terms TEXT NOT NULL DEFAULT '[]',
  custom_terms TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS card_moderation_overrides (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES cards(id) ON DELETE CASCADE,
  match_key TEXT NOT NULL,
  is_disabled INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  UNIQUE(card_id, match_key)
);

CREATE INDEX IF NOT EXISTS idx_card_moderation_card ON card_moderation_overrides(card_id);
