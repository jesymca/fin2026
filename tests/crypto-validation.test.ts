import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import {
  DEFAULT_UNLOCK_MS,
  MAX_MESSAGE_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_TITLE_LENGTH,
  OWNER_CODE_ALPHABET,
  OWNER_CODE_LENGTH,
} from '@/lib/constants';
import {
  generateOwnerCode,
  generateSlug,
  hashDailyIp,
  hashOwnerCode,
  normalizeOwnerCode,
  verifyOwnerCode,
  verifySecret,
} from '@/lib/crypto';
import { BOARD_THEMES, CARD_STYLES } from '@/lib/types';
import {
  createBoardSchema,
  createCardSchema,
  patchCardSchema,
  SLUG_REGEX,
} from '@/lib/validation';

const ORIGINAL_CODE_SALT = process.env.CODE_SALT;

after(() => {
  if (ORIGINAL_CODE_SALT === undefined) {
    delete process.env.CODE_SALT;
  } else {
    process.env.CODE_SALT = ORIGINAL_CODE_SALT;
  }
});

describe('Crypto helpers', () => {
  it('generates unambiguous 10-character owner codes without 0, O, 1, I, L', () => {
    const forbidden = ['0', 'O', '1', 'I', 'L'];
    const generated = new Set<string>();

    for (let i = 0; i < 500; i += 1) {
      const code = generateOwnerCode();
      assert.equal(code.length, OWNER_CODE_LENGTH);

      for (const char of code) {
        assert.ok(
          OWNER_CODE_ALPHABET.includes(char),
          `Unexpected character ${char} in owner code ${code}`
        );
        assert.ok(
          !forbidden.includes(char),
          `Ambiguous character ${char} found in owner code ${code}`
        );
      }

      generated.add(code);
    }

    assert.equal(generated.size, 500);
  });

  it('normalizes owner codes across spaces, hyphens, and case', () => {
    assert.equal(normalizeOwnerCode('  ab-cd 23-ef 9z  '), 'ABCD23EF9Z');
    assert.equal(normalizeOwnerCode('k7m9p2x4qr'), 'K7M9P2X4QR');
    assert.equal(normalizeOwnerCode('---  '), '');
  });

  it('hashes and verifies owner codes using constant-time comparison', () => {
    process.env.CODE_SALT = 'unit-test-salt-for-fin2026-crypto';
    const rawCode = generateOwnerCode();
    const expectedHash = hashOwnerCode(rawCode);

    assert.match(expectedHash, /^[a-f0-9]{64}$/);
    assert.equal(verifyOwnerCode(rawCode, expectedHash), true);
    assert.equal(
      verifyOwnerCode(` ${rawCode.slice(0, 5).toLowerCase()}-${rawCode.slice(5)} `, expectedHash),
      true
    );

    const flippedChar = rawCode[0] === 'A' ? 'B' : 'A';
    const wrongSameLen = `${flippedChar}${rawCode.slice(1)}`;
    assert.equal(verifyOwnerCode(wrongSameLen, expectedHash), false);
    assert.equal(verifyOwnerCode('', expectedHash), false);
    assert.equal(verifyOwnerCode('   ', expectedHash), false);
    assert.equal(verifyOwnerCode(rawCode, 'short-invalid-hash'), false);
    assert.equal(verifyOwnerCode(rawCode, ''), false);

    process.env.CODE_SALT = 'different-unit-test-salt';
    assert.equal(verifyOwnerCode(rawCode, expectedHash), false);
  });

  it('generates URL-safe slugs with Spanish diacritics normalized and symbol fallback', () => {
    const spanishSlug = generateSlug('¡Feliz Año de José y María!');
    assert.match(spanishSlug, /^feliz-ano-de-jose-y-maria-[a-hj-kmnp-z2-9]{5}$/);
    assert.match(spanishSlug, SLUG_REGEX);

    const truncatedSpanish = generateSlug('¡Feliz Año 2026! Cumpleaños de José y María');
    assert.match(
      truncatedSpanish,
      /^feliz-ano-2026-cumpleanos-de-jos-[a-hj-kmnp-z2-9]{5}$/
    );
    assert.match(truncatedSpanish, SLUG_REGEX);

    const symbolFallback = generateSlug('🎄✨🎆!!! ---');
    assert.match(symbolFallback, /^mural-fin-2026-[a-hj-kmnp-z2-9]{5}$/);
    assert.match(symbolFallback, SLUG_REGEX);

    const longTitle = 'A'.repeat(120);
    const longSlug = generateSlug(longTitle);
    assert.match(longSlug, /^a{32}-[a-hj-kmnp-z2-9]{5}$/);
    assert.match(longSlug, SLUG_REGEX);
  });

  it('hashes daily IPs deterministically per UTC day and verifies secrets safely', () => {
    process.env.CODE_SALT = 'ip-hash-test-salt';
    const day1 = Date.UTC(2026, 11, 25, 10, 0, 0);
    const day1Later = Date.UTC(2026, 11, 25, 23, 59, 59);
    const day2 = Date.UTC(2026, 11, 26, 0, 0, 1);

    const h1 = hashDailyIp('203.0.113.10', day1);
    const h1Later = hashDailyIp(' 203.0.113.10 ', day1Later);
    const h2 = hashDailyIp('203.0.113.10', day2);
    const hOtherIp = hashDailyIp('203.0.113.11', day1);

    assert.equal(h1, h1Later);
    assert.notEqual(h1, h2);
    assert.notEqual(h1, hOtherIp);
    assert.match(h1, /^[a-f0-9]{64}$/);

    assert.equal(verifySecret('my-cron-secret', 'my-cron-secret'), true);
    assert.equal(verifySecret('my-cron-secrex', 'my-cron-secret'), false);
    assert.equal(verifySecret('short', 'my-cron-secret'), false);
    assert.equal(verifySecret(null, 'my-cron-secret'), false);
    assert.equal(verifySecret('my-cron-secret', undefined), false);
  });
});

describe('Zod validation schemas', () => {
  it('validates board creation defaults, title bounds, themes, and unlockAt formats', () => {
    const validDefault = createBoardSchema.safeParse({
      title: '  Brindis \u0000 Familiar 2026  ',
    });
    assert.equal(validDefault.success, true);
    if (validDefault.success) {
      assert.equal(validDefault.data.title, 'Brindis  Familiar 2026');
      assert.equal(validDefault.data.theme, 'gold-night');
      assert.equal(validDefault.data.unlockAt, DEFAULT_UNLOCK_MS);
    }

    for (const theme of BOARD_THEMES) {
      const res = createBoardSchema.safeParse({ title: 'Muro', theme });
      assert.equal(res.success, true);
    }

    assert.equal(createBoardSchema.safeParse({ title: 'A' }).success, false);
    assert.equal(createBoardSchema.safeParse({ title: '   ' }).success, false);
    assert.equal(
      createBoardSchema.safeParse({ title: 'X'.repeat(MAX_TITLE_LENGTH) }).success,
      true
    );
    assert.equal(
      createBoardSchema.safeParse({ title: 'X'.repeat(MAX_TITLE_LENGTH + 1) }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({ title: 'Muro válido', theme: 'neon-pink' }).success,
      false
    );

    const validIso = createBoardSchema.safeParse({
      title: 'Muro ISO',
      unlockAt: '2026-12-31T00:00:00-04:00',
    });
    assert.equal(validIso.success, true);
    if (validIso.success) {
      assert.equal(validIso.data.unlockAt, Date.parse('2026-12-31T00:00:00-04:00'));
    }

    const validDateOnly = createBoardSchema.safeParse({
      title: 'Muro Fecha',
      unlockAt: '2027-01-01',
    });
    assert.equal(validDateOnly.success, true);

    const validNumeric = createBoardSchema.safeParse({
      title: 'Muro Numérico',
      unlockAt: Date.UTC(2026, 11, 31, 4, 0, 0),
    });
    assert.equal(validNumeric.success, true);

    const invalidUnlocks: unknown[] = [
      'not-a-date',
      '31/12/2026',
      '',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '2024-12-31T23:59:59Z',
      '2036-01-01T00:00:00Z',
      Date.UTC(2024, 5, 1),
      Date.UTC(2036, 0, 1),
    ];

    for (const badUnlock of invalidUnlocks) {
      const res = createBoardSchema.safeParse({
        title: 'Muro inválido',
        unlockAt: badUnlock,
      });
      assert.equal(
        res.success,
        false,
        `Expected unlockAt=${String(badUnlock)} to fail validation`
      );
    }
  });

  it('validates card submission limits (400-char message, 40-char sender, styles, slug)', () => {
    const okMax = createCardSchema.safeParse({
      slug: 'deseos-2026-abcde',
      senderName: 'S'.repeat(MAX_SENDER_LENGTH),
      message: 'M'.repeat(MAX_MESSAGE_LENGTH),
      style: 'aurora',
    });
    assert.equal(okMax.success, true);

    for (const style of CARD_STYLES) {
      const res = createCardSchema.safeParse({
        slug: 'deseos-2026-abcde',
        message: 'Feliz Año Nuevo',
        style,
      });
      assert.equal(res.success, true);
    }

    assert.equal(
      createCardSchema.safeParse({
        slug: 'deseos-2026-abcde',
        message: 'M'.repeat(MAX_MESSAGE_LENGTH + 1),
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'deseos-2026-abcde',
        message: '   \u0007  ',
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'deseos-2026-abcde',
        senderName: 'S'.repeat(MAX_SENDER_LENGTH + 1),
        message: 'Hola 2027',
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'deseos-2026-abcde',
        message: 'Hola 2027',
        style: 'glitter-invalid',
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'INVALID SLUG!',
        message: 'Hola 2027',
      }).success,
      false
    );

    assert.equal(patchCardSchema.safeParse({}).success, true);
    assert.equal(patchCardSchema.safeParse({ isHidden: true }).success, true);
    assert.equal(patchCardSchema.safeParse({ isHidden: false }).success, true);
    assert.equal(patchCardSchema.safeParse({ isHidden: 'true' }).success, false);
  });
});
