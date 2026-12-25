import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { adminPurgeSystem } from '@/lib/boards';
import { adminPurgeSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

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

    const parsed = adminPurgeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (parsed.data.mode === 'all' && parsed.data.confirm !== 'BORRAR TODO') {
      return NextResponse.json(
        {
          error:
            'Confirmación requerida: envía confirm="BORRAR TODO" para purgar todos los datos.',
        },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await adminPurgeSystem(parsed.data.mode);

    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    console.error('Error en POST /api/admin/purge:', error);
    return NextResponse.json(
      { error: 'Error interno al ejecutar la purga.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
