import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { NextRequest } from 'next/server';
import {
  PATCH as adminPatchBoardHandler,
} from '@/app/api/admin/boards/[id]/route';
import { POST as adminCreateBoardHandler } from '@/app/api/admin/boards/route';
import { POST as adminCreateCardHandler } from '@/app/api/admin/cards/route';
import { POST as adminLoginHandler } from '@/app/api/admin/login/route';
import {
  GET as adminModerationGetHandler,
  POST as adminModerationPostHandler,
} from '@/app/api/admin/moderation/route';
import { GET as adminOverviewHandler } from '@/app/api/admin/overview/route';
import { GET as getPublicBoardHandler } from '@/app/api/boards/[slug]/route';
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-auth';
import { getReadyDbClient, resetDbClientForTests } from '@/lib/db';
import {
  DEFAULT_MODERATION_CONFIG,
  MODERATION_RED_NOTICE,
  WISH_POOL_2027,
  applyProfanityModeration,
  detectProfanityMatches,
} from '@/lib/profanity-filter';
import type {
  AdminCardItem,
  AdminModerationOverview,
  AdminOverviewResponse,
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
const TEST_ADMIN_USER = 'modsuperadmin';
const TEST_ADMIN_PASS = 'ModSuperClave!2026';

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
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin2026-mod-test-'));
  const dbPath = path.join(tempDir, 'moderation-test.db');
  process.env.TURSO_TEST_DB_URL = `file:${dbPath}`;
  process.env.CODE_SALT = 'profanity-filter-test-salt-fin2026';
  process.env.APP_BASE_URL = 'https://fin2026.example.test';
  process.env.USERSUPERADMIN = TEST_ADMIN_USER;
  process.env.CLAVESUPERADMIN = TEST_ADMIN_PASS;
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

describe('Venezuelan Profanity Filter Engine & /api/admin/moderation', () => {
  it('detects Venezuelan insults accurately without false positives on innocent Spanish words', () => {
    const cleanSamples = [
      'Feliz Año Nuevo 2027, te mando un abrazo enorme con mi computadora nueva.',
      'Que en el 2027 superes cualquier disputa y crezca tu buena reputación.',
      'Brindemos por un artículo increíble, un cono de helado y mucha alegría.',
    ];

    for (const clean of cleanSamples) {
      assert.deepEqual(
        detectProfanityMatches(clean),
        [],
        `Expected zero false positives for: ${clean}`
      );
    }

    const sampleOffensive =
      'Eres tremenda puta, marico, zorra, becerra, mal parida, marica, y coño de tu madre';
    const matches = detectProfanityMatches(sampleOffensive);
    const terms = new Set(matches.map((m) => m.termId));

    assert.ok(terms.has('puta'));
    assert.ok(terms.has('marico'));
    assert.ok(terms.has('zorra'));
    assert.ok(terms.has('becerra'));
    assert.ok(terms.has('mal_parida'));
    assert.ok(terms.has('marica'));
    assert.ok(terms.has('cono_de_tu_madre'));
    assert.equal(matches.length, 7);

    const applied = applyProfanityModeration(
      'card-test-1',
      sampleOffensive,
      DEFAULT_MODERATION_CONFIG
    );
    assert.equal(applied.wasModified, true);
    assert.ok(applied.filteredMessage.includes(MODERATION_RED_NOTICE));
    assert.equal(/\bputa\b/i.test(applied.filteredMessage), false);
    assert.equal(/\bmarico\b/i.test(applied.filteredMessage), false);
    assert.equal(/\bzorra\b/i.test(applied.filteredMessage), false);
    assert.equal(/\bbecerra\b/i.test(applied.filteredMessage), false);

    // Verifica espaciado limpio cuando el insulto viene pegado a una coma
    const tightPunctuation = applyProfanityModeration(
      'card-punct-1',
      'Hola,puta!',
      DEFAULT_MODERATION_CONFIG
    );
    assert.ok(
      tightPunctuation.filteredMessage.startsWith(
        `Hola, ${MODERATION_RED_NOTICE}`
      )
    );
  });

  it('assigns varied random 2027 good-wish sentences across distinct cards', () => {
    const generatedWishes = new Set<string>();
    for (let i = 0; i < 12; i++) {
      const result = applyProfanityModeration(
        `card-uuid-${i}-sample`,
        'Qué marico eres',
        DEFAULT_MODERATION_CONFIG
      );
      const wishSeg = result.segments.find((s) => s.type === 'moderation-wish');
      assert.ok(wishSeg, 'Expected moderation-wish segment');
      assert.ok(
        WISH_POOL_2027.includes(wishSeg.text),
        'Expected replacement wish from WISH_POOL_2027'
      );
      generatedWishes.add(wishSeg.text);
    }

    assert.ok(
      generatedWishes.size >= 5,
      `Expected varied random 2027 wishes across cards, got only ${generatedWishes.size}`
    );
  });

  it('enforces auth, filters cards on Dec 31 unlock, allows per-card Venezuelan affectionate exemptions, and supports Habilitar todos los filtros', async () => {
    // 1. Unauthenticated /api/admin/moderation must return 401
    const unauthGet = await adminModerationGetHandler(
      new NextRequest('http://localhost:3000/api/admin/moderation')
    );
    assert.equal(unauthGet.status, 401);

    const unauthPost = await adminModerationPostHandler(
      buildJsonRequest('http://localhost:3000/api/admin/moderation', 'POST', {
        action: 'enable_all_filters',
      })
    );
    assert.equal(unauthPost.status, 401);

    // 2. Authenticate as Superadmin
    const loginRes = await adminLoginHandler(
      buildJsonRequest('http://localhost:3000/api/admin/login', 'POST', {
        username: TEST_ADMIN_USER,
        password: TEST_ADMIN_PASS,
      })
    );
    assert.equal(loginRes.status, 200);
    const sessionCookie = loginRes.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? '';
    const authHeaders = {
      cookie: `${ADMIN_SESSION_COOKIE}=${sessionCookie}`,
    };

    // 3. Create locked board (future unlockAt) + cards (1 affectionate, 2 offensive, 1 clean)
    const ownerPassword = 'ClaveMural2027!';
    const createBoardRes = await adminCreateBoardHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/boards',
        'POST',
        {
          title: 'Mural Moderado Test',
          theme: 'gold-night',
          ownerPassword,
          unlockAt: Date.now() + 86_400_000,
        },
        authHeaders
      )
    );
    assert.equal(createBoardRes.status, 201);
    const createdBoard = (await createBoardRes.json()) as CreateBoardResponse;

    const overviewRes = await adminOverviewHandler(
      new NextRequest('http://localhost:3000/api/admin/overview', {
        headers: authHeaders,
      })
    );
    assert.equal(overviewRes.status, 200);
    const overviewData = (await overviewRes.json()) as AdminOverviewResponse;
    const board = overviewData.boards.find(
      (b) => b.slug === createdBoard.slug
    );
    assert.ok(board);

    const createCardsPayloads = [
      {
        boardId: board.id,
        senderName: 'Panita',
        message: 'Coño marico te quiero mucho',
      },
      {
        boardId: board.id,
        senderName: 'Trolo1',
        message: 'Eres tremenda puta, zorra y becerra',
      },
      {
        boardId: board.id,
        senderName: 'Trolo2',
        message: 'Mal parida, marica y coño de tu madre',
      },
      {
        boardId: board.id,
        senderName: 'María',
        message: 'Feliz Año Nuevo 2027 lleno de salud y alegría.',
      },
    ];

    const createdCards: AdminCardItem[] = [];
    for (const payload of createCardsPayloads) {
      const cardRes = await adminCreateCardHandler(
        buildJsonRequest(
          'http://localhost:3000/api/admin/cards',
          'POST',
          payload,
          authHeaders
        )
      );
      assert.equal(cardRes.status, 201);
      const createdPayload = (await cardRes.json()) as {
        ok: true;
        card: AdminCardItem;
      };
      createdCards.push(createdPayload.card);
    }

    const affectionateCard = createdCards[0];
    const offensiveCard = createdCards[1];

    // 4. Before cañonazo (unlockAt > now), even owner sees sealed envelopes without messages
    const lockedRes = await getPublicBoardHandler(
      new NextRequest(`http://localhost:3000/api/boards/${board.slug}`, {
        headers: { 'x-owner-code': ownerPassword },
      }),
      { params: Promise.resolve({ slug: board.slug }) }
    );
    assert.equal(lockedRes.status, 200);
    const lockedBody = (await lockedRes.json()) as BoardDetailResponse;
    assert.equal(lockedBody.isUnlocked, false);
    assert.equal(lockedBody.isOwner, true);
    for (const c of lockedBody.cards) {
      assert.equal(c.message, undefined);
      assert.equal(c.messageSegments, undefined);
    }

    // 5. Simulate cañonazo (unlockAt in the past)
    const patchRes = await adminPatchBoardHandler(
      buildJsonRequest(
        `http://localhost:3000/api/admin/boards/${board.id}`,
        'PATCH',
        { unlockAt: Date.now() - 5_000 },
        authHeaders
      ),
      { params: Promise.resolve({ id: board.id }) }
    );
    assert.equal(patchRes.status, 200);

    // Non-owner still cannot read any messages
    const strangerRes = await getPublicBoardHandler(
      new NextRequest(`http://localhost:3000/api/boards/${board.slug}`),
      { params: Promise.resolve({ slug: board.slug }) }
    );
    assert.equal(strangerRes.status, 200);
    const strangerBody = (await strangerRes.json()) as BoardDetailResponse;
    assert.equal(strangerBody.isUnlocked, true);
    assert.equal(strangerBody.isOwner, false);
    for (const c of strangerBody.cards) {
      assert.equal(c.message, undefined);
      assert.equal(c.messageSegments, undefined);
    }

    // Owner sees filtered cards with exact red notice & 2027 wishes, raw insults stripped
    const ownerRes = await getPublicBoardHandler(
      new NextRequest(`http://localhost:3000/api/boards/${board.slug}`, {
        headers: { 'x-owner-code': ownerPassword },
      }),
      { params: Promise.resolve({ slug: board.slug }) }
    );
    assert.equal(ownerRes.status, 200);
    const ownerBody = (await ownerRes.json()) as BoardDetailResponse;
    assert.equal(ownerBody.isOwner, true);

    const revealedAffectionateBefore = ownerBody.cards.find(
      (c) => c.id === affectionateCard.id
    );
    const revealedOffensive = ownerBody.cards.find(
      (c) => c.id === offensiveCard.id
    );
    assert.ok(revealedAffectionateBefore?.message?.includes(MODERATION_RED_NOTICE));
    assert.ok(revealedOffensive?.message?.includes(MODERATION_RED_NOTICE));
    assert.equal(
      /\bputa\b|\bzorra\b|\bbecerra\b/i.test(revealedOffensive?.message ?? ''),
      false
    );
    assert.ok(
      revealedOffensive?.messageSegments?.some(
        (seg) =>
          seg.type === 'moderation-notice' && seg.text === MODERATION_RED_NOTICE
      )
    );
    assert.ok(
      revealedOffensive?.messageSegments?.some(
        (seg) =>
          seg.type === 'moderation-wish' && WISH_POOL_2027.includes(seg.text)
      )
    );

    // 6. Inspect /api/admin/moderation overview counts & detected cards
    const modGetRes = await adminModerationGetHandler(
      new NextRequest('http://localhost:3000/api/admin/moderation', {
        headers: authHeaders,
      })
    );
    assert.equal(modGetRes.status, 200);
    const modOverview = (await modGetRes.json()) as AdminModerationOverview;
    assert.equal(modOverview.globalEnabled, true);
    assert.equal(modOverview.stats.flaggedCardsCount, 3);
    assert.equal(modOverview.stats.totalWordsDetected, 8);
    assert.equal(modOverview.stats.activeFilteredWords, 8);
    assert.equal(modOverview.stats.disabledWordsCount, 0);

    // 7. Admin individually disables filtering on "Coño marico te quiero mucho"
    const exemptRes = await adminModerationPostHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/moderation',
        'POST',
        {
          action: 'toggle_card_override',
          cardId: affectionateCard.id,
          matchKey: '*',
          disabled: true,
        },
        authHeaders
      )
    );
    assert.equal(exemptRes.status, 200);
    const exemptOverview = (await exemptRes.json()) as AdminModerationOverview;
    assert.equal(exemptOverview.stats.disabledWordsCount, 2);
    assert.equal(exemptOverview.stats.activeFilteredWords, 6);

    // Re-fetch board as owner: affectionate card now shows original sentence, other offensive card remains censored!
    const ownerAfterExemptRes = await getPublicBoardHandler(
      new NextRequest(`http://localhost:3000/api/boards/${board.slug}`, {
        headers: { 'x-owner-code': ownerPassword },
      }),
      { params: Promise.resolve({ slug: board.slug }) }
    );
    const ownerAfterExempt =
      (await ownerAfterExemptRes.json()) as BoardDetailResponse;
    const affectionateRevealed = ownerAfterExempt.cards.find(
      (c) => c.id === affectionateCard.id
    );
    const stillOffensive = ownerAfterExempt.cards.find(
      (c) => c.id === offensiveCard.id
    );
    assert.equal(
      affectionateRevealed?.message,
      'Coño marico te quiero mucho'
    );
    assert.ok(stillOffensive?.message?.includes(MODERATION_RED_NOTICE));

    // 8. Admin can add and remove a custom word
    const addCustomRes = await adminModerationPostHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/moderation',
        'POST',
        {
          action: 'add_custom_term',
          term: 'chigüire',
        },
        authHeaders
      )
    );
    assert.equal(addCustomRes.status, 200);
    const afterCustom = (await addCustomRes.json()) as AdminModerationOverview;
    const customRule = afterCustom.rules.find(
      (r) => r.category === 'custom' && r.label === 'chigüire'
    );
    assert.ok(customRule);

    const removeCustomRes = await adminModerationPostHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/moderation',
        'POST',
        {
          action: 'remove_custom_term',
          termId: customRule.id,
        },
        authHeaders
      )
    );
    assert.equal(removeCustomRes.status, 200);
    const afterRemove = (await removeCustomRes.json()) as AdminModerationOverview;
    assert.equal(
      afterRemove.rules.some(
        (r) => r.category === 'custom' && r.label === 'chigüire'
      ),
      false
    );

    // 9. One-click "Habilitar todos los filtros" re-enables everything cleanly
    const enableAllRes = await adminModerationPostHandler(
      buildJsonRequest(
        'http://localhost:3000/api/admin/moderation',
        'POST',
        { action: 'enable_all_filters' },
        authHeaders
      )
    );
    assert.equal(enableAllRes.status, 200);
    const afterEnableAll =
      (await enableAllRes.json()) as AdminModerationOverview;
    assert.equal(afterEnableAll.globalEnabled, true);
    assert.equal(afterEnableAll.stats.disabledRulesCount, 0);
    assert.equal(afterEnableAll.stats.disabledWordsCount, 0);
    assert.equal(afterEnableAll.stats.activeFilteredWords, 8);
  });
});
