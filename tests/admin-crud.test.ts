import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import {
  DELETE as adminDeleteBoardHandler,
  GET as adminGetBoardHandler,
  PATCH as adminPatchBoardHandler,
} from '@/app/api/admin/boards/[id]/route';
import { POST as adminCreateBoardHandler } from '@/app/api/admin/boards/route';
import {
  DELETE as adminDeleteCardHandler,
  PATCH as adminPatchCardHandler,
} from '@/app/api/admin/cards/[id]/route';
import { POST as adminCreateCardHandler } from '@/app/api/admin/cards/route';
import { POST as adminLoginHandler } from '@/app/api/admin/login/route';
import { POST as adminLogoutHandler } from '@/app/api/admin/logout/route';
import {
  GET as adminModerationGetHandler,
  POST as adminModerationPostHandler,
} from '@/app/api/admin/moderation/route';
import { GET as adminOverviewHandler } from '@/app/api/admin/overview/route';
import { POST as adminPurgeHandler } from '@/app/api/admin/purge/route';
import { GET as adminSessionHandler } from '@/app/api/admin/session/route';
import { GET as getPublicBoardHandler } from '@/app/api/boards/[slug]/route';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-auth';
import {
  ANONYMOUS_SENDER_LABEL,
  RESERVED_SLUGS,
  SLUG_ALPHABET,
  SLUG_LENGTH,
} from '@/lib/constants';
import { getReadyDbClient, resetDbClientForTests } from '@/lib/db';
import { checkCardRateLimit } from '@/lib/rate-limit';
import type {
  AdminBoardDetail,
  AdminBoardSummary,
  AdminCardItem,
  AdminOverviewResponse,
  AdminPurgeResponse,
  BoardDetailResponse,
  CreateBoardResponse,
} from '@/lib/types';

const ORIGINAL_ENV = {
  TURSO_TEST_DB_URL: process.env.TURSO_TEST_DB_URL,
  CODE_SALT: process.env.CODE_SALT,
  APP_BASE_URL: process.env.APP_BASE_URL,
  USERSUPERADMIN: process.env.USERSUPERADMIN,
  CLAVESUPERADMIN: process.env.CLAVESUPERADMIN,
};

let tempDir = '';
const TEST_ADMIN_USER = 'testsuperadmin';
const TEST_ADMIN_PASS = 'TestSuperClave!2026';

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
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin2026-admin-test-'));
  const dbPath = path.join(tempDir, 'admin-test.db');
  process.env.TURSO_TEST_DB_URL = `file:${dbPath}`;
  process.env.CODE_SALT = 'admin-crud-test-salt-fin2026';
  process.env.APP_BASE_URL = 'https://fin2026.example.test';
  delete process.env.USERSUPERADMIN;
  delete process.env.CLAVESUPERADMIN;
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

describe('Superadmin (/api/admin/*) Auth & Full CRUD', () => {
  it('handles unconfigured state, enforces HttpOnly session auth, executes full board/card CRUD, purges data, and logs out', async () => {
    // ------------------------------------------------------------------
    // 1. Unconfigured USERSUPERADMIN / CLAVESUPERADMIN
    // ------------------------------------------------------------------
    const unconfSessionRes = await adminSessionHandler(
      new NextRequest('http://localhost:3000/api/admin/session')
    );
    assert.equal(unconfSessionRes.status, 200);
    assert.deepEqual(await unconfSessionRes.json(), {
      authenticated: false,
      configured: false,
    });

    const unconfLoginRes = await adminLoginHandler(
      buildJsonRequest('http://localhost:3000/api/admin/login', 'POST', {
        username: TEST_ADMIN_USER,
        password: TEST_ADMIN_PASS,
      })
    );
    assert.equal(unconfLoginRes.status, 500);

    const unconfOverviewRes = await adminOverviewHandler(
      new NextRequest('http://localhost:3000/api/admin/overview')
    );
    assert.equal(unconfOverviewRes.status, 500);

    // ------------------------------------------------------------------
    // 2. Configure superadmin env & reject unauthenticated / invalid attempts
    // ------------------------------------------------------------------
    process.env.USERSUPERADMIN = TEST_ADMIN_USER;
    process.env.CLAVESUPERADMIN = TEST_ADMIN_PASS;

    const confSessionRes = await adminSessionHandler(
      new NextRequest('http://localhost:3000/api/admin/session')
    );
    assert.equal(confSessionRes.status, 200);
    assert.deepEqual(await confSessionRes.json(), {
      authenticated: false,
      configured: true,
    });

    const badPassLoginRes = await adminLoginHandler(
      buildJsonRequest('http://localhost:3000/api/admin/login', 'POST', {
        username: TEST_ADMIN_USER,
        password: 'wrong-password',
      })
    );
    assert.equal(badPassLoginRes.status, 401);

    const badUserLoginRes = await adminLoginHandler(
      buildJsonRequest('http://localhost:3000/api/admin/login', 'POST', {
        username: 'wrong-user',
        password: TEST_ADMIN_PASS,
      })
    );
    assert.equal(badUserLoginRes.status, 401);

    // All protected endpoints reject missing/forged cookies with 401
    const forgedHeaders = {
      cookie: `${ADMIN_SESSION_COOKIE}=forged.tokenvalue`,
    };
    const protectedChecks = [
      adminOverviewHandler(
        new NextRequest('http://localhost:3000/api/admin/overview')
      ),
      adminOverviewHandler(
        new NextRequest('http://localhost:3000/api/admin/overview', {
          headers: forgedHeaders,
        })
      ),
      adminCreateBoardHandler(
        buildJsonRequest('http://localhost:3000/api/admin/boards', 'POST', {
          title: 'Sin sesión',
          ownerPassword: 'abcd',
        })
      ),
      adminGetBoardHandler(
        new NextRequest('http://localhost:3000/api/admin/boards/fake-id'),
        { params: Promise.resolve({ id: 'fake-id' }) }
      ),
      adminPatchBoardHandler(
        buildJsonRequest(
          'http://localhost:3000/api/admin/boards/fake-id',
          'PATCH',
          { title: 'Edit' }
        ),
        { params: Promise.resolve({ id: 'fake-id' }) }
      ),
      adminDeleteBoardHandler(
        new NextRequest('http://localhost:3000/api/admin/boards/fake-id', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'fake-id' }) }
      ),
      adminCreateCardHandler(
        buildJsonRequest('http://localhost:3000/api/admin/cards', 'POST', {
          boardId: 'fake-id',
          message: 'Hola',
        })
      ),
      adminPatchCardHandler(
        buildJsonRequest(
          'http://localhost:3000/api/admin/cards/fake-id',
          'PATCH',
          { isHidden: true }
        ),
        { params: Promise.resolve({ id: 'fake-id' }) }
      ),
      adminDeleteCardHandler(
        new NextRequest('http://localhost:3000/api/admin/cards/fake-id', {
          method: 'DELETE',
        }),
        { params: Promise.resolve({ id: 'fake-id' }) }
      ),
      adminPurgeHandler(
        buildJsonRequest('http://localhost:3000/api/admin/purge', 'POST', {
          mode: 'expired',
        })
      ),
      adminModerationGetHandler(
        new NextRequest('http://localhost:3000/api/admin/moderation')
      ),
      adminModerationPostHandler(
        buildJsonRequest('http://localhost:3000/api/admin/moderation', 'POST', {
          action: 'enable_all_filters',
        })
      ),
    ];

    for (const resPromise of protectedChecks) {
      const res = await resPromise;
      assert.equal(res.status, 401);
    }

    // ------------------------------------------------------------------
    // 3. Valid login sets HttpOnly cookie & authenticates session
    // ------------------------------------------------------------------
    const loginRes = await adminLoginHandler(
      buildJsonRequest('http://localhost:3000/api/admin/login', 'POST', {
        username: TEST_ADMIN_USER,
        password: TEST_ADMIN_PASS,
      })
    );
    assert.equal(loginRes.status, 200);
    assert.deepEqual(await loginRes.json(), {
      ok: true,
      username: TEST_ADMIN_USER,
    });

    const setCookieHeader = loginRes.headers.get('set-cookie') ?? '';
    assert.ok(setCookieHeader.includes(`${ADMIN_SESSION_COOKIE}=`));
    assert.ok(/httponly/i.test(setCookieHeader));

    const sessionCookie = loginRes.cookies.get(ADMIN_SESSION_COOKIE)?.value;
    assert.ok(sessionCookie && sessionCookie.includes('.'));

    const authHeaders = {
      cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookie}`,
    };

    const authedSessionRes = await adminSessionHandler(
      new NextRequest('http://localhost:3000/api/admin/session', {
        headers: authHeaders,
      })
    );
    assert.equal(authedSessionRes.status, 200);
    assert.deepEqual(await authedSessionRes.json(), {
      authenticated: true,
      username: TEST_ADMIN_USER,
      configured: true,
    });

    // ------------------------------------------------------------------
    // 4. Board CRUD: create (custom, random, reserved rejection), overview, detail, patch, delete
    // ------------------------------------------------------------------
    const reservedRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Intentando reservado',
          theme: 'gold-night',
          ownerPassword: 'ClaveInicial2026',
          slug: 'cafe',
        },
        authHeaders
      )
    );
    assert.equal(reservedRes.status, 400);

    const customBoardRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Mural VIP Familia',
          theme: 'gold-night',
          ownerPassword: 'ClaveInicial2026',
          slug: 'vip26',
        },
        authHeaders
      )
    );
    assert.equal(customBoardRes.status, 201);
    const customBoard = (await customBoardRes.json()) as CreateBoardResponse;
    assert.equal(customBoard.slug, 'vip26');
    assert.equal(customBoard.publicUrl, 'https://fin2026.example.test/vip26');

    // Duplicate custom slug -> 409
    const dupSlugRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Mural Duplicado',
          ownerPassword: 'ClaveDuplicada',
          slug: 'vip26',
        },
        authHeaders
      )
    );
    assert.equal(dupSlugRes.status, 409);

    // Random 4-char slug board
    const randomBoardRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Mural Aleatorio',
          theme: 'midnight-blue',
          ownerPassword: 'ClaveRandom2026',
        },
        authHeaders
      )
    );
    assert.equal(randomBoardRes.status, 201);
    const randomBoard = (await randomBoardRes.json()) as CreateBoardResponse;
    assert.equal(randomBoard.slug.length, SLUG_LENGTH);
    assert.equal(RESERVED_SLUGS.has(randomBoard.slug), false);
    for (const ch of randomBoard.slug) {
      assert.ok(SLUG_ALPHABET.includes(ch));
    }

    // Overview lists both boards
    const overview1Res = await adminOverviewHandler(
      new NextRequest('http://localhost:3000/api/admin/overview', {
        headers: authHeaders,
      })
    );
    assert.equal(overview1Res.status, 200);
    const overview1 = (await overview1Res.json()) as AdminOverviewResponse;
    assert.equal(overview1.stats.totalBoards, 2);
    assert.equal(overview1.stats.activeBoards, 2);
    assert.equal(overview1.stats.expiredBoards, 0);

    const vipSummary = overview1.boards.find((b) => b.slug === 'vip26');
    const randomSummary = overview1.boards.find(
      (b) => b.slug === randomBoard.slug
    );
    assert.ok(vipSummary);
    assert.ok(randomSummary);

    // ------------------------------------------------------------------
    // 5. Card CRUD: POST, GET board detail, PATCH, DELETE
    // ------------------------------------------------------------------
    const cardCreate1Res = await adminCreateCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/cards',
        'POST',
        {
          boardId: vipSummary.id,
          senderName: 'Ana',
          message: 'Mensaje inicial desde admin',
          style: 'classic',
          isHidden: false,
        },
        authHeaders
      )
    );
    assert.equal(cardCreate1Res.status, 201);
    const cardCreate1 = (await cardCreate1Res.json()) as {
      ok: boolean;
      card: AdminCardItem;
    };
    assert.equal(cardCreate1.ok, true);
    assert.equal(cardCreate1.card.senderName, 'Ana');
    assert.equal(cardCreate1.card.isHidden, false);

    const cardCreate2Res = await adminCreateCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/cards',
        'POST',
        {
          boardId: vipSummary.id,
          message: 'Tarjeta oculta de prueba',
          style: 'crimson',
          isHidden: true,
        },
        authHeaders
      )
    );
    assert.equal(cardCreate2Res.status, 201);
    const cardCreate2 = (await cardCreate2Res.json()) as {
      ok: boolean;
      card: AdminCardItem;
    };
    assert.equal(cardCreate2.card.senderName, ANONYMOUS_SENDER_LABEL);
    assert.equal(cardCreate2.card.isHidden, true);

    // GET /api/admin/boards/[id] — superadmin reads full messages even before Dec 31 unlock_at
    const detailRes = await adminGetBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/admin/boards/${vipSummary.id}`,
        { headers: authHeaders }
      ),
      { params: Promise.resolve({ id: vipSummary.id }) }
    );
    assert.equal(detailRes.status, 200);
    const boardDetail = (await detailRes.json()) as AdminBoardDetail;
    assert.equal(boardDetail.isUnlocked, false);
    assert.equal(boardDetail.totalCards, 2);
    assert.equal(boardDetail.hiddenCards, 1);
    assert.equal(boardDetail.cards.length, 2);
    const adminMessages = new Set(boardDetail.cards.map((c) => c.message));
    assert.equal(adminMessages.has('Mensaje inicial desde admin'), true);
    assert.equal(adminMessages.has('Tarjeta oculta de prueba'), true);

    // PATCH /api/admin/boards/[id] (title, slug, theme, unlockAt in past, reset ownerPassword)
    const pastUnlock = Date.now() - 60_000;
    const newOwnerPassword = 'ClaveReseteada2027';
    const patchBoardRes = await adminPatchBoardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/admin/boards/${vipSummary.id}`,
        'PATCH',
        {
          title: 'Mural VIP Editado',
          slug: 'vip-editado',
          theme: 'warm-spark',
          unlockAt: pastUnlock,
          ownerPassword: newOwnerPassword,
        },
        authHeaders
      ),
      { params: Promise.resolve({ id: vipSummary.id }) }
    );
    assert.equal(patchBoardRes.status, 200);
    const patchedBoard = (await patchBoardRes.json()) as AdminBoardSummary;
    assert.equal(patchedBoard.title, 'Mural VIP Editado');
    assert.equal(patchedBoard.slug, 'vip-editado');
    assert.equal(patchedBoard.theme, 'warm-spark');
    assert.equal(patchedBoard.unlockAt, pastUnlock);
    assert.equal(patchedBoard.isUnlocked, true);

    // Old password rejected (no messages exposed), new password unlocks owner messages
    const oldPassPublicRes = await getPublicBoardHandler(
      new NextRequest('http://localhost:3000/api/boards/vip-editado', {
        headers: { 'x-owner-code': 'ClaveInicial2026' },
      }),
      { params: Promise.resolve({ slug: 'vip-editado' }) }
    );
    assert.equal(oldPassPublicRes.status, 200);
    const oldPassData = (await oldPassPublicRes.json()) as BoardDetailResponse;
    assert.equal(oldPassData.isOwner, false);
    assert.equal(oldPassData.isUnlocked, true);
    assert.equal(oldPassData.cardCount, 1); // hidden card excluded
    assert.equal('message' in oldPassData.cards[0], false);

    const newPassPublicRes = await getPublicBoardHandler(
      new NextRequest('http://localhost:3000/api/boards/vip-editado', {
        headers: { 'x-owner-code': newOwnerPassword },
      }),
      { params: Promise.resolve({ slug: 'vip-editado' }) }
    );
    assert.equal(newPassPublicRes.status, 200);
    const newPassData = (await newPassPublicRes.json()) as BoardDetailResponse;
    assert.equal(newPassData.isOwner, true);
    assert.equal(newPassData.cardCount, 2);
    assert.ok(newPassData.cards.every((c) => typeof c.message === 'string' && c.message.length > 0));

    // PATCH /api/admin/cards/[id]
    const patchCardRes = await adminPatchCardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/admin/cards/${cardCreate1.card.id}`,
        'PATCH',
        {
          senderName: null,
          message: 'Mensaje editado por superadmin',
          style: 'aurora',
          isHidden: true,
        },
        authHeaders
      ),
      { params: Promise.resolve({ id: cardCreate1.card.id }) }
    );
    assert.equal(patchCardRes.status, 200);
    const patchedCardJson = (await patchCardRes.json()) as {
      ok: boolean;
      card: AdminCardItem;
    };
    assert.equal(patchedCardJson.ok, true);
    assert.equal(patchedCardJson.card.senderName, ANONYMOUS_SENDER_LABEL);
    assert.equal(patchedCardJson.card.rawSenderName, null);
    assert.equal(
      patchedCardJson.card.message,
      'Mensaje editado por superadmin'
    );
    assert.equal(patchedCardJson.card.style, 'aurora');
    assert.equal(patchedCardJson.card.isHidden, true);

    // DELETE /api/admin/cards/[id]
    const deleteCardRes = await adminDeleteCardHandler(
      new NextRequest(
        `http://localhost:3000/api/admin/cards/${cardCreate2.card.id}`,
        { method: 'DELETE', headers: authHeaders }
      ),
      { params: Promise.resolve({ id: cardCreate2.card.id }) }
    );
    assert.equal(deleteCardRes.status, 200);

    // DELETE /api/admin/boards/[id]
    const deleteRandomBoardRes = await adminDeleteBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/admin/boards/${randomSummary.id}`,
        { method: 'DELETE', headers: authHeaders }
      ),
      { params: Promise.resolve({ id: randomSummary.id }) }
    );
    assert.equal(deleteRandomBoardRes.status, 200);

    const deletedLookupRes = await adminGetBoardHandler(
      new NextRequest(
        `http://localhost:3000/api/admin/boards/${randomSummary.id}`,
        { headers: authHeaders }
      ),
      { params: Promise.resolve({ id: randomSummary.id }) }
    );
    assert.equal(deletedLookupRes.status, 404);

    // ------------------------------------------------------------------
    // 6. POST /api/admin/purge modes: expired, rate_limits, all
    // ------------------------------------------------------------------
    const expiredUnlockAt = Date.now() - 40 * 24 * 60 * 60 * 1000;
    const expiredBoardCreateRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Mural Expirado Admin',
          ownerPassword: 'ClaveExpiradaAdmin',
          slug: 'expira-admin',
          unlockAt: expiredUnlockAt,
        },
        authHeaders
      )
    );
    assert.equal(expiredBoardCreateRes.status, 201);

    // Add a card to expired board and a rate limit entry
    const prePurgeOverviewRes = await adminOverviewHandler(
      new NextRequest('http://localhost:3000/api/admin/overview', {
        headers: authHeaders,
      })
    );
    const prePurgeOverview =
      (await prePurgeOverviewRes.json()) as AdminOverviewResponse;
    const expiredBoardRow = prePurgeOverview.boards.find(
      (b) => b.slug === 'expira-admin'
    );
    assert.ok(expiredBoardRow);
    assert.equal(expiredBoardRow.isExpired, true);

    await adminCreateCardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/cards',
        'POST',
        {
          boardId: expiredBoardRow.id,
          message: 'Tarjeta de prueba expirada',
        },
        authHeaders
      )
    );
    await checkCardRateLimit('203.0.113.200');

    // mode: 'expired'
    const purgeExpiredRes = await adminPurgeHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/purge',
        'POST',
        { mode: 'expired' },
        authHeaders
      )
    );
    assert.equal(purgeExpiredRes.status, 200);
    const purgeExpired = (await purgeExpiredRes.json()) as AdminPurgeResponse;
    assert.equal(purgeExpired.mode, 'expired');
    assert.equal(purgeExpired.deletedBoards, 1);
    assert.equal(purgeExpired.deletedCards, 1);

    // mode: 'rate_limits'
    const purgeRateRes = await adminPurgeHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/purge',
        'POST',
        { mode: 'rate_limits' },
        authHeaders
      )
    );
    assert.equal(purgeRateRes.status, 200);
    const purgeRate = (await purgeRateRes.json()) as AdminPurgeResponse;
    assert.equal(purgeRate.mode, 'rate_limits');
    assert.ok(purgeRate.deletedRateLimits >= 1);

    // mode: 'all' without valid confirm -> 400
    for (const badBody of [
      { mode: 'all' },
      { mode: 'all', confirm: 'borrar todo' },
    ]) {
      const badPurgeRes = await adminPurgeHandler(
        buildJsonRequest(
          'http://localhost:3000/api/admin/purge',
          'POST',
          badBody,
          authHeaders
        )
      );
      assert.equal(badPurgeRes.status, 400);
    }

    // mode: 'all' with confirm: 'BORRAR TODO' -> 200 & wipes everything
    await checkCardRateLimit('203.0.113.201');
    const purgeAllRes = await adminPurgeHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/purge',
        'POST',
        { mode: 'all', confirm: 'BORRAR TODO' },
        authHeaders
      )
    );
    assert.equal(purgeAllRes.status, 200);
    const purgeAll = (await purgeAllRes.json()) as AdminPurgeResponse;
    assert.equal(purgeAll.mode, 'all');
    assert.equal(purgeAll.deletedBoards, 1);
    assert.equal(purgeAll.deletedCards, 1);
    assert.ok(purgeAll.deletedRateLimits >= 1);

    const postPurgeOverviewRes = await adminOverviewHandler(
      new NextRequest('http://localhost:3000/api/admin/overview', {
        headers: authHeaders,
      })
    );
    assert.equal(postPurgeOverviewRes.status, 200);
    const postPurgeOverview =
      (await postPurgeOverviewRes.json()) as AdminOverviewResponse;
    assert.equal(postPurgeOverview.stats.totalBoards, 0);
    assert.equal(postPurgeOverview.stats.totalCards, 0);
    assert.equal(postPurgeOverview.stats.rateLimitEntries, 0);
    assert.equal(postPurgeOverview.boards.length, 0);

    // ------------------------------------------------------------------
    // 7. POST /api/admin/logout clears session cookie
    // ------------------------------------------------------------------
    const logoutRes = await adminLogoutHandler();
    assert.equal(logoutRes.status, 200);
    assert.deepEqual(await logoutRes.json(), { ok: true });
    const logoutCookie = logoutRes.cookies.get(ADMIN_SESSION_COOKIE);
    assert.equal(logoutCookie?.value, '');
    assert.equal(logoutCookie?.maxAge, 0);
  });
});
