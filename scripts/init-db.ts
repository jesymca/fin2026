import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getDbClient, resetDbClientForTests } from '../src/lib/db';

function loadEnvFileIfPresent(filename: string): void {
  const fullPath = resolve(process.cwd(), filename);
  if (!existsSync(fullPath)) {
    return;
  }

  const content = readFileSync(fullPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }

    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (key && process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

function splitSqlStatements(sql: string): string[] {
  const withoutComments = sql
    .split(/\r?\n/)
    .map((line) => (line.trimStart().startsWith('--') ? '' : line))
    .join('\n');

  return withoutComments
    .split(';')
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function main(): Promise<void> {
  loadEnvFileIfPresent('.env.local');
  loadEnvFileIfPresent('.env');

  const schemaPath = resolve(process.cwd(), 'db/schema.sql');
  const schemaSql = readFileSync(schemaPath, 'utf8');
  const statements = splitSqlStatements(schemaSql);

  const client = getDbClient();

  try {
    for (const statement of statements) {
      if (/^PRAGMA\b/i.test(statement)) {
        try {
          await client.execute(statement);
        } catch {
          // Algunos endpoints HTTP remotos de Turso/libSQL ignoran PRAGMA.
        }
        continue;
      }

      await client.execute(statement);
    }

    console.log(
      `Esquema inicializado correctamente (${statements.length} sentencias ejecutadas).`
    );
  } finally {
    resetDbClientForTests();
  }
}

main().catch((error: unknown) => {
  console.error('Error al inicializar la base de datos:', error);
  process.exit(1);
});
