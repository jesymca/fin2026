import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { OWNER_CODE_ALPHABET, OWNER_CODE_LENGTH } from './constants';
import { getCodeSalt } from './env';

const SLUG_SUFFIX_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const SLUG_SUFFIX_LENGTH = 5;
const SLUG_BASE_MAX_LENGTH = 32;
const SLUG_FALLBACK_BASE = 'mural-fin-2026';

export function normalizeOwnerCode(code: string): string {
  return code.trim().replace(/[\s-]+/g, '').toUpperCase();
}

export function generateOwnerCode(): string {
  let code = '';
  for (let i = 0; i < OWNER_CODE_LENGTH; i += 1) {
    const index = randomInt(0, OWNER_CODE_ALPHABET.length);
    code += OWNER_CODE_ALPHABET[index];
  }
  return code;
}

export function hashOwnerCode(code: string): string {
  const normalized = normalizeOwnerCode(code);
  const salt = getCodeSalt();
  return createHash('sha256')
    .update(`${normalized}${salt}`, 'utf8')
    .digest('hex');
}

export function verifyOwnerCode(
  candidateCode: string,
  expectedHash: string
): boolean {
  if (!candidateCode || !expectedHash) {
    return false;
  }

  const normalized = normalizeOwnerCode(candidateCode);
  if (!normalized) {
    return false;
  }

  const candidateHash = hashOwnerCode(normalized);
  const candidateBuf = Buffer.from(candidateHash, 'utf8');
  const expectedBuf = Buffer.from(expectedHash, 'utf8');

  if (candidateBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(candidateBuf, expectedBuf);
}

export function generateSlug(title: string): string {
  const normalizedBase = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_BASE_MAX_LENGTH)
    .replace(/-+$/g, '');

  const base = normalizedBase.length > 0 ? normalizedBase : SLUG_FALLBACK_BASE;

  let suffix = '';
  for (let i = 0; i < SLUG_SUFFIX_LENGTH; i += 1) {
    const index = randomInt(0, SLUG_SUFFIX_ALPHABET.length);
    suffix += SLUG_SUFFIX_ALPHABET[index];
  }

  return `${base}-${suffix}`;
}

export function hashDailyIp(ip: string, now: number = Date.now()): string {
  const cleanIp = ip.trim() || 'unknown';
  const dateUtc = new Date(now).toISOString().slice(0, 10);
  const salt = getCodeSalt();
  return createHash('sha256')
    .update(`${cleanIp}:${dateUtc}:${salt}`, 'utf8')
    .digest('hex');
}

export function verifySecret(
  candidate: string | null,
  expected: string | undefined
): boolean {
  if (!candidate || !expected) {
    return false;
  }

  const candidateBuf = Buffer.from(candidate, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');

  if (candidateBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(candidateBuf, expectedBuf);
}
