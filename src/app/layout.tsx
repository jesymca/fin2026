import type { Metadata, Viewport } from 'next';
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

function resolveMetadataBase(): URL {
  const raw = process.env.APP_BASE_URL?.trim();
  if (!raw) {
    return new URL('https://fin2026-2027.vercel.app');
  }
  try {
    return new URL(raw);
  } catch {
    return new URL('https://fin2026-2027.vercel.app');
  }
}

export const metadata: Metadata = {
  metadataBase: resolveMetadataBase(),
  title: {
    default: 'Tarjetas de Fin de Año · Cápsula Infinita 2026 — 2027',
    template: '%s · Tarjetas de Fin de Año',
  },
  description:
    'Crea tu muro festivo con movimiento infinito para recibir mensajes privados de Fin de Año y abrirlos el 31 de diciembre al sonar el cañonazo. Hecho por José Herrera.',
  openGraph: {
    type: 'website',
    locale: 'es_VE',
    siteName: 'Tarjetas de Fin de Año',
    title: 'Crea tu Muro de Mensajes de Fin de Año · 2026 — 2027',
    description:
      'Recibe tarjetas privadas de tus amigos y familia para abrir el 31 de diciembre al sonar el cañonazo y compartirlas en tus Estados de WhatsApp.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Crea tu Muro de Mensajes de Fin de Año · 2026 — 2027',
    description:
      'Recibe tarjetas privadas de tus amigos y familia para abrir el 31 de diciembre al sonar el cañonazo.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#080c17',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${fraunces.variable} ${plusJakartaSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#080c17] font-sans text-amber-50 antialiased">
        {children}
      </body>
    </html>
  );
}
