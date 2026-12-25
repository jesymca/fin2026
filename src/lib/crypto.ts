import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import {
  OWNER_CODE_ALPHABET,
  OWNER_CODE_LENGTH,
  RESERVED_SLUGS,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from './constants';
import { getCodeSalt } from './env';

const DEFAULT_ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

export function normalizeOwnerCode(code: string): string {
  return code.trim();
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

export function generateSlug(): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    let slug = '';
    for (let i = 0; i < SLUG_LENGTH; i += 1) {
      const index = randomInt(0, SLUG_ALPHABET.length);
      slug += SLUG_ALPHABET[index];
    }
    if (!RESERVED_SLUGS.has(slug)) {
      return slug;
    }
  }

  throw new Error('No se pudo generar un slug no reservado.');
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

export function createAdminSessionToken(
  username: string,
  secretKey: string,
  ttlMs: number = DEFAULT_ADMIN_SESSION_TTL_MS
): string {
  const payload = {
    u: username,
    exp: Date.now() + ttlMs,
  };
  const payloadSegment = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signatureSegment = createHmac('sha256', secretKey)
    .update(payloadSegment, 'utf8')
    .digest('base64url');

  return `${payloadSegment}.${signatureSegment}`;
}

export function verifyAdminSessionToken(
  token: string | null | undefined,
  expectedUser: string,
  secretKey: string
): boolean {
  if (!token || !expectedUser || !secretKey) {
    return false;
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }

  const [payloadSegment, signatureSegment] = parts;
  if (!payloadSegment || !signatureSegment) {
    return false;
  }

  const expectedSignature = createHmac('sha256', secretKey)
    .update(payloadSegment, 'utf8')
    .digest('base64url');

  const sigBuf = Buffer.from(signatureSegment, 'utf8');
  const expectedSigBuf = Buffer.from(expectedSignature, 'utf8');
  if (sigBuf.length !== expectedSigBuf.length) {
    return false;
  }

  if (!timingSafeEqual(sigBuf, expectedSigBuf)) {
    return false;
  }

  try {
    const decoded = Buffer.from(payloadSegment, 'base64url').toString('utf8');
    const parsed = JSON.parse(decoded) as { u?: unknown; exp?: unknown };
    if (
      typeof parsed.u !== 'string' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return false;
    }

    if (parsed.exp <= Date.now()) {
      return false;
    }

    return verifySecret(parsed.u, expectedUser);
  } catch {
    return false;
  }
}
