import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { CAFE_PAYMENT_DATA } from '@/lib/constants';

const ROOT_DIR = process.cwd();

function collectFilesRecursive(dir: string): string[] {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFilesRecursive(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }

  return files;
}

describe('Café page, upgraded UI strings & codebase security audit', () => {
  it('renders exact payment details and mobile overflow guards on /cafe', () => {
    assert.equal(CAFE_PAYMENT_DATA.authorName, 'José Herrera');
    assert.equal(CAFE_PAYMENT_DATA.pagoMovil.bankCode, '0102');
    assert.equal(CAFE_PAYMENT_DATA.pagoMovil.idNumber, '15949430');
    assert.equal(CAFE_PAYMENT_DATA.pagoMovil.phone, '04141448515');
    assert.equal(
      CAFE_PAYMENT_DATA.usdt.address,
      '0x3556f3157068ea5287244a1c13276873c29af0d3'
    );

    const cafePagePath = path.join(ROOT_DIR, 'src/app/cafe/page.tsx');
    const cafeSource = fs.readFileSync(cafePagePath, 'utf8');
    const cafeCardsSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CafePaymentCards.tsx'),
      'utf8'
    );
    const cafeModalSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CafeModal.tsx'),
      'utf8'
    );

    assert.ok(cafeSource.includes('overflow-x-hidden'));
    assert.ok(cafeSource.includes('CafePaymentCards'));
    assert.ok(cafeModalSource.includes('CafePaymentCards'));
    assert.ok(cafeModalSource.includes('overflow-x-hidden'));
    assert.ok(cafeCardsSource.includes('min-w-0'));
    assert.ok(cafeCardsSource.includes('break-all'));
    assert.ok(cafeCardsSource.includes('CAFE_PAYMENT_DATA'));
    assert.ok(cafeCardsSource.includes('pagoMovil.bankCode'));
    assert.ok(cafeCardsSource.includes('pagoMovil.idNumber'));
    assert.ok(cafeCardsSource.includes('pagoMovil.phone'));
    assert.ok(cafeCardsSource.includes('usdt.address'));
    assert.ok(cafeCardsSource.includes('Copiar todo'));

    const apoyarPath = path.join(ROOT_DIR, 'src/app/apoyar/page.tsx');
    const apoyarSource = fs.readFileSync(apoyarPath, 'utf8');
    assert.ok(apoyarSource.includes("redirect('/cafe')"));
  });

  it('verifies upgraded UX strings in LeaveCardModal, BoardPublicClient, CardModal, HomeClient, CreateBoardForm, and OpenMyBoardModal', () => {
    const leaveModalSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/LeaveCardModal.tsx'),
      'utf8'
    );
    assert.ok(leaveModalSource.includes('Para que sepa de quién es la tarjeta'));
    assert.equal(leaveModalSource.includes('opcional — Anónimo'), false);

    const boardClientSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/BoardPublicClient.tsx'),
      'utf8'
    );
    assert.ok(boardClientSource.includes('Este es mi mural'));
    assert.ok(boardClientSource.includes('owner-modal-title'));
    assert.ok(boardClientSource.includes('ownerModalOpen'));
    assert.ok(boardClientSource.includes('isOwnMural'));
    assert.ok(boardClientSource.includes('!isOwnMural'));

    const cardModalSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CardModal.tsx'),
      'utf8'
    );
    assert.ok(cardModalSource.includes('Compartir en Estado de WhatsApp'));

    const createFormSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CreateBoardForm.tsx'),
      'utf8'
    );
    assert.ok(createFormSource.includes('Tu nombre'));
    assert.equal(createFormSource.includes('Nombre del mural'), false);
    assert.ok(createFormSource.includes('saveDeviceBoard'));
    assert.ok(createFormSource.includes('Vista previa'));

    const homeClientSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/HomeClient.tsx'),
      'utf8'
    );
    assert.ok(homeClientSource.includes('FestiveBackdrop theme={theme}'));
    assert.ok(homeClientSource.includes('CafeModal'));
    assert.ok(homeClientSource.includes('OpenMyBoardModal'));
    assert.ok(homeClientSource.includes('Abrir mi mural'));
    assert.equal(homeClientSource.includes('Ya tengo mi clave'), false);
    assert.equal(homeClientSource.includes('Abrir con código'), false);

    const openBoardModalSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/OpenMyBoardModal.tsx'),
      'utf8'
    );
    assert.ok(openBoardModalSource.includes('getDeviceBoards'));
    assert.ok(openBoardModalSource.includes('Murales creados desde este dispositivo'));
    assert.ok(openBoardModalSource.includes('wrongPasswordAttempted'));
    assert.ok(openBoardModalSource.includes('board.isUnlocked'));

    const ownerPortalSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/OwnerPortalClient.tsx'),
      'utf8'
    );
    assert.ok(ownerPortalSource.includes('board.isUnlocked'));
    assert.ok(ownerPortalSource.includes('CANONICAL_APP_URL'));

    const wallSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/InfiniteCardWall.tsx'),
      'utf8'
    );
    assert.ok(wallSource.includes('isUnlocked && isOwner'));
    assert.ok(cardModalSource.includes('isUnlocked && isOwner'));
    assert.ok(leaveModalSource.includes('CARD_COMPOSER_PALETTES'));
  });

  it('verifies vertical OG artwork, WhatsApp 9:16 invitations, and letter-sheet export with canonical URL', () => {
    const backdropPath = path.join(ROOT_DIR, 'public/images/new-year-backdrop.jpg');
    assert.equal(fs.existsSync(backdropPath), true);
    const backdropStats = fs.statSync(backdropPath);
    assert.ok(backdropStats.size > 10_000 && backdropStats.size < 300_000);

    const rootOgSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/opengraph-image.tsx'),
      'utf8'
    );
    assert.ok(rootOgSource.includes('width: 405'));
    assert.ok(rootOgSource.includes('height: 720'));
    assert.ok(rootOgSource.includes('CREA TU MURO DE MENSAJES DE FIN DE AÑO'));
    assert.ok(rootOgSource.includes('https://fin2026-2027.vercel.app/'));

    const slugOgSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/[slug]/opengraph-image.tsx'),
      'utf8'
    );
    assert.ok(slugOgSource.includes('width: 405'));
    assert.ok(slugOgSource.includes('height: 720'));
    assert.ok(slugOgSource.includes('DÉJALE UN MENSAJE A'));
    assert.ok(slugOgSource.includes('https://fin2026-2027.vercel.app/'));

    const cardExportSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/lib/card-export.ts'),
      'utf8'
    );
    assert.ok(cardExportSource.includes('CANONICAL_APP_URL'));
    assert.ok(cardExportSource.includes('https://fin2026-2027.vercel.app/'));
    assert.ok(cardExportSource.includes('renderBoardStatusInvitePngBlob'));
    assert.ok(cardExportSource.includes('renderHomeStatusInvitePngBlob'));
  });

  it('verifies GPU-only 3D fold-and-send & envelope-reveal animations with reduced-motion fallback', () => {
    const cssSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/app/globals.css'),
      'utf8'
    );
    assert.ok(cssSource.includes('perspective: 1100px'));
    assert.ok(cssSource.includes('transform-style: preserve-3d'));
    assert.ok(cssSource.includes('backface-visibility: hidden'));
    assert.ok(cssSource.includes('rotateX(-175deg)'));
    assert.ok(cssSource.includes('rotateX(180deg)'));
    assert.ok(cssSource.includes('cubic-bezier(0.22, 1, 0.36, 1)'));
    assert.ok(cssSource.includes('prefers-reduced-motion: reduce'));
    assert.ok(cssSource.includes('150ms'));

    const leaveSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/LeaveCardModal.tsx'),
      'utf8'
    );
    assert.ok(leaveSource.includes("'idle' | 'folding' | 'sent'"));
    assert.ok(leaveSource.includes('card3d-stage'));
    assert.ok(leaveSource.includes('card3d-folding-flap'));
    assert.ok(leaveSource.includes('card3d-folding-body'));
    assert.ok(leaveSource.includes('usePrefersReducedMotion'));

    const envelopeSource = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/EnvelopeCard3D.tsx'),
      'utf8'
    );
    assert.ok(envelopeSource.includes("'sealed' | 'opening' | 'revealed'"));
    assert.ok(envelopeSource.includes('envelope3d-stage'));
    assert.ok(envelopeSource.includes('envelope3d-flap-opening'));
    assert.ok(envelopeSource.includes('envelope3d-card-emerging'));
    assert.ok(envelopeSource.includes('envelope3d-gold-reveal'));
    assert.ok(envelopeSource.includes('MAX_STAGGER_SPREAD_MS'));
    assert.ok(envelopeSource.includes('preventScroll: true'));

    for (const rel of [
      'src/components/OwnerPortalClient.tsx',
      'src/components/OpenMyBoardModal.tsx',
      'src/components/InfiniteCardWall.tsx',
    ]) {
      const src = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      assert.ok(src.includes('EnvelopeCard3D'), `${rel} should use EnvelopeCard3D`);
      assert.ok(src.includes('Abrir todas'), `${rel} should support Abrir todas`);
    }

    const wallSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/InfiniteCardWall.tsx'),
      'utf8'
    );
    assert.ok(wallSrc.includes('const MIN_ZOOM = 0.2;'));

    const createFormSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CreateBoardForm.tsx'),
      'utf8'
    );
    assert.ok(
      createFormSrc.includes(
        '¡Imagen vertical 9:16 descargada! Súbela a tu Estado de WhatsApp y pega tu enlace.'
      )
    );
    assert.equal(
      createFormSrc.includes('Imagen vertical Estado (9:16)'),
      false
    );

    const homeSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/HomeClient.tsx'),
      'utf8'
    );
    assert.ok(homeSrc.includes('FestiveBoardsDirectory'));

    const adminSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/AdminDashboardClient.tsx'),
      'utf8'
    );
    assert.ok(adminSrc.includes('fin2026-board-filter-query'));
    assert.ok(adminSrc.includes('/api/admin/overview?_t='));
    assert.ok(adminSrc.includes('/api/admin/moderation?_t='));
    assert.ok(adminSrc.includes('AdminModerationSection'));

    const adminModSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/AdminModerationSection.tsx'),
      'utf8'
    );
    assert.ok(adminModSrc.includes('Habilitar todos los filtros'));
    assert.ok(adminModSrc.includes('Mantener oración completa'));

    const cardTextSrc = fs.readFileSync(
      path.join(ROOT_DIR, 'src/components/CardMessageText.tsx'),
      'utf8'
    );
    assert.ok(cardTextSrc.includes('moderation-notice'));
    assert.ok(cardTextSrc.includes('text-red-300'));
    assert.ok(cardTextSrc.includes('text-red-700'));

    for (const rel of [
      'src/components/HomeClient.tsx',
      'src/components/CreateBoardForm.tsx',
      'src/components/BoardPublicClient.tsx',
      'src/components/LeaveCardModal.tsx',
      'src/components/InfiniteCardWall.tsx',
      'src/components/OpenMyBoardModal.tsx',
      'src/components/OwnerPortalClient.tsx',
    ]) {
      const publicSrc = fs.readFileSync(path.join(ROOT_DIR, rel), 'utf8');
      assert.equal(
        publicSrc.includes('profanity-filter'),
        false,
        `${rel} must never bundle server-only profanity-filter directly`
      );
    }
  });

  it('contains zero dangerous DOM/eval patterns or unsafe SQL interpolation in src/ and scripts/', () => {
    const srcFiles = collectFilesRecursive(path.join(ROOT_DIR, 'src'));
    const scriptFiles = collectFilesRecursive(path.join(ROOT_DIR, 'scripts'));
    assert.ok(srcFiles.length > 0);

    const forbiddenPatterns: Array<{ name: string; regex: RegExp }> = [
      { name: 'dangerouslySetInnerHTML', regex: /dangerouslySetInnerHTML/ },
      { name: 'innerHTML', regex: /\.innerHTML\b/ },
      { name: 'outerHTML', regex: /\.outerHTML\b/ },
      { name: 'eval()', regex: /\beval\s*\(/ },
      { name: 'new Function()', regex: /\bnew\s+Function\s*\(/ },
      { name: 'document.write()', regex: /\bdocument\.write\s*\(/ },
    ];

    const sqlTemplateRegex = /sql:\s*`([^`]*)`/g;

    for (const filePath of [...srcFiles, ...scriptFiles]) {
      const content = fs.readFileSync(filePath, 'utf8');
      const relPath = path.relative(ROOT_DIR, filePath);

      for (const pattern of forbiddenPatterns) {
        assert.equal(
          pattern.regex.test(content),
          false,
          `Security audit failed: found ${pattern.name} in ${relPath}`
        );
      }

      for (const match of content.matchAll(sqlTemplateRegex)) {
        const sqlText = match[1] ?? '';
        const interpolations = [...sqlText.matchAll(/\$\{([^}]+)\}/g)].map(
          (m) => m[1].trim()
        );
        for (const expr of interpolations) {
          assert.equal(
            expr,
            "setClauses.join(', ')",
            `Unsafe SQL interpolation \${${expr}} found in ${relPath}`
          );
        }
      }
    }
  });

  it('sets mandatory HTTP security headers in next.config.ts', () => {
    const nextConfigPath = path.join(ROOT_DIR, 'next.config.ts');
    const nextConfigSource = fs.readFileSync(nextConfigPath, 'utf8');

    assert.ok(nextConfigSource.includes('X-Content-Type-Options'));
    assert.ok(nextConfigSource.includes('nosniff'));
    assert.ok(nextConfigSource.includes('X-Frame-Options'));
    assert.ok(nextConfigSource.includes('DENY'));
    assert.ok(nextConfigSource.includes('Referrer-Policy'));
    assert.ok(nextConfigSource.includes('strict-origin-when-cross-origin'));
  });

  it('has zero hardcoded JWTs or real superadmin secrets in tracked files', () => {
    const candidateFiles = [
      '.env.example',
      'AGENT.md',
      'README.md',
      'DEPLOY.md',
      'vercel.json',
      'next.config.ts',
      'package.json',
      'db/schema.sql',
    ]
      .map((rel) => path.join(ROOT_DIR, rel))
      .filter((abs) => fs.existsSync(abs));

    const allFiles = [
      ...candidateFiles,
      ...collectFilesRecursive(path.join(ROOT_DIR, 'src')),
      ...collectFilesRecursive(path.join(ROOT_DIR, 'scripts')),
      ...collectFilesRecursive(path.join(ROOT_DIR, 'tests')),
    ];

    const jwtPattern = new RegExp(
      'eyJ' + '[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}'
    );
    const leakedAdminPass = '0101' + '2023';

    for (const filePath of allFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const relPath = path.relative(ROOT_DIR, filePath);

      assert.equal(
        jwtPattern.test(content),
        false,
        `Potential hardcoded JWT/TURSO_AUTH_TOKEN found in ${relPath}`
      );
      assert.equal(
        content.includes(leakedAdminPass),
        false,
        `Hardcoded superadmin credential found in ${relPath}`
      );
    }
  });
});
