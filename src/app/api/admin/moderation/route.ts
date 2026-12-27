import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import {
  adminAddCustomModerationTerm,
  adminEnableAllModerationFilters,
  adminRemoveCustomModerationTerm,
  adminSetGlobalModerationEnabled,
  adminToggleCardModerationOverride,
  adminToggleModerationTerm,
  BoardValidationError,
  getAdminModerationOverview,
} from '@/lib/boards';
import { adminModerationActionSchema, getFirstZodError } from '@/lib/validation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_CACHE_HEADERS = {
  'Cache-Control': 'private, no-cache, no-store, max-age=0, must-revalidate',
  Pragma: 'no-cache',
} as const;

export async function GET(request: NextRequest) {
  const denied = requireAdmin(request);
  if (denied) {
    return denied;
  }

  try {
    const overview = await getAdminModerationOverview();
    return NextResponse.json(overview, {
      status: 200,
      headers: NO_CACHE_HEADERS,
    });
  } catch (error: unknown) {
    console.error('Error en GET /api/admin/moderation:', error);
    return NextResponse.json(
      { error: 'Error interno al analizar mensajes y filtros de ofensas.' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}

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
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const parsed = adminModerationActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: getFirstZodError(parsed.error) },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }

    const input = parsed.data;
    let overview;

    switch (input.action) {
      case 'enable_all_filters':
        overview = await adminEnableAllModerationFilters();
        break;
      case 'set_global_enabled':
        overview = await adminSetGlobalModerationEnabled(input.enabled);
        break;
      case 'toggle_term':
        overview = await adminToggleModerationTerm(input.termId, input.enabled);
        break;
      case 'toggle_card_override': {
        overview = await adminToggleCardModerationOverride(
          input.cardId,
          input.matchKey,
          input.disabled
        );
        if (!overview) {
          return NextResponse.json(
            { error: 'Tarjeta no encontrada.' },
            { status: 404, headers: NO_CACHE_HEADERS }
          );
        }
        break;
      }
      case 'add_custom_term':
        overview = await adminAddCustomModerationTerm(input.term);
        break;
      case 'remove_custom_term':
        overview = await adminRemoveCustomModerationTerm(input.termId);
        break;
    }

    return NextResponse.json(overview, {
      status: 200,
      headers: NO_CACHE_HEADERS,
    });
  } catch (error: unknown) {
    if (error instanceof BoardValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: NO_CACHE_HEADERS }
      );
    }

    console.error('Error en POST /api/admin/moderation:', error);
    return NextResponse.json(
      { error: 'Error interno al actualizar el filtro de ofensas.' },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
