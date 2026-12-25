import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { BoardValidationError, createBoard } from '@/lib/boards';
import { getAppBaseUrl } from '@/lib/env';
import { adminCreateBoardSchema, getFirstZodError } from '@/lib/validation';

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

    const parsed = adminCreateBoardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const board = await createBoard(
      {
        title: parsed.data.title,
        theme: parsed.data.theme,
        ownerPassword: parsed.data.ownerPassword,
        customSlug: parsed.data.slug,
        unlockAt: parsed.data.unlockAt,
      },
      getAppBaseUrl(request.url),
      { allowCustomUnlockAt: true }
    );

    return NextResponse.json(board, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    if (error instanceof BoardValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    console.error('Error en POST /api/admin/boards:', error);
    return NextResponse.json(
      { error: 'Error interno al crear el mural.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
