import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import {
  adminDeleteCard,
  adminUpdateCard,
  BoardValidationError,
} from '@/lib/boards';
import { adminUpdateCardSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

  try {
    const { id } = await context.params;

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Cuerpo JSON inválido.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const parsed = adminUpdateCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const updated = await adminUpdateCard(id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: 'Tarjeta no encontrada.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { ok: true, card: updated },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    if (error instanceof BoardValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    console.error('Error en PATCH /api/admin/cards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al actualizar la tarjeta.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

  try {
    const { id } = await context.params;
    const deleted = await adminDeleteCard(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Tarjeta no encontrada.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { ok: true, id },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    console.error('Error en DELETE /api/admin/cards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al eliminar la tarjeta.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
