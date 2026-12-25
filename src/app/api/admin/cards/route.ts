import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { adminCreateCard, BoardValidationError } from '@/lib/boards';
import { adminCreateCardSchema, getFirstZodError } from '@/lib/validation';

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

    const parsed = adminCreateCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const card = await adminCreateCard(parsed.data);
    if (!card) {
      return NextResponse.json(
        { error: 'Mural no encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { ok: true, card },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    if (error instanceof BoardValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    console.error('Error en POST /api/admin/cards:', error);
    return NextResponse.json(
      { error: 'Error interno al crear la tarjeta.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
