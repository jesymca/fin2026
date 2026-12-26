import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import {
  adminDeleteBoard,
  adminUpdateBoard,
  BoardValidationError,
  getAdminBoardDetail,
} from '@/lib/boards';
import { adminUpdateBoardSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

  try {
    const { id } = await context.params;
    const board = await getAdminBoardDetail(id);
    if (!board) {
      return NextResponse.json(
        { error: 'Mural no encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(board, {
      status: 200,
      headers: {
        'Cache-Control': 'private, no-cache, no-store, max-age=0, must-revalidate',
        Pragma: 'no-cache',
      },
    });
  } catch (error: unknown) {
    console.error('Error en GET /api/admin/boards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al obtener el mural.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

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

    const parsed = adminUpdateBoardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const updated = await adminUpdateBoard(id, parsed.data);
    if (!updated) {
      return NextResponse.json(
        { error: 'Mural no encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(updated, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    if (error instanceof BoardValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    console.error('Error en PATCH /api/admin/boards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al actualizar el mural.' },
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
    const deleted = await adminDeleteBoard(id);
    if (!deleted) {
      return NextResponse.json(
        { error: 'Mural no encontrado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      { ok: true, id },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error: unknown) {
    console.error('Error en DELETE /api/admin/boards/[id]:', error);
    return NextResponse.json(
      { error: 'Error interno al eliminar el mural.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
