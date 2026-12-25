import { NextRequest, NextResponse } from 'next/server';
import {
  ADMIN_SESSION_COOKIE,
  getAdminConfig,
  verifyAdminCredentials,
} from '@/lib/admin-auth';
import { createAdminSessionToken } from '@/lib/crypto';
import { adminLoginSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ADMIN_COOKIE_MAX_AGE_SECONDS = 12 * 60 * 60;

export async function POST(request: NextRequest) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Cuerpo JSON inválido.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const authResult = verifyAdminCredentials(
      parsed.data.username,
      parsed.data.password
    );

    if (authResult === 'NOT_CONFIGURED') {
      return NextResponse.json(
        { error: 'El panel superadmin no está configurado en el servidor.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (authResult === 'INVALID') {
      return NextResponse.json(
        { error: 'Usuario o clave incorrectos.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const config = getAdminConfig();
    if (!config) {
      return NextResponse.json(
        { error: 'El panel superadmin no está configurado en el servidor.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const token = createAdminSessionToken(config.username, config.signingKey);
    const response = NextResponse.json(
      { ok: true, username: config.username },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );

    response.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: process.env.NODE_ENV === 'production',
      maxAge: ADMIN_COOKIE_MAX_AGE_SECONDS,
    });

    return response;
  } catch (error: unknown) {
    console.error('Error en POST /api/admin/login:', error);
    return NextResponse.json(
      { error: 'Error interno al iniciar sesión.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
