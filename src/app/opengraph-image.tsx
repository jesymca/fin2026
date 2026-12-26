import { ImageResponse } from 'next/og';
import { getNewYearBackdropDataUri } from '@/lib/og-backdrop';

export const runtime = 'nodejs';
export const dynamic = 'force-static';
export const alt = 'Tarjetas de Fin de Año · Crea tu Muro de Mensajes 2026 - 2027';
export const size = {
  width: 405,
  height: 720,
};
export const contentType = 'image/png';

export default function Image() {
  const backdropUri = getNewYearBackdropDataUri();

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

        {/* Legibility atmospheric scrim */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: 'flex',
            background:
              'linear-gradient(180deg, rgba(6,10,22,0.88) 0%, rgba(7,12,25,0.68) 46%, rgba(8,12,24,0.38) 76%, rgba(6,9,18,0.82) 100%)',
          }}
        />

        {/* Golden festive border */}
        <div
          style={{
            position: 'absolute',
            top: '14px',
            left: '14px',
            right: '14px',
            bottom: '14px',
            borderRadius: '18px',
            border: '1.5px solid rgba(245, 196, 81, 0.55)',
            display: 'flex',
          }}
        />

        {/* Content */}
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
          {/* Top festive badge */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              padding: '7px 14px',
              borderRadius: '999px',
              background: 'rgba(245, 196, 81, 0.18)',
              border: '1px solid rgba(245, 196, 81, 0.55)',
              color: '#fde68a',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '1px',
            }}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#fde68a"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
            </svg>
            <span>FIN DE AÑO · 2026 - 2027</span>
          </div>

          {/* Center Hero Typography */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '14px',
              marginTop: '-86px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: '35px',
                fontWeight: 800,
                lineHeight: 1.08,
                color: '#fffbeb',
                textShadow: '0 4px 18px rgba(0, 0, 0, 0.65)',
              }}
            >
              CREA TU MURO DE MENSAJES DE FIN DE AÑO
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'center',
                textAlign: 'center',
                fontSize: '16px',
                lineHeight: 1.4,
                color: '#fef3c7',
                maxWidth: '330px',
              }}
            >
              Recibe tarjetas privadas de tus amigos y familia. Se abren el 31
              de diciembre al sonar el cañonazo.
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginTop: '8px',
                padding: '10px 20px',
                borderRadius: '999px',
                background: 'linear-gradient(90deg, #fbbf24 0%, #fde68a 50%, #f59e0b 100%)',
                color: '#090d16',
                fontSize: '15px',
                fontWeight: 800,
              }}
            >
              Crea el tuyo gratis ahora
            </div>
          </div>

          {/* Bottom URL Pill */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <div
              style={{
                display: 'flex',
                padding: '7px 16px',
                borderRadius: '999px',
                background: 'rgba(6, 10, 22, 0.82)',
                border: '1px solid rgba(245, 196, 81, 0.45)',
                color: '#fde68a',
                fontSize: '13px',
                fontWeight: 700,
              }}
            >
              https://fin2026-2027.vercel.app/
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
