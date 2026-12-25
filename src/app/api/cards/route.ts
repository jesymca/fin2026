import { NextRequest, NextResponse } from 'next/server';
import { createCard } from '@/lib/boards';
import { extractClientIp } from '@/lib/rate-limit';
import { createCardSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

    const parsed = createCardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return NextResponse.json(
        { error: 'Solicitud inválida' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const clientIp = extractClientIp(request.headers);
    const ownerCode = request.headers.get('x-owner-code') ?? undefined;
    const result = await createCard(
      {
        slug: parsed.data.slug,
        senderName: parsed.data.senderName,
        message: parsed.data.message,
        style: parsed.data.style,
      },
      clientIp,
      undefined,
      ownerCode
    );

    if (!result.ok) {
      const status =
        result.code === 'RATE_LIMITED'
          ? 429
          : result.code === 'FORBIDDEN'
            ? 403
            : 404;
      return NextResponse.json(
        { error: result.error },
        { status, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(result, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error: unknown) {
    console.error('Error en POST /api/cards:', error);
    return NextResponse.json(
      { error: 'Error interno al enviar la tarjeta.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
