import Link from 'next/link';
import {
  Clock,
  Coffee,
  Heart,
  KeyRound,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { AuthorFooter } from '@/components/AuthorFooter';
import { CreateBoardForm } from '@/components/CreateBoardForm';
import { FestiveBackdrop } from '@/components/FestiveBackdrop';

export default function HomePage() {
  const steps = [
    {
      number: '01',
      title: 'Crea tu mural con enlace corto y tu propia clave',
      description:
        'Ponle nombre, elige una atmósfera festiva y define tu clave privada en segundos para obtener un link corto de 4 caracteres.',
      icon: Wand2,
    },
    {
      number: '02',
      title: 'Comparte por WhatsApp y guarda tu link',
      description:
        'Invita a tus seres queridos a dejar tarjetas sin registro y guarda tu enlace corto para volver cuando quieras.',
      icon: Send,
    },
    {
      number: '03',
      title: 'Ábranlas el 31 de diciembre y compártelas en WhatsApp',
      description:
        'Todas se revelan a medianoche (o entra antes con «Este es mi mural») y sube tus favoritas directo a tus Estados de WhatsApp.',
      icon: Clock,
    },
  ];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#080c17] text-amber-50">
      <FestiveBackdrop theme="gold-night" />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
        {/* Top Navigation */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-400/10 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fin de Año · 2026 — 2027</span>
          </Link>

          <nav
            aria-label="Accesos rápidos"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/abrir"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Abrir con código</span>
            </Link>
            <Link
              href="/cafe"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Invítame un café</span>
            </Link>
          </nav>
        </header>

        {/* Hero */}
        <section className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-rose-300/25 bg-rose-500/10 px-3 py-1 text-xs font-semibold tracking-wide text-rose-200">
            <span>✦ Cápsula colectiva sin registro ni correos ✦</span>
          </p>

          <h1 className="font-display mt-4 text-3xl leading-[1.12] font-semibold tracking-tight text-amber-50 sm:text-5xl">
            Un muro infinito para guardar{' '}
            <span className="bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-400 bg-clip-text text-transparent">
              deseos de Fin de Año
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-amber-100/80 sm:text-base">
            Crea tu cápsula con enlace corto y tu propia clave, recibe tarjetas
            selladas de tus seres queridos y ábranlas juntos el 31 de diciembre a
            medianoche.
          </p>
        </section>

        {/* Create Form */}
        <section className="mx-auto mt-8 max-w-2xl sm:mt-10">
          <CreateBoardForm />
        </section>

        {/* 3-Step Visual Explanation */}
        <section
          aria-labelledby="how-it-works-title"
          className="mt-14 sm:mt-18"
        >
          <div className="text-center">
            <h2
              id="how-it-works-title"
              className="font-display text-2xl font-semibold text-amber-50 sm:text-3xl"
            >
              ¿Cómo funciona?
            </h2>
            <p className="mt-1.5 text-xs text-amber-100/70 sm:text-sm">
              Simple para ti, emocionante para quienes te escriben.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.number}
                  className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-sm sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-300/30 bg-amber-400/15 text-amber-200">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="font-mono text-xs font-bold tracking-widest text-amber-300/55">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-lg font-semibold text-amber-50">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-amber-100/75 sm:text-sm">
                    {step.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Warm Closing Signature Block by José Herrera */}
        <section className="mx-auto mt-14 max-w-3xl">
          <div className="relative overflow-hidden rounded-3xl border border-amber-300/30 bg-gradient-to-br from-[#131a2f] via-[#101526] to-[#231811] p-6 text-center shadow-xl sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
              <Heart className="h-6 w-6 text-rose-300" aria-hidden="true" />
            </div>

            <h2 className="font-display mt-4 text-2xl font-semibold text-amber-50 sm:text-3xl">
              Hecho con cariño por José Herrera
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-amber-100/80">
              Esta cápsula navideña y de Fin de Año es gratuita y sin anuncios. Si te
              sacó una sonrisa o reunió mensajes bonitos para tu gente, puedes
              apoyar el servidor invitándome un café.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/cafe"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                <Coffee className="h-4 w-4" aria-hidden="true" />
                <span>Invítame un café</span>
              </Link>
              <Link
                href="/abrir"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Ya tengo mi clave</span>
              </Link>
            </div>
          </div>
        </section>
      </div>

      <AuthorFooter theme="gold-night" />
    </div>
  );
}
