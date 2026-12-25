const DEV_FALLBACK_CODE_SALT = 'dev-local-fin2026-salt-change-me';
const DEV_FALLBACK_DB_URL = 'file:./local-dev.db';
const DEV_FALLBACK_BASE_URL = 'http://localhost:3000';

export function isVercelRuntime(): boolean {
  return process.env.VERCEL === '1';
}

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === 'production' || isVercelRuntime();
}

export function getTursoDatabaseUrl(): string {
  const testUrl = process.env.TURSO_TEST_DB_URL?.trim();
  if (testUrl && !isVercelRuntime()) {
    return testUrl;
  }

  const url = process.env.TURSO_DATABASE_URL?.trim();
  if (url) {
    return url;
  }

  if (isProductionEnv()) {
    throw new Error(
      'TURSO_DATABASE_URL no está configurada. Define TURSO_DATABASE_URL en las variables de entorno de producción.'
    );
  }

  return DEV_FALLBACK_DB_URL;
}

export function getTursoAuthToken(): string | undefined {
  const token = process.env.TURSO_AUTH_TOKEN?.trim();
  return token ? token : undefined;
}

export function getCodeSalt(): string {
  const rawSalt = process.env.CODE_SALT;
  if (rawSalt !== undefined) {
    const trimmed = rawSalt.trim();
    if (!trimmed) {
      throw new Error('CODE_SALT no puede estar vacío.');
    }
    return trimmed;
  }

  if (process.env.NODE_ENV !== 'production' || !isVercelRuntime()) {
    return DEV_FALLBACK_CODE_SALT;
  }

  throw new Error(
    'CODE_SALT es obligatorio en producción. Configura CODE_SALT en las variables de entorno.'
  );
}

export function getCronSecret(): string | undefined {
  const secret = process.env.CRON_SECRET?.trim();
  return secret ? secret : undefined;
}

export function getSuperAdminUser(): string | undefined {
  const user = process.env.USERSUPERADMIN?.trim();
  return user ? user : undefined;
}

export function getSuperAdminPassword(): string | undefined {
  const password = process.env.CLAVESUPERADMIN?.trim();
  return password ? password : undefined;
}

export function getAppBaseUrl(requestUrl?: string): string {
  const configured = process.env.APP_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  if (requestUrl) {
    try {
      return new URL(requestUrl).origin;
    } catch {
      // Ignora URLs relativas o malformadas y continúa con los siguientes fallbacks.
    }
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    const normalized = vercelUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    return `https://${normalized}`;
  }

  return DEV_FALLBACK_BASE_URL;
}
