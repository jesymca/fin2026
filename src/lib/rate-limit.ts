import { hashDailyIp } from './crypto';
import { getReadyDbClient } from './db';

export const DAILY_CARD_LIMIT = 30;
export const DAILY_BOARD_LIMIT = 15;

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  remaining: number;
  resetAt: number;
}

export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }

  return 'unknown';
}

export function getDailyWindowEndMs(nowMs: number = Date.now()): number {
  const date = new Date(nowMs);
  return Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
}

export async function checkAndIncrementRateLimit(
  key: string,
  maxRequests: number,
  windowEndMs: number,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const db = await getReadyDbClient();

  const result = await db.execute({
    sql: `INSERT INTO rate_limits (key, count, expires_at)
          VALUES (?, 1, ?)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE
              WHEN rate_limits.expires_at <= ? THEN 1
              ELSE rate_limits.count + 1
            END,
            expires_at = CASE
              WHEN rate_limits.expires_at <= ? THEN ?
              ELSE rate_limits.expires_at
            END
          RETURNING count, expires_at`,
    args: [key, windowEndMs, nowMs, nowMs, windowEndMs],
  });

  const row = result.rows[0];
  const count = Number(row?.count ?? 1);
  const resetAt = Number(row?.expires_at ?? windowEndMs);

  return {
    allowed: count <= maxRequests,
    count,
    limit: maxRequests,
    remaining: Math.max(0, maxRequests - count),
    resetAt,
  };
}

export async function checkCardRateLimit(
  ip: string,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const key = `card:ip:${hashDailyIp(ip, nowMs)}`;
  return checkAndIncrementRateLimit(
    key,
    DAILY_CARD_LIMIT,
    getDailyWindowEndMs(nowMs),
    nowMs
  );
}

export async function checkBoardRateLimit(
  ip: string,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const key = `board:ip:${hashDailyIp(ip, nowMs)}`;
  return checkAndIncrementRateLimit(
    key,
    DAILY_BOARD_LIMIT,
    getDailyWindowEndMs(nowMs),
    nowMs
  );
}
