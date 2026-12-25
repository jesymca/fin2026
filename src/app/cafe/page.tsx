import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowLeft,
  Coffee,
  Heart,
  KeyRound,
  Smartphone,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { AuthorFooter } from '@/components/AuthorFooter';
import { CopyButton } from '@/components/CopyButton';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';
import { CAFE_PAYMENT_DATA } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Invítame un café · Apoyar a José Herrera',
  description:
    'Apoya el proyecto Tarjetas de Fin de Año hecho por José Herrera mediante Pago Móvil (Venezuela) o USDT (ERC-20).',
};

export default function CafePage() {
  const { pagoMovil, usdt, authorName } = CAFE_PAYMENT_DATA;
  const fullPagoMovilText = `Banco: ${pagoMovil.bankCode}\nCédula: ${pagoMovil.idNumber}\nTeléfono: ${pagoMovil.phone}`;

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

        {/* Exact 2 Payment Cards */}
        <section
          aria-label="Opciones de apoyo"
          className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 sm:mt-10"
        >
          {/* Opción 1 — Pago Móvil (solo Venezuela) */}
          <article className="flex min-w-0 flex-col justify-between rounded-3xl border border-amber-300/30 bg-[#0d1426]/90 p-5 shadow-2xl backdrop-blur-md sm:p-6">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
                    <Smartphone className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                      Opción 1
                    </span>
                    <h2 className="font-display text-xl font-semibold text-amber-50">
                      Pago Móvil
                    </h2>
                  </div>
                </div>

                <CopyButton
                  text={fullPagoMovilText}
                  label="Copiar todo"
                  variant="gold"
                  size="sm"
                />
              </div>

              <div className="mt-5 space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-amber-100/65">
                      Banco
                    </p>
                    <p className="font-mono text-xs leading-snug font-semibold break-words text-amber-50 sm:text-sm">
                      {pagoMovil.bankLabel}
                    </p>
                  </div>
                  <CopyButton
                    text={pagoMovil.bankCode}
                    label="Copiar"
                    ariaLabel={`Copiar código de banco ${pagoMovil.bankCode}`}
                    variant="subtle"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-amber-100/65">
                      Cédula
                    </p>
                    <p className="font-mono text-sm font-semibold text-amber-50">
                      {pagoMovil.idNumber}
                    </p>
                  </div>
                  <CopyButton
                    text={pagoMovil.idNumber}
                    label="Copiar"
                    ariaLabel={`Copiar cédula ${pagoMovil.idNumber}`}
                    variant="subtle"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-amber-100/65">
                      Teléfono
                    </p>
                    <p className="font-mono text-sm font-semibold text-amber-50">
                      {pagoMovil.phone}
                    </p>
                  </div>
                  <CopyButton
                    text={pagoMovil.phone}
                    label="Copiar"
                    ariaLabel={`Copiar teléfono ${pagoMovil.phone}`}
                    variant="subtle"
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-center text-xs font-medium text-amber-100/90">
              {pagoMovil.notice}
            </p>
          </article>

          {/* Opción 2 — USDT Internacional (ERC-20) */}
          <article className="flex min-w-0 flex-col justify-between rounded-3xl border border-emerald-300/30 bg-[#0d1426]/90 p-5 shadow-2xl backdrop-blur-md sm:p-6">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/35 bg-emerald-400/15 text-emerald-200">
                    <Wallet className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <span className="text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                      Opción 2
                    </span>
                    <h2 className="font-display text-xl font-semibold text-amber-50">
                      USDT Internacional
                    </h2>
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <div className="rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
                  <p className="text-[11px] font-medium text-amber-100/65">Red</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-200">
                    {usdt.network}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[11px] font-medium text-amber-100/65">
                      Dirección de billetera
                    </p>
                    <CopyButton
                      text={usdt.address}
                      label="Copiar dirección"
                      ariaLabel="Copiar dirección USDT ERC-20"
                      variant="gold"
                    />
                  </div>
                  <p className="mt-2.5 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 font-mono text-xs leading-relaxed break-all text-amber-50 select-all sm:text-sm">
                    {usdt.address}
                  </p>
                </div>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-center text-xs font-medium text-emerald-100/90">
              {usdt.notice}
            </p>
          </article>
        </section>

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
