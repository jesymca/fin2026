import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import {
  GET as listBoardsHandler,
  POST as createBoardHandler,
} from '@/app/api/boards/route';
import { GET as getBoardHandler } from '@/app/api/boards/[slug]/route';
import { PATCH as patchCardHandler } from '@/app/api/cards/[id]/route';
import { POST as createCardHandler } from '@/app/api/cards/route';
import {
  GET as cleanupGetHandler,
  POST as cleanupPostHandler,
} from '@/app/api/cron/cleanup/route';
import {
  cleanupExpiredBoards,
  createBoard,
  createCard,
  getBoardDetail,
} from '@/lib/boards';
import {
  ANONYMOUS_SENDER_LABEL,
  BOARD_RETENTION_MS,
  DEFAULT_UNLOCK_MS,
  MAX_MESSAGE_LENGTH,
  RESERVED_SLUGS,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from '@/lib/constants';
import { hashOwnerCode } from '@/lib/crypto';
import { getReadyDbClient, resetDbClientForTests } from '@/lib/db';
import { DAILY_CARD_LIMIT } from '@/lib/rate-limit';
import type {
  BoardDetailResponse,
  CreateBoardResponse,
  CreateCardResponse,
  PatchCardResponse,
} from '@/lib/types';

const ORIGINAL_ENV = {
  TURSO_TEST_DB_URL: process.env.TURSO_TEST_DB_URL,
  CODE_SALT: process.env.CODE_SALT,
  CRON_SECRET: process.env.CRON_SECRET,
  APP_BASE_URL: process.env.APP_BASE_URL,
};

let tempDir = '';
const TEST_CRON_SECRET = 'test-cron-secret-fin2026-999';

function buildJsonRequest(
  url: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>
): NextRequest {
  return new NextRequest(url, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...headers,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

before(async () => {
  resetDbClientForTests();
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin2026-api-test-'));
  const dbPath = path.join(tempDir, 'test.db');
  process.env.TURSO_TEST_DB_URL = `file:${dbPath}`;
  process.env.CODE_SALT = 'integration-test-salt-fin2026';
  process.env.CRON_SECRET = TEST_CRON_SECRET;
  process.env.APP_BASE_URL = 'https://fin2026.example.test';
  await getReadyDbClient();
});

after(() => {
  resetDbClientForTests();
  if (tempDir && fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }

  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe('API & Capsule End-to-End Flow', () => {
  it('enforces user-chosen password, 4-char root slug, card validation/rate-limits, time-lock privacy, owner moderation, unlock reveal, and cron cleanup', async () => {
    const ownerPassword = 'MiClaveSecreta2026';

    // ------------------------------------------------------------------
    // a) Board creation -> 4-char slug, root publicUrl, DEFAULT_UNLOCK_MS, no secrets leaked
    // ------------------------------------------------------------------
    const createBoardRes = await createBoardHandler(
      buildJsonRequest('http://localhost:3000/api/boards', 'POST', {
        title: 'Cápsula Secreta de Prueba 2026',
        theme: 'midnight-blue',
        ownerPassword,
      })
    );
    assert.equal(createBoardRes.status, 201);
    const boardRawJson = await createBoardRes.text();
    assert.equal(boardRawJson.includes('owner_hash'), false);
    assert.equal(boardRawJson.includes('ownerHash'), false);
    assert.equal(boardRawJson.includes('ownerPassword'), false);
    assert.equal(boardRawJson.includes('ownerCode'), false);
    assert.equal(boardRawJson.includes(ownerPassword), false);

    const createdBoard = JSON.parse(boardRawJson) as CreateBoardResponse;
    assert.equal(createdBoard.slug.length, SLUG_LENGTH);
    assert.equal(RESERVED_SLUGS.has(createdBoard.slug), false);
    for (const ch of createdBoard.slug) {
      assert.ok(SLUG_ALPHABET.includes(ch));
    }

    assert.equal(
      createdBoard.publicUrl,
      `https://fin2026.example.test/${createdBoard.slug}`
    );
    assert.equal(createdBoard.publicUrl.includes('/m/'), false);
    assert.equal(createdBoard.unlockAt, DEFAULT_UNLOCK_MS);
    assert.equal(createdBoard.expiresAt, DEFAULT_UNLOCK_MS + BOARD_RETENTION_MS);

    // Verify DB stores salted hash, never plaintext ownerPassword
    const db = await getReadyDbClient();
    const storedBoard = await db.execute({
      sql: 'SELECT id, owner_hash FROM boards WHERE slug = ?',
      args: [createdBoard.slug],
    });
    assert.equal(storedBoard.rows.length, 1);
    const storedOwnerHash = String(storedBoard.rows[0].owner_hash);
    assert.notEqual(storedOwnerHash, ownerPassword);
    assert.equal(storedOwnerHash, hashOwnerCode(ownerPassword));

    // ------------------------------------------------------------------
    // b) Card submission: named, anonymous, honeypot, 400-char limit, daily IP rate limit
    // ------------------------------------------------------------------
    const secretMessage1 = 'DESEO_SECRETO_UNO_NO_FILTRAR_ANTES_DE_MEDIANOCHE';
    const secretMessage2 = 'DESEO_SECRETO_DOS_SOLO_PARA_2027';

    const card1Res = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: createdBoard.slug,
          senderName: 'Elena',
          message: secretMessage1,
          style: 'classic',
        },
        { 'x-forwarded-for': '203.0.113.10' }
      )
    );
    assert.equal(card1Res.status, 201);
    const card1Payload = (await card1Res.json()) as CreateCardResponse;
    assert.equal(card1Payload.ok, true);
    assert.equal(card1Payload.card.senderName, 'Elena');
    assert.equal('message' in card1Payload.card, false);

    const card2Res = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: createdBoard.slug,
          senderName: '   ',
          message: secretMessage2,
          style: 'aurora',
        },
        { 'x-forwarded-for': '203.0.113.11' }
      )
    );
    assert.equal(card2Res.status, 201);
    const card2Payload = (await card2Res.json()) as CreateCardResponse;
    assert.equal(card2Payload.ok, true);
    assert.equal(card2Payload.card.senderName, ANONYMOUS_SENDER_LABEL);

    // Owner cannot leave a card to themselves
    const selfCardRes = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: createdBoard.slug,
          senderName: 'Yo mismo',
          message: 'Auto mensaje bloqueado',
          style: 'classic',
        },
        {
          'x-forwarded-for': '203.0.113.19',
          'x-owner-code': ownerPassword,
        }
      )
    );
    assert.equal(selfCardRes.status, 403);

    // Honeypot check
    const spamRes = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: createdBoard.slug,
          senderName: 'Spammer',
          message: 'Buy crypto now',
          style: 'spark',
          website: 'http://spam',
        },
        { 'x-forwarded-for': '203.0.113.12' }
      )
    );
    assert.equal(spamRes.status, 400);

    // >400 chars rejected
    const tooLongRes = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: createdBoard.slug,
          message: 'A'.repeat(MAX_MESSAGE_LENGTH + 1),
          style: 'pine',
        },
        { 'x-forwarded-for': '203.0.113.13' }
      )
    );
    assert.equal(tooLongRes.status, 400);

    // Daily IP hash rate limit test on a dedicated board
    const rateLimitBoardRes = await createBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/boards',
        'POST',
        {
          title: 'Mural Límite Diario',
          theme: 'warm-spark',
          ownerPassword: 'ClaveRateLimit2026',
        },
        { 'x-forwarded-for': '198.51.100.77' }
      )
    );
    assert.equal(rateLimitBoardRes.status, 201);
    const rateLimitBoard = (await rateLimitBoardRes.json()) as CreateBoardResponse;

    const burstIp = '198.51.100.50';
    for (let i = 0; i < DAILY_CARD_LIMIT; i += 1) {
      const okRes = await createCardHandler(
        buildJsonRequest(
          'http://localhost:3000/api/cards',
          'POST',
          {
            slug: rateLimitBoard.slug,
            message: `Mensaje permitido #${i + 1}`,
            style: 'classic',
          },
          { 'x-forwarded-for': burstIp }
        )
      );
      assert.equal(okRes.status, 201);
    }

    const blockedRes = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: rateLimitBoard.slug,
          message: 'Mensaje 31 debe ser bloqueado',
          style: 'classic',
        },
        { 'x-forwarded-for': burstIp }
      )
    );
    assert.equal(blockedRes.status, 429);

    // Another IP is unaffected
    const otherIpRes = await createCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/cards',
        'POST',
        {
          slug: rateLimitBoard.slug,
          message: 'Mensaje desde otra IP',
          style: 'snow',
        },
        { 'x-forwarded-for': '198.51.100.51' }
      )
    );
    assert.equal(otherIpRes.status, 201);

    // ------------------------------------------------------------------
    // c) Locked board BEFORE unlock_at: public & wrong-case password MUST NOT leak message
    // ------------------------------------------------------------------
    for (const headers of [
      undefined,
      { 'x-owner-code': 'WRONGCODE1' },
      { 'x-owner-code': ownerPassword.toLowerCase() }, // case-sensitive check
    ]) {
      const publicBeforeRes = await getBoardHandler(
        new NextRequest(
          `http://localhost:3000/api/boards/${createdBoard.slug}`,
          { method: 'GET', headers }
        ),
        { params: Promise.resolve({ slug: createdBoard.slug }) }
      );
      assert.equal(publicBeforeRes.status, 200);
      const rawJson = await publicBeforeRes.text();

      assert.equal(rawJson.includes(secretMessage1), false);
      assert.equal(rawJson.includes(secretMessage2), false);
      assert.equal(rawJson.includes('owner_hash'), false);

      const detail = JSON.parse(rawJson) as BoardDetailResponse;
      assert.equal(detail.isUnlocked, false);
      assert.equal(detail.isOwner, false);
      assert.equal(detail.cardCount, 2);
      assert.equal(detail.cards.length, 2);
      for (const card of detail.cards) {
        assert.equal('message' in card, false);
        assert.equal(card.message, undefined);
      }
    }

    // Also confirm deterministic pre-unlock via nowOverride
    const timeTravelLocked = await getBoardDetail(
      createdBoard.slug,
      undefined,
      DEFAULT_UNLOCK_MS - 60_000
    );
    assert.ok(timeTravelLocked);
    assert.equal(timeTravelLocked.isUnlocked, false);
    assert.equal(timeTravelLocked.isOwner, false);
    for (const card of timeTravelLocked.cards) {
      assert.equal('message' in card, false);
    }

    // ------------------------------------------------------------------
    // d) Owner access BEFORE unlock_at: authenticated for moderation,
    //    but messages stay strictly sealed until Dec 31 00:00
    // ------------------------------------------------------------------
    const ownerBeforeRes = await getBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/boards/${createdBoard.slug}`,
        {
          method: 'GET',
          headers: { 'x-owner-code': `  ${ownerPassword}  ` },
        }
      ),
      { params: Promise.resolve({ slug: createdBoard.slug }) }
    );
    assert.equal(ownerBeforeRes.status, 200);
    const ownerBeforeRaw = await ownerBeforeRes.text();
    assert.equal(ownerBeforeRaw.includes(secretMessage1), false);
    assert.equal(ownerBeforeRaw.includes(secretMessage2), false);

    const ownerBefore = JSON.parse(ownerBeforeRaw) as BoardDetailResponse;
    assert.equal(ownerBefore.isOwner, true);
    assert.equal(ownerBefore.isUnlocked, false);
    assert.equal(ownerBefore.cardCount, 2);
    for (const card of ownerBefore.cards) {
      assert.equal('message' in card, false);
      assert.equal(card.message, undefined);
      assert.equal(card.isHidden, false);
    }

    // ------------------------------------------------------------------
    // e) PATCH /api/cards/[id] authorization (case-sensitive) + hiding cards
    // ------------------------------------------------------------------
    const patchNoCode = await patchCardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/cards/${card1Payload.card.id}`,
        'PATCH',
        { isHidden: true }
      ),
      { params: Promise.resolve({ id: card1Payload.card.id }) }
    );
    assert.equal(patchNoCode.status, 401);

    const patchWrongCase = await patchCardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/cards/${card1Payload.card.id}`,
        'PATCH',
        { isHidden: true },
        { 'x-owner-code': ownerPassword.toLowerCase() }
      ),
      { params: Promise.resolve({ id: card1Payload.card.id }) }
    );
    assert.equal(patchWrongCase.status, 401);

    const patchHideRes = await patchCardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/cards/${card1Payload.card.id}`,
        'PATCH',
        { isHidden: true },
        { 'x-owner-code': ownerPassword }
      ),
      { params: Promise.resolve({ id: card1Payload.card.id }) }
    );
    assert.equal(patchHideRes.status, 200);
    const patchHideJson = (await patchHideRes.json()) as PatchCardResponse;
    assert.deepEqual(patchHideJson, {
      ok: true,
      id: card1Payload.card.id,
      isHidden: true,
    });

    // Verify public GET before unlock_at no longer includes hidden card
    const publicAfterHideBeforeUnlockRes = await getBoardHandler(
      new NextRequest(`http://localhost:3000/api/boards/${createdBoard.slug}`),
      { params: Promise.resolve({ slug: createdBoard.slug }) }
    );
    assert.equal(publicAfterHideBeforeUnlockRes.status, 200);
    const publicAfterHideBeforeUnlock =
      (await publicAfterHideBeforeUnlockRes.json()) as BoardDetailResponse;
    assert.equal(publicAfterHideBeforeUnlock.cardCount, 1);
    assert.equal(publicAfterHideBeforeUnlock.cards.length, 1);
    assert.equal(publicAfterHideBeforeUnlock.cards[0].id, card2Payload.card.id);
    assert.equal('message' in publicAfterHideBeforeUnlock.cards[0], false);

    // Owner still sees hidden card metadata with isHidden: true, message remains sealed before unlock_at
    const ownerAfterHideRes = await getBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/boards/${createdBoard.slug}`,
        { headers: { 'x-owner-code': ownerPassword } }
      ),
      { params: Promise.resolve({ slug: createdBoard.slug }) }
    );
    assert.equal(ownerAfterHideRes.status, 200);
    const ownerAfterHideRaw = await ownerAfterHideRes.text();
    assert.equal(ownerAfterHideRaw.includes(secretMessage1), false);
    assert.equal(ownerAfterHideRaw.includes(secretMessage2), false);

    const ownerAfterHide = JSON.parse(ownerAfterHideRaw) as BoardDetailResponse;
    assert.equal(ownerAfterHide.cardCount, 2);
    const hiddenCardForOwner = ownerAfterHide.cards.find(
      (c) => c.id === card1Payload.card.id
    );
    assert.equal(hiddenCardForOwner?.isHidden, true);
    assert.equal(hiddenCardForOwner?.message, undefined);

    // ------------------------------------------------------------------
    // f) AFTER unlock_at: public visitors STILL cannot read messages;
    //    ONLY the authenticated owner can read messages (both time-travel & HTTP)
    // ------------------------------------------------------------------
    const afterUnlockPublic = await getBoardDetail(
      createdBoard.slug,
      undefined,
      DEFAULT_UNLOCK_MS + 60_000
    );
    assert.ok(afterUnlockPublic);
    assert.equal(afterUnlockPublic.isUnlocked, true);
    assert.equal(afterUnlockPublic.isOwner, false);
    assert.equal(afterUnlockPublic.cardCount, 1);
    assert.equal(afterUnlockPublic.cards.length, 1);
    assert.equal(afterUnlockPublic.cards[0].id, card2Payload.card.id);
    assert.equal('message' in afterUnlockPublic.cards[0], false);
    assert.equal(afterUnlockPublic.cards[0].message, undefined);
    assert.equal(
      JSON.stringify(afterUnlockPublic).includes(secretMessage1),
      false
    );
    assert.equal(
      JSON.stringify(afterUnlockPublic).includes(secretMessage2),
      false
    );

    const afterUnlockOwner = await getBoardDetail(
      createdBoard.slug,
      ownerPassword,
      DEFAULT_UNLOCK_MS + 60_000
    );
    assert.ok(afterUnlockOwner);
    assert.equal(afterUnlockOwner.isUnlocked, true);
    assert.equal(afterUnlockOwner.isOwner, true);
    assert.equal(afterUnlockOwner.cardCount, 2);
    const unlockedOwnerMessages = new Map(
      afterUnlockOwner.cards.map((c) => [c.id, c])
    );
    assert.equal(
      unlockedOwnerMessages.get(card1Payload.card.id)?.message,
      secretMessage1
    );
    assert.equal(
      unlockedOwnerMessages.get(card1Payload.card.id)?.isHidden,
      true
    );
    assert.equal(
      unlockedOwnerMessages.get(card2Payload.card.id)?.message,
      secretMessage2
    );
    assert.equal(
      unlockedOwnerMessages.get(card2Payload.card.id)?.isHidden,
      false
    );

    // Past expires_at -> getBoardDetail returns null
    const expiredDetail = await getBoardDetail(
      createdBoard.slug,
      ownerPassword,
      createdBoard.expiresAt + 1
    );
    assert.equal(expiredDetail, null);

    // Also verify unlocked board directly through HTTP GET /api/boards/[slug]
    const pastUnlockWithinGrace = Date.now() - 60_000;
    const unlockedBoardPassword = 'ClaveUnlocked2026';
    const unlockedHttpBoard = await createBoard(
      {
        title: 'Mural Ya Desbloqueado',
        theme: 'minimal-white',
        ownerPassword: unlockedBoardPassword,
        unlockAt: pastUnlockWithinGrace,
      },
      'https://fin2026.example.test'
    );

    const uCardVisibleRes = await createCardHandler(
      buildJsonRequest('http://localhost:3000/api/cards', 'POST', {
        slug: unlockedHttpBoard.slug,
        senderName: 'Carlos',
        message: 'Mensaje privado solo para el dueño tras apertura',
        style: 'crimson',
      })
    );
    const uCardHiddenRes = await createCardHandler(
      buildJsonRequest('http://localhost:3000/api/cards', 'POST', {
        slug: unlockedHttpBoard.slug,
        senderName: 'Troll',
        message: 'Mensaje moderado oculto',
        style: 'spark',
      })
    );
    const uCardVisible = (await uCardVisibleRes.json()) as CreateCardResponse;
    const uCardHidden = (await uCardHiddenRes.json()) as CreateCardResponse;

    const hideUnlockedRes = await patchCardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/cards/${uCardHidden.card.id}`,
        'PATCH',
        { isHidden: true },
        { 'x-owner-code': unlockedBoardPassword }
      ),
      { params: Promise.resolve({ id: uCardHidden.card.id }) }
    );
    assert.equal(hideUnlockedRes.status, 200);

    // Public visitor after unlock_at STILL cannot read messages
    const unlockedPublicGetRes = await getBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/boards/${unlockedHttpBoard.slug}`
      ),
      { params: Promise.resolve({ slug: unlockedHttpBoard.slug }) }
    );
    assert.equal(unlockedPublicGetRes.status, 200);
    const unlockedPublicGetRaw = await unlockedPublicGetRes.text();
    assert.equal(
      unlockedPublicGetRaw.includes(
        'Mensaje privado solo para el dueño tras apertura'
      ),
      false
    );
    assert.equal(
      unlockedPublicGetRaw.includes('Mensaje moderado oculto'),
      false
    );
    const unlockedPublicGet = JSON.parse(
      unlockedPublicGetRaw
    ) as BoardDetailResponse;
    assert.equal(unlockedPublicGet.isUnlocked, true);
    assert.equal(unlockedPublicGet.isOwner, false);
    assert.equal(unlockedPublicGet.cardCount, 1);
    assert.equal(unlockedPublicGet.cards[0].id, uCardVisible.card.id);
    assert.equal('message' in unlockedPublicGet.cards[0], false);

    // Authenticated owner after unlock_at reads all messages
    const unlockedOwnerGetRes = await getBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/boards/${unlockedHttpBoard.slug}`,
        { headers: { 'x-owner-code': unlockedBoardPassword } }
      ),
      { params: Promise.resolve({ slug: unlockedHttpBoard.slug }) }
    );
    assert.equal(unlockedOwnerGetRes.status, 200);
    const unlockedOwnerGet =
      (await unlockedOwnerGetRes.json()) as BoardDetailResponse;
    assert.equal(unlockedOwnerGet.isUnlocked, true);
    assert.equal(unlockedOwnerGet.isOwner, true);
    assert.equal(unlockedOwnerGet.cardCount, 2);
    const httpOwnerCardMap = new Map(
      unlockedOwnerGet.cards.map((c) => [c.id, c])
    );
    assert.equal(
      httpOwnerCardMap.get(uCardVisible.card.id)?.message,
      'Mensaje privado solo para el dueño tras apertura'
    );
    assert.equal(
      httpOwnerCardMap.get(uCardHidden.card.id)?.message,
      'Mensaje moderado oculto'
    );
    assert.equal(httpOwnerCardMap.get(uCardHidden.card.id)?.isHidden, true);

    // ------------------------------------------------------------------
    // g) Cron cleanup (GET & POST): secret validation + expired cascade
    // ------------------------------------------------------------------
    delete process.env.CRON_SECRET;
    const missingConfigRes = await cleanupPostHandler(
      new NextRequest('http://localhost:3000/api/cron/cleanup', {
        method: 'POST',
      })
    );
    assert.equal(missingConfigRes.status, 500);

    process.env.CRON_SECRET = TEST_CRON_SECRET;

    const unauthorizedRequests = [
      cleanupGetHandler(
        new NextRequest('http://localhost:3000/api/cron/cleanup', {
          method: 'GET',
        })
      ),
      cleanupPostHandler(
        new NextRequest('http://localhost:3000/api/cron/cleanup', {
          method: 'POST',
        })
      ),
      cleanupGetHandler(
        new NextRequest('http://localhost:3000/api/cron/cleanup', {
          method: 'GET',
          headers: { authorization: 'Bearer wrong-secret' },
        })
      ),
      cleanupPostHandler(
        new NextRequest('http://localhost:3000/api/cron/cleanup', {
          method: 'POST',
          headers: { 'x-cron-secret': 'wrong-secret' },
        })
      ),
    ];

    for (const reqPromise of unauthorizedRequests) {
      const res = await reqPromise;
      assert.equal(res.status, 401);
    }

    // Create expired board #1 + card + expired rate limit using time-travel
    const fortyDaysAgo = Date.now() - 40 * 24 * 60 * 60 * 1000;
    const thirtyFiveDaysAgo = Date.now() - 35 * 24 * 60 * 60 * 1000;
    const expiredBoard1 = await createBoard(
      {
        title: 'Mural Expirado Uno',
        theme: 'gold-night',
        ownerPassword: 'ClaveExpirada1',
        unlockAt: thirtyFiveDaysAgo,
      },
      'https://fin2026.example.test',
      { nowOverride: fortyDaysAgo }
    );
    const expiredCard1 = await createCard(
      {
        slug: expiredBoard1.slug,
        senderName: 'Pasado',
        message: 'Esto debe purgarse',
        style: 'classic',
      },
      '198.51.100.88',
      fortyDaysAgo + 1000
    );
    assert.equal(expiredCard1.ok, true);

    const expiredBoard1Row = await db.execute({
      sql: 'SELECT id FROM boards WHERE slug = ?',
      args: [expiredBoard1.slug],
    });
    const expiredBoard1Id = String(expiredBoard1Row.rows[0].id);

    // GET /api/cron/cleanup with Bearer CRON_SECRET
    const cleanupGetRes = await cleanupGetHandler(
      new NextRequest('http://localhost:3000/api/cron/cleanup', {
        method: 'GET',
        headers: { authorization: `Bearer ${TEST_CRON_SECRET}` },
      })
    );
    assert.equal(cleanupGetRes.status, 200);
    const cleanupGetJson = (await cleanupGetRes.json()) as {
      ok: boolean;
      deletedBoards: number;
      deletedCards: number;
      deletedRateLimits: number;
    };
    assert.equal(cleanupGetJson.ok, true);
    assert.equal(cleanupGetJson.deletedBoards, 1);
    assert.equal(cleanupGetJson.deletedCards, 1);
    assert.ok(cleanupGetJson.deletedRateLimits >= 1);

    const remainingExpiredBoard1 = await db.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM boards WHERE id = ?',
      args: [expiredBoard1Id],
    });
    const remainingExpiredCards1 = await db.execute({
      sql: 'SELECT COUNT(*) AS cnt FROM cards WHERE board_id = ?',
      args: [expiredBoard1Id],
    });
    assert.equal(Number(remainingExpiredBoard1.rows[0].cnt), 0);
    assert.equal(Number(remainingExpiredCards1.rows[0].cnt), 0);

    // Active boards remain intact
    const activeStillThere = await getBoardDetail(
      createdBoard.slug,
      ownerPassword
    );
    assert.ok(activeStillThere);
    assert.equal(activeStillThere.cardCount, 2);

    // Create expired board #2 + card and test POST /api/cron/cleanup with x-cron-secret
    const expiredBoard2 = await createBoard(
      {
        title: 'Mural Expirado Dos',
        theme: 'gold-night',
        ownerPassword: 'ClaveExpirada2',
        unlockAt: thirtyFiveDaysAgo,
      },
      'https://fin2026.example.test',
      { nowOverride: fortyDaysAgo }
    );
    await createCard(
      {
        slug: expiredBoard2.slug,
        message: 'Otra tarjeta expirada',
        style: 'pine',
      },
      '198.51.100.89',
      fortyDaysAgo + 2000
    );

    const cleanupPostRes = await cleanupPostHandler(
      new NextRequest('http://localhost:3000/api/cron/cleanup', {
        method: 'POST',
        headers: { 'x-cron-secret': TEST_CRON_SECRET },
      })
    );
    assert.equal(cleanupPostRes.status, 200);
    const cleanupPostJson = (await cleanupPostRes.json()) as {
      ok: boolean;
      deletedBoards: number;
      deletedCards: number;
      deletedRateLimits: number;
    };
    assert.equal(cleanupPostJson.ok, true);
    assert.equal(cleanupPostJson.deletedBoards, 1);
    assert.equal(cleanupPostJson.deletedCards, 1);

    // Public directory GET /api/boards lists active boards newest -> oldest without leaking secrets or hidden card counts
    const listRes = await listBoardsHandler();
    assert.equal(listRes.status, 200);
    const listRaw = await listRes.text();
    assert.equal(listRaw.includes('owner_hash'), false);
    assert.equal(listRaw.includes(secretMessage1), false);
    assert.equal(listRaw.includes(secretMessage2), false);
    const listPayload = JSON.parse(listRaw) as {
      boards: Array<{ slug: string; cardCount: number; createdAt: number }>;
    };
    assert.ok(listPayload.boards.length >= 3);
    for (let i = 1; i < listPayload.boards.length; i += 1) {
      assert.ok(
        listPayload.boards[i - 1].createdAt >= listPayload.boards[i].createdAt
      );
    }
    const createdInList = listPayload.boards.find(
      (b) => b.slug === createdBoard.slug
    );
    assert.equal(createdInList?.cardCount, 1); // 1 visible, 1 hidden

    // Direct cleanupExpiredBoards(futureNow) purges future-expired active boards
    const futurePurge = await cleanupExpiredBoards(createdBoard.expiresAt + 1000);
    assert.ok(futurePurge.deletedBoards >= 3);
    assert.ok(futurePurge.deletedCards >= 1);
  });
});
