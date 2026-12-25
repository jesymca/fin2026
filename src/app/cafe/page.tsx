import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Coffee, Heart, KeyRound, Sparkles } from 'lucide-react';
import { AuthorFooter } from '@/components/AuthorFooter';
import { CafePaymentCards } from '@/components/CafePaymentCards';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';
import { CAFE_PAYMENT_DATA } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Invítame un café · Apoyar a José Herrera',
  description:
    'Apoya el proyecto Tarjetas de Fin de Año hecho por José Herrera mediante Pago Móvil (Venezuela) o USDT (ERC-20).',
};

export default function CafePage() {
  const { authorName } = CAFE_PAYMENT_DATA;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#080c17] text-amber-50">
      <FestiveBackdrop theme="gold-night" variant="cafe" />

      <main className="relative z-10 mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-8 sm:px-6 sm:pt-10">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Crear un mural</span>
          </Link>

          <Link
            href="/abrir"
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Abrir mi mural</span>
          </Link>
        </div>

        {/* Heartfelt Thank-You Header */}
        <header className="mx-auto mt-8 max-w-2xl text-center sm:mt-10">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-rose-500/20 text-amber-200 shadow-lg">
            <Coffee className="h-7 w-7" aria-hidden="true" />
          </div>

          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-xs font-semibold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Feliz Navidad y Próspero 2027</span>
          </p>

          <h1 className="font-display mt-3 text-3xl leading-tight font-semibold text-amber-50 sm:text-4xl">
            Invítame un café
          </h1>

          <p className="mt-3 text-sm leading-relaxed text-amber-100/80 sm:text-base">
            ¡Gracias de corazón por usar{' '}
            <strong className="text-amber-200">Tarjetas de Fin de Año</strong>!
            Si esta cápsula te ayudó a reunir buenos deseos con tu familia o
            amistades, puedes apoyar su mantenimiento con cualquiera de estas dos
            opciones.
          </p>

          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200 sm:text-sm">
            <Heart className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            <span>Con gratitud, {authorName}</span>
          </p>
        </header>

        <div className="mt-8 sm:mt-10">
          <CafePaymentCards />
        </div>

        {/* Bottom CTA buttons */}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Crear un mural</span>
          </Link>
          <Link
            href="/abrir"
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-6 py-3 text-sm font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            <span>Abrir mi mural</span>
          </Link>
        </div>
      </main>

      <AuthorFooter theme="gold-night" />
    </div>
  );
}
