import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { getAdminOverview } from '@/lib/boards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

  try {
    const overview = await getAdminOverview();
    return NextResponse.json(overview, {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-cache, no-store, max-age=0, must-revalidate',
        Pragma: 'no-cache',
      },
    });
  } catch (error: unknown) {
    console.error('Error en GET /api/admin/overview:', error);
    return NextResponse.json(
      { error: 'Error interno al cargar el resumen administrativo.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
