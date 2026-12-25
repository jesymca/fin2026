import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { verifyAdminSessionToken, verifySecret } from './crypto';
import { getCodeSalt, getSuperAdminPassword, getSuperAdminUser } from './env';

export const ADMIN_SESSION_COOKIE = 'fin2026_admin_session';

export interface AdminConfig {
  username: string;
  password: string;
  signingKey: string;
}

export function getAdminConfig(): AdminConfig | null {
  const username = getSuperAdminUser();
  const password = getSuperAdminPassword();
  if (!username || !password) {
    return null;
  }

  try {
    const salt = getCodeSalt();
    const signingKey = createHash('sha256')
      .update(`fin2026-admin-session:${salt}:${password}`, 'utf8')
      .digest('hex');

    return {
      username,
      password,
      signingKey,
    };
  } catch {
    return null;
  }
}

export function verifyAdminCredentials(
  username: string,
  password: string
): 'NOT_CONFIGURED' | 'INVALID' | 'OK' {
  const config = getAdminConfig();
  if (!config) {
    return 'NOT_CONFIGURED';
  }

  const userMatches = verifySecret(username.trim(), config.username);
  const passwordMatches = verifySecret(password, config.password);

  return userMatches && passwordMatches ? 'OK' : 'INVALID';
}

export function isAdminAuthenticated(request: NextRequest): boolean {
  const config = getAdminConfig();
  if (!config) {
    return false;
  }

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(token, config.username, config.signingKey);
}

export function requireAdmin(request: NextRequest): NextResponse | null {
  const config = getAdminConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'El panel superadmin no está configurado en el servidor.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!verifyAdminSessionToken(token, config.username, config.signingKey)) {
    return NextResponse.json(
      { error: 'No autorizado.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return null;
}
