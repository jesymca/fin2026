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

describe('Café page & codebase security audit', () => {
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

    assert.ok(cafeSource.includes('overflow-x-hidden'));
    assert.ok(cafeSource.includes('min-w-0'));
    assert.ok(cafeSource.includes('break-all'));
    assert.ok(cafeSource.includes('CAFE_PAYMENT_DATA'));
    assert.ok(cafeSource.includes('pagoMovil.bankCode'));
    assert.ok(cafeSource.includes('pagoMovil.idNumber'));
    assert.ok(cafeSource.includes('pagoMovil.phone'));
    assert.ok(cafeSource.includes('usdt.address'));
    assert.ok(cafeSource.includes('Copiar todo'));

    const apoyarPath = path.join(ROOT_DIR, 'src/app/apoyar/page.tsx');
    const apoyarSource = fs.readFileSync(apoyarPath, 'utf8');
    assert.ok(apoyarSource.includes("redirect('/cafe')"));
  });

  it('contains zero dangerous DOM/eval patterns or raw SQL interpolation in src/', () => {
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
      { name: 'raw SQL template interpolation', regex: /sql:\s*`[^`]*\$\{/ },
    ];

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

  it('has zero hardcoded JWT or real TURSO_AUTH_TOKEN secrets in tracked files', () => {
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

    for (const filePath of allFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      const relPath = path.relative(ROOT_DIR, filePath);

      assert.equal(
        jwtPattern.test(content),
        false,
        `Potential hardcoded JWT/TURSO_AUTH_TOKEN found in ${relPath}`
      );
    }
  });
});
