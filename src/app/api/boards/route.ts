import { NextRequest, NextResponse } from 'next/server';
import {
  BoardValidationError,
  createBoard,
  listPublicBoards,
} from '@/lib/boards';
import { DEFAULT_UNLOCK_MS } from '@/lib/constants';
import { getAppBaseUrl } from '@/lib/env';
import { checkBoardRateLimit, extractClientIp } from '@/lib/rate-limit';
import { createBoardSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const boards = await listPublicBoards();
    return NextResponse.json(
      { boards },
      {
        status: 200,
        headers: {
          'Cache-Control': 'no-cache, no-store, max-age=0, must-revalidate',
        },
      }
    );
  } catch (error: unknown) {
    console.error('Error en GET /api/boards:', error);
    return NextResponse.json(
      { error: 'Error interno al listar los murales.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}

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

    const parsed = createBoardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const clientIp = extractClientIp(request.headers);
    const rateLimit = await checkBoardRateLimit(clientIp);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error:
            'Has alcanzado el límite diario de murales creados desde tu conexión.',
        },
        { status: 429, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const baseUrl = getAppBaseUrl(request.url);
    const board = await createBoard(
      {
        title: parsed.data.title,
        theme: parsed.data.theme,
        ownerPassword: parsed.data.ownerPassword,
        unlockAt: DEFAULT_UNLOCK_MS,
      },
      baseUrl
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

    console.error('Error en POST /api/boards:', error);
    return NextResponse.json(
      { error: 'Error interno al crear el mural.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
