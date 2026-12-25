import { NextRequest, NextResponse } from 'next/server';
import { getBoardDetail } from '@/lib/boards';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const ownerCode = request.headers.get('x-owner-code') ?? undefined;

    const board = await getBoardDetail(slug, ownerCode);
    if (!board) {
      return NextResponse.json(
        { error: 'Mural no encontrado o expirado.' },
        { status: 404, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(board, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    console.error('Error en GET /api/boards/[slug]:', error);
    return NextResponse.json(
      { error: 'Error interno al obtener el mural.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
