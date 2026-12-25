import { NextRequest, NextResponse } from 'next/server';
import { cleanupExpiredBoards } from '@/lib/boards';
import { verifySecret } from '@/lib/crypto';
import { getCronSecret } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function extractBearerToken(headerValue: string | null): string | null {
  if (!headerValue) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(headerValue.trim());
  return match ? match[1].trim() : null;
}

async function handleCleanup(request: NextRequest) {
  try {
    const expectedSecret = getCronSecret();
    if (!expectedSecret) {
      return NextResponse.json(
        { error: 'CRON_SECRET no está configurado en el servidor.' },
        { status: 500, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const bearerToken = extractBearerToken(request.headers.get('authorization'));
    const headerToken = request.headers.get('x-cron-secret')?.trim() || null;

    const isAuthorized =
      verifySecret(bearerToken, expectedSecret) ||
      verifySecret(headerToken, expectedSecret);

    if (!isAuthorized) {
      return NextResponse.json(
        { error: 'No autorizado.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const counts = await cleanupExpiredBoards();

    return NextResponse.json(
      { ok: true, ...counts },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    console.error('Error en /api/cron/cleanup:', error);
    return NextResponse.json(
      { error: 'Error interno al limpiar murales expirados.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function GET(request: NextRequest) {
  return handleCleanup(request);
}

export async function POST(request: NextRequest) {
  return handleCleanup(request);
}
