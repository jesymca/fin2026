import { ImageResponse } from 'next/og';
import { getBoardDetail } from '@/lib/boards';
import { THEME_META } from '@/lib/constants';
import type { BoardTheme } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

interface OgProps {
  params: Promise<{ slug: string }>;
}

const OG_PALETTE: Record<
  BoardTheme,
  {
    bgFrom: string;
    bgTo: string;
    border: string;
    text: string;
    muted: string;
    accent: string;
    pillBg: string;
  }
> = {
  'gold-night': {
    bgFrom: '#080c17',
    bgTo: '#241c0d',
    border: 'rgba(245, 196, 81, 0.45)',
    text: '#fffbeb',
    muted: 'rgba(254, 243, 199, 0.78)',
    accent: '#f5c451',
    pillBg: 'rgba(245, 196, 81, 0.16)',
  },
  'midnight-blue': {
    bgFrom: '#061126',
    bgTo: '#1e3a5f',
    border: 'rgba(147, 197, 253, 0.45)',
    text: '#f0f9ff',
    muted: 'rgba(224, 242, 254, 0.78)',
    accent: '#93c5fd',
    pillBg: 'rgba(147, 197, 253, 0.16)',
  },
  'warm-spark': {
    bgFrom: '#170910',
    bgTo: '#471d14',
    border: 'rgba(251, 146, 60, 0.45)',
    text: '#fff7ed',
    muted: 'rgba(255, 237, 213, 0.8)',
    accent: '#fb923c',
    pillBg: 'rgba(251, 146, 60, 0.16)',
  },
  'minimal-white': {
    bgFrom: '#fcfaf5',
    bgTo: '#eadec5',
    border: 'rgba(180, 83, 9, 0.35)',
    text: '#1c1917',
    muted: 'rgba(41, 37, 36, 0.76)',
    accent: '#b45309',
    pillBg: 'rgba(180, 83, 9, 0.12)',
  },
};

export default async function Image({ params }: OgProps) {
  const { slug } = await params;

  let boardTitle = 'Mural de Tarjetas de Fin de Año';
  let themeId: BoardTheme = 'gold-night';
  let cardCount = 0;
  let isUnlocked = false;
  let found = false;

  try {
    const board = await getBoardDetail(slug);
    if (board) {
      found = true;
      boardTitle = board.title;
      themeId = board.theme in OG_PALETTE ? board.theme : 'gold-night';
      cardCount = board.cardCount;
      isUnlocked = board.isUnlocked;
    }
  } catch {
    found = false;
  }

  const palette = OG_PALETTE[themeId];
  const sanitizeOgText = (text: string, fallback: string) => {
    const cleaned = text
      .replace(/[^\p{L}\p{N}\p{P}\p{Z}]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned || fallback;
  };
  const safeBoardTitle = sanitizeOgText(boardTitle, 'Mural de Fin de Año');
  const themeLabel = THEME_META[themeId]?.label ?? 'Noche Dorada';
  const countText =
    cardCount === 1
      ? '1 tarjeta guardada'
      : `${cardCount} tarjetas guardadas`;
  const ctaText = !found
    ? 'Crea tu cápsula de Fin de Año 2026 - 2027'
    : isUnlocked
      ? '¡Cápsula abierta! Entra a leer los deseos'
      : 'Déjame tu tarjeta sellada antes de medianoche';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '54px 64px',
          background: `linear-gradient(135deg, ${palette.bgFrom} 0%, ${palette.bgTo} 100%)`,
          color: palette.text,
          fontFamily: 'Georgia, serif',
          position: 'relative',
        }}
      >
        {/* Outer frame */}
        <div
          style={{
            position: 'absolute',
            top: '24px',
            left: '24px',
            right: '24px',
            bottom: '24px',
            border: `2px solid ${palette.border}`,
            borderRadius: '28px',
            display: 'flex',
          }}
        />

        {/* Header Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
          }}
        >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '10px 22px',
                borderRadius: '999px',
                background: palette.pillBg,
                border: `1px solid ${palette.border}`,
                fontSize: '22px',
                fontFamily: 'sans-serif',
                fontWeight: 700,
                color: palette.accent,
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke={palette.accent}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
              </svg>
              <span>TARJETAS DE FIN DE AÑO · 2026 - 2027</span>
            </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: '22px',
              fontFamily: 'sans-serif',
              color: palette.muted,
            }}
          >
            {themeLabel}
          </div>
        </div>

        {/* Center Title */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            justifyContent: 'center',
            gap: '20px',
            paddingRight: '40px',
          }}
        >
          <div
            style={{
              display: 'flex',
              fontSize: safeBoardTitle.length > 42 ? '52px' : '64px',
              fontWeight: 700,
              lineHeight: 1.12,
              color: palette.text,
            }}
          >
            {safeBoardTitle}
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: '28px',
              fontFamily: 'sans-serif',
              color: palette.muted,
            }}
          >
            {ctaText}
          </div>
        </div>

        {/* Footer Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            borderTop: `1px solid ${palette.border}`,
            paddingTop: '24px',
            fontFamily: 'sans-serif',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              fontSize: '24px',
              fontWeight: 700,
              color: palette.accent,
            }}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke={palette.accent}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
            </svg>
            <span>{found ? countText : 'Cápsula infinita de Fin de Año'}</span>
          </div>

          <div
            style={{
              display: 'flex',
              fontSize: '22px',
              color: palette.muted,
            }}
          >
            Hecho por José Herrera
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
