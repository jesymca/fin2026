import { NextRequest, NextResponse } from 'next/server';
import { toggleCardHidden } from '@/lib/boards';
import { getFirstZodError, patchCardSchema } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ownerCode = request.headers.get('x-owner-code');
    if (!ownerCode || !ownerCode.trim()) {
      return NextResponse.json(
        { error: 'Código privado requerido.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const { id } = await context.params;

    let rawBody: unknown = {};
    const bodyText = await request.text();
    if (bodyText.trim().length > 0) {
      try {
        rawBody = JSON.parse(bodyText);
      } catch {
        return NextResponse.json(
          { error: 'Cuerpo JSON inválido.' },
          { status: 400, headers: { 'Cache-Control': 'no-store' } }
        );
      }
    }

    const parsed = patchCardSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await toggleCardHidden(id, ownerCode, parsed.data.isHidden);
    if (result === 'UNAUTHORIZED') {
      return NextResponse.json(
        { error: 'Código privado inválido.' },
        { status: 401, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (result === 'NOT_FOUND') {
      return NextResponse.json(
        { error: 'Tarjeta o mural no encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    console.error('Error en PATCH /api/cards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al actualizar la tarjeta.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
