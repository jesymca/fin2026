import { ImageResponse } from 'next/og';
import { getBoardDetail } from '@/lib/boards';
import { getNewYearBackdropDataUri, sanitizeOgText } from '@/lib/og-backdrop';
import type { BoardTheme } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const size = {
  width: 405,
  height: 720,
};
export const contentType = 'image/png';

interface OgProps {
  params: Promise<{ slug: string }>;
}

const OG_THEME_TINT: Record<
  BoardTheme,
  {
    scrim: string;
    border: string;
    accent: string;
    pillBg: string;
  }
> = {
  'gold-night': {
    scrim:
      'linear-gradient(180deg, rgba(6,10,22,0.88) 0%, rgba(10,14,28,0.68) 46%, rgba(8,12,24,0.38) 76%, rgba(6,9,18,0.86) 100%)',
    border: 'rgba(245, 196, 81, 0.6)',
    accent: '#fde68a',
    pillBg: 'rgba(245, 196, 81, 0.18)',
  },
  'midnight-blue': {
    scrim:
      'linear-gradient(180deg, rgba(4,14,38,0.9) 0%, rgba(8,24,58,0.7) 46%, rgba(7,20,46,0.42) 76%, rgba(4,12,30,0.88) 100%)',
    border: 'rgba(147, 197, 253, 0.6)',
    accent: '#bae6fd',
    pillBg: 'rgba(147, 197, 253, 0.2)',
  },
  'warm-spark': {
    scrim:
      'linear-gradient(180deg, rgba(28,8,16,0.9) 0%, rgba(44,14,24,0.7) 46%, rgba(36,12,18,0.42) 76%, rgba(22,6,12,0.88) 100%)',
    border: 'rgba(251, 146, 60, 0.6)',
    accent: '#fed7aa',
    pillBg: 'rgba(251, 146, 60, 0.2)',
  },
  'minimal-white': {
    scrim:
      'linear-gradient(180deg, rgba(16,14,12,0.86) 0%, rgba(28,24,18,0.68) 46%, rgba(20,16,12,0.4) 76%, rgba(12,10,8,0.86) 100%)',
    border: 'rgba(253, 230, 138, 0.65)',
    accent: '#fef3c7',
    pillBg: 'rgba(253, 230, 138, 0.2)',
  },
};

export default async function Image({ params }: OgProps) {
  const { slug } = await params;

  let boardTitle = 'Tu amigo';
  let themeId: BoardTheme = 'gold-night';
  let cardCount = 0;
  let found = false;

  try {
    const board = await getBoardDetail(slug);
    if (board) {
      found = true;
      boardTitle = board.title;
      themeId = board.theme in OG_THEME_TINT ? board.theme : 'gold-night';
      cardCount = board.cardCount;
    }
  } catch {
    found = false;
  }

  const palette = OG_THEME_TINT[themeId];
  const safeName = sanitizeOgText(boardTitle, 'Tu amigo');
  const backdropUri = getNewYearBackdropDataUri();
  const countText =
    cardCount === 1
      ? '1 tarjeta recibida'
      : `${cardCount} tarjetas recibidas`;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          position: 'relative',
          background: 'linear-gradient(180deg, #070b16 0%, #11182c 55%, #1d150b 100%)',
          color: '#fffbeb',
          fontFamily: 'sans-serif',
          overflow: 'hidden',
        }}
      >
        {/* Full-bleed vertical New Year illustration */}
        {backdropUri ? (
          <img
            src={backdropUri}
            alt=""
            width={405}
            height={720}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
            }}
          />
        ) : null}

        {/* Theme atmospheric scrim */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            background: palette.scrim,
          }}
        />

        {/* Festive frame */}
        <div
          style={{
            position: 'absolute',
            top: '14px',
            left: '14px',
            right: '14px',
            bottom: '14px',
            borderRadius: '18px',
            border: `1.5px solid ${palette.border}`,
            display: 'flex',
          }}
        />

        {/* Foreground layout */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '36px 28px 32px',
            textAlign: 'center',
          }}
        >
          {/* Top badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              borderRadius: '999px',
              background: palette.pillBg,
              border: `1px solid ${palette.border}`,
              color: palette.accent,
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.9px',
            }}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
            </svg>
            <span>TARJETAS DE FIN DE AÑO · 2026 - 2027</span>
          </div>

          {/* Center Invitation */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
              marginTop: '-88px',
              width: '100%',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: '18px',
                fontWeight: 800,
                letterSpacing: '1.5px',
                color: palette.accent,
              }}
            >
              {found ? 'DÉJALE UN MENSAJE A' : 'CREA TU MURO DE'}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: safeName.length > 26 ? '30px' : safeName.length > 16 ? '36px' : '42px',
                fontWeight: 800,
                lineHeight: 1.06,
                color: '#ffffff',
                textShadow: '0 4px 18px rgba(0,0,0,0.75)',
                maxWidth: '340px',
              }}
            >
              {found ? safeName.toUpperCase() : 'FIN DE AÑO 2026'}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: '15px',
                lineHeight: 1.38,
                color: '#fef3c7',
                maxWidth: '320px',
                marginTop: '2px',
              }}
            >
              {found
                ? 'Escribe un deseo o recuerdo especial. Solo podrá leerlo el 31 de diciembre al sonar el cañonazo.'
                : 'Recibe mensajes privados de Fin de Año para abrir el 31 al sonar el cañonazo.'}
            </div>

            {/* Count pill */}
            {found ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  marginTop: '6px',
                  padding: '9px 18px',
                  borderRadius: '999px',
                  background: 'linear-gradient(90deg, #fbbf24 0%, #fde68a 50%, #f59e0b 100%)',
                  color: '#090d16',
                  fontSize: '14px',
                  fontWeight: 800,
                }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#090d16"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <span>{countText} · Toca para escribir</span>
              </div>
            ) : null}
          </div>

          {/* Bottom URL */}
          <div
            style={{
              display: 'flex',
              padding: '7px 16px',
              borderRadius: '999px',
              background: 'rgba(6, 10, 22, 0.82)',
              border: `1px solid ${palette.border}`,
              color: palette.accent,
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            https://fin2026-2027.vercel.app/
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300',
      },
    }
  );
}
