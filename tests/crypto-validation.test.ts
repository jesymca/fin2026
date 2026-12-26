import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import {
  DEFAULT_UNLOCK_ISO,
  DEFAULT_UNLOCK_MS,
  MAX_MESSAGE_LENGTH,
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_SENDER_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  OWNER_CODE_ALPHABET,
  OWNER_CODE_LENGTH,
  RESERVED_SLUGS,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from '@/lib/constants';
import {
  createAdminSessionToken,
  generateOwnerCode,
  generateSlug,
  hashDailyIp,
  hashOwnerCode,
  normalizeOwnerCode,
  verifyAdminSessionToken,
  verifyOwnerCode,
  verifySecret,
} from '@/lib/crypto';
import { BOARD_THEMES, CARD_STYLES } from '@/lib/types';
import {
  adminCreateBoardSchema,
  adminCreateCardSchema,
  adminLoginSchema,
  adminPurgeSchema,
  adminUpdateBoardSchema,
  adminUpdateCardSchema,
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
  it('generates 4-character non-reserved random slugs from SLUG_ALPHABET', () => {
    for (let i = 0; i < 500; i += 1) {
      const slug = generateSlug();
      assert.equal(slug.length, SLUG_LENGTH);
      assert.equal(RESERVED_SLUGS.has(slug), false);
      assert.match(slug, SLUG_REGEX);

      for (const char of slug) {
        assert.ok(
          SLUG_ALPHABET.includes(char),
          `Unexpected character ${char} in generated slug ${slug}`
        );
      }
    }
  });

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

  it('normalizes owner passwords by trimming while preserving case and internal characters', () => {
    assert.equal(normalizeOwnerCode('  MiClave-2026  '), 'MiClave-2026');
    assert.equal(normalizeOwnerCode('  navidad 2026 '), 'navidad 2026');
    assert.equal(normalizeOwnerCode('   '), '');
  });

  it('hashes and verifies case-sensitive owner passwords using constant-time comparison', () => {
    process.env.CODE_SALT = 'unit-test-salt-for-fin2026-crypto';
    const rawPassword = 'MiClaveSecreta-2026!';
    const expectedHash = hashOwnerCode(rawPassword);

    assert.match(expectedHash, /^[a-f0-9]{64}$/);
    assert.equal(verifyOwnerCode(rawPassword, expectedHash), true);
    assert.equal(verifyOwnerCode(`  ${rawPassword}  `, expectedHash), true);

    // Case-sensitive: wrong case must fail
    assert.equal(verifyOwnerCode(rawPassword.toLowerCase(), expectedHash), false);
    assert.equal(verifyOwnerCode(rawPassword.toUpperCase(), expectedHash), false);

    assert.equal(verifyOwnerCode('OtraClaveDistinta', expectedHash), false);
    assert.equal(verifyOwnerCode('', expectedHash), false);
    assert.equal(verifyOwnerCode('   ', expectedHash), false);
    assert.equal(verifyOwnerCode(rawPassword, 'short-invalid-hash'), false);
    assert.equal(verifyOwnerCode(rawPassword, ''), false);

    process.env.CODE_SALT = 'different-unit-test-salt';
    assert.equal(verifyOwnerCode(rawPassword, expectedHash), false);
  });

  it('creates and verifies HMAC-signed admin session tokens safely', () => {
    const signingKey = 'superadmin-signing-key-test-123';
    const token = createAdminSessionToken('adminuser', signingKey, 60_000);

    assert.equal(verifyAdminSessionToken(token, 'adminuser', signingKey), true);
    assert.equal(verifyAdminSessionToken(token, 'otheruser', signingKey), false);
    assert.equal(verifyAdminSessionToken(token, 'adminuser', 'wrong-key'), false);

    // Tampered payload
    const [payloadSeg, sigSeg] = token.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ u: 'otheruser', exp: Date.now() + 60_000 }),
      'utf8'
    ).toString('base64url');
    assert.equal(
      verifyAdminSessionToken(`${tamperedPayload}.${sigSeg}`, 'otheruser', signingKey),
      false
    );

    // Tampered signature
    const flippedSigChar = sigSeg[0] === 'A' ? 'B' : 'A';
    assert.equal(
      verifyAdminSessionToken(
        `${payloadSeg}.${flippedSigChar}${sigSeg.slice(1)}`,
        'adminuser',
        signingKey
      ),
      false
    );

    // Expired token
    const expiredToken = createAdminSessionToken('adminuser', signingKey, -1000);
    assert.equal(
      verifyAdminSessionToken(expiredToken, 'adminuser', signingKey),
      false
    );

    // Malformed inputs
    for (const bad of [null, undefined, '', 'nodot', 'a.b.c', 'invalid.base64']) {
      assert.equal(verifyAdminSessionToken(bad, 'adminuser', signingKey), false);
    }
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
  it('validates public createBoardSchema with ownerPassword (4..64 chars) and no unlockAt', () => {
    const valid = createBoardSchema.safeParse({
      title: '  Brindis \u0000 Familiar 2026  ',
      ownerPassword: '  navidad2026  ',
    });
    assert.equal(valid.success, true);
    if (valid.success) {
      assert.equal(valid.data.title, 'Brindis  Familiar 2026');
      assert.equal(valid.data.theme, 'gold-night');
      assert.equal(valid.data.ownerPassword, 'navidad2026');
      assert.equal('unlockAt' in valid.data, false);
    }

    for (const theme of BOARD_THEMES) {
      const res = createBoardSchema.safeParse({
        title: 'Muro',
        theme,
        ownerPassword: 'abcd',
      });
      assert.equal(res.success, true);
    }

    assert.equal(
      createBoardSchema.safeParse({ title: 'Muro válido' }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'Muro válido',
        ownerPassword: 'a'.repeat(MIN_OWNER_PASSWORD_LENGTH - 1),
      }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'Muro válido',
        ownerPassword: '   abc   ',
      }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'Muro válido',
        ownerPassword: 'p'.repeat(MAX_OWNER_PASSWORD_LENGTH),
      }).success,
      true
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'Muro válido',
        ownerPassword: 'p'.repeat(MAX_OWNER_PASSWORD_LENGTH + 1),
      }).success,
      false
    );

    assert.equal(
      createBoardSchema.safeParse({ title: 'A', ownerPassword: 'abcd' }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'X'.repeat(MAX_TITLE_LENGTH),
        ownerPassword: 'abcd',
      }).success,
      true
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'X'.repeat(MAX_TITLE_LENGTH + 1),
        ownerPassword: 'abcd',
      }).success,
      false
    );
    assert.equal(
      createBoardSchema.safeParse({
        title: 'Muro válido',
        theme: 'neon-pink',
        ownerPassword: 'abcd',
      }).success,
      false
    );
  });

  it('validates adminCreateBoardSchema, adminUpdateBoardSchema, adminCard & adminPurge schemas', () => {
    const adminDefault = adminCreateBoardSchema.safeParse({
      title: 'Muro Admin',
      ownerPassword: 'clave-admin',
      slug: '',
    });
    assert.equal(adminDefault.success, true);
    if (adminDefault.success) {
      assert.equal(adminDefault.data.slug, undefined);
      assert.equal(DEFAULT_UNLOCK_ISO, '2027-01-01T00:00:00-04:00');
      assert.equal(
        adminDefault.data.unlockAt,
        Date.parse('2027-01-01T00:00:00-04:00')
      );
      assert.equal(adminDefault.data.unlockAt, DEFAULT_UNLOCK_MS);
    }

    const adminCustom = adminCreateBoardSchema.safeParse({
      title: 'Muro Custom',
      theme: 'warm-spark',
      ownerPassword: 'clave-custom',
      slug: '  FIESTA-2026 ',
      unlockAt: '2027-01-01T00:00:00-04:00',
    });
    assert.equal(adminCustom.success, true);
    if (adminCustom.success) {
      assert.equal(adminCustom.data.slug, 'fiesta-2026');
      assert.equal(
        adminCustom.data.unlockAt,
        Date.parse('2027-01-01T00:00:00-04:00')
      );
    }

    for (const reserved of ['cafe', 'admin', 'abrir', 'apoyar']) {
      assert.equal(
        adminCreateBoardSchema.safeParse({
          title: 'Muro Reservado',
          ownerPassword: 'abcd',
          slug: reserved,
        }).success,
        false
      );
    }

    assert.equal(
      adminCreateBoardSchema.safeParse({
        title: 'Slug Corto',
        ownerPassword: 'abcd',
        slug: 'abc',
      }).success,
      false
    );

    const invalidUnlocks: unknown[] = [
      'not-a-date',
      '31/12/2026',
      '',
      Number.NaN,
      Number.POSITIVE_INFINITY,
      '2024-12-31T23:59:59Z',
      '2036-01-01T00:00:00Z',
    ];
    for (const badUnlock of invalidUnlocks) {
      assert.equal(
        adminCreateBoardSchema.safeParse({
          title: 'Muro inválido',
          ownerPassword: 'abcd',
          unlockAt: badUnlock,
        }).success,
        false
      );
    }

    assert.equal(
      adminUpdateBoardSchema.safeParse({
        title: 'Nuevo Título',
        slug: 'nuevo-slug',
        theme: 'minimal-white',
        unlockAt: Date.UTC(2026, 11, 31, 4, 0, 0),
        expiresAt: Date.UTC(2027, 0, 30, 4, 0, 0),
        ownerPassword: 'NuevaClave123',
      }).success,
      true
    );
    assert.equal(
      adminUpdateBoardSchema.safeParse({ slug: 'admin' }).success,
      false
    );

    assert.equal(
      adminLoginSchema.safeParse({ username: 'admin', password: 'secret' }).success,
      true
    );
    assert.equal(
      adminLoginSchema.safeParse({ username: ' ', password: 'secret' }).success,
      false
    );

    assert.equal(
      adminCreateCardSchema.safeParse({
        boardId: 'board-123',
        message: 'Hola admin',
        isHidden: true,
      }).success,
      true
    );
    assert.equal(
      adminUpdateCardSchema.safeParse({ senderName: null, isHidden: false }).success,
      true
    );

    for (const mode of ['expired', 'rate_limits', 'all'] as const) {
      assert.equal(adminPurgeSchema.safeParse({ mode }).success, true);
    }
    assert.equal(adminPurgeSchema.safeParse({ mode: 'invalid' }).success, false);
  });

  it('validates card submission limits (400-char message, 40-char sender, styles, 4+ char slug)', () => {
    const okMax = createCardSchema.safeParse({
      slug: 'ab23',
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
        slug: 'ab23',
        message: 'M'.repeat(MAX_MESSAGE_LENGTH + 1),
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'ab23',
        message: '   \u0007  ',
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'ab23',
        senderName: 'S'.repeat(MAX_SENDER_LENGTH + 1),
        message: 'Hola 2027',
      }).success,
      false
    );

    assert.equal(
      createCardSchema.safeParse({
        slug: 'ab23',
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
