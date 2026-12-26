'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Clock,
  Coffee,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  CANONICAL_APP_URL,
  renderHomeStatusInvitePngBlob,
} from '@/lib/card-export';
import { THEME_META } from '@/lib/constants';
import { shareOrDownloadImageBlob } from '@/lib/share-image';
import type { BoardTheme, PublicBoardSummary } from '@/lib/types';
import { AuthorFooter } from './AuthorFooter';
import { CafeModal } from './CafeModal';
import { CreateBoardForm } from './CreateBoardForm';
import { FestiveBackdrop } from './FestiveBackdrop';
import { FestiveBoardsDirectory } from './FestiveBoardsDirectory';
import { OpenMyBoardModal } from './OpenMyBoardModal';

interface HomeClientProps {
  initialBoards?: PublicBoardSummary[];
}

function getHomeThemeTokens(theme: BoardTheme) {
  if (theme === 'minimal-white') {
    return {
      brandPill:
        'border-amber-800/25 bg-white/80 text-amber-900 hover:bg-white',
      navGhost:
        'border-amber-900/20 bg-white/75 text-stone-800 hover:bg-white',
      navAccent:
        'border-amber-700/30 bg-amber-100/90 text-amber-950 hover:bg-amber-200/80',
      heroPill: 'border-rose-700/25 bg-rose-100/80 text-rose-900',
      heroGradient: 'from-amber-800 via-amber-600 to-amber-700',
      muted: 'text-stone-600',
      stepCard:
        'border-amber-900/15 bg-white/75 text-stone-900 shadow-sm shadow-amber-900/5',
      stepIconWrap:
        'border-amber-700/25 bg-amber-100/85 text-amber-800',
      stepNum: 'text-amber-800/55',
      closingCard:
        'border-amber-900/20 bg-gradient-to-br from-white via-[#faf4e8] to-[#efe3cb] text-stone-900 shadow-amber-900/10',
      closingHeartWrap: 'border-amber-700/25 bg-amber-100/85',
      closingHeart: 'text-rose-600',
      ctaPrimary:
        'bg-gradient-to-r from-amber-700 via-amber-600 to-amber-700 text-amber-50 shadow-amber-900/20',
      ctaSecondary:
        'border-amber-900/20 bg-white/85 text-stone-800 hover:bg-white',
    };
  }

  if (theme === 'midnight-blue') {
    return {
      brandPill:
        'border-sky-300/35 bg-sky-400/10 text-sky-200 hover:bg-sky-400/20',
      navGhost: 'border-white/15 bg-white/5 text-sky-100 hover:bg-white/10',
      navAccent:
        'border-sky-300/35 bg-sky-400/15 text-sky-100 hover:bg-sky-400/25',
      heroPill: 'border-sky-300/30 bg-sky-400/10 text-sky-200',
      heroGradient: 'from-sky-200 via-amber-200 to-sky-300',
      muted: 'text-sky-100/80',
      stepCard: 'border-sky-200/15 bg-[#0b1f42]/55 text-sky-50',
      stepIconWrap: 'border-sky-300/30 bg-sky-400/15 text-sky-200',
      stepNum: 'text-sky-200/55',
      closingCard:
        'border-sky-300/30 bg-gradient-to-br from-[#0b1f42] via-[#0e2752] to-[#1a345a] text-sky-50',
      closingHeartWrap: 'border-sky-300/35 bg-sky-400/15',
      closingHeart: 'text-rose-300',
      ctaPrimary:
        'bg-gradient-to-r from-sky-300 via-amber-200 to-amber-300 text-slate-950 shadow-sky-900/30',
      ctaSecondary:
        'border-white/15 bg-white/5 text-sky-100 hover:bg-white/10',
    };
  }

  if (theme === 'warm-spark') {
    return {
      brandPill:
        'border-orange-300/35 bg-orange-400/10 text-orange-200 hover:bg-orange-400/20',
      navGhost:
        'border-white/15 bg-white/5 text-orange-100 hover:bg-white/10',
      navAccent:
        'border-orange-300/35 bg-orange-400/15 text-orange-100 hover:bg-orange-400/25',
      heroPill: 'border-rose-300/30 bg-rose-500/15 text-rose-200',
      heroGradient: 'from-amber-200 via-orange-300 to-rose-300',
      muted: 'text-orange-100/80',
      stepCard: 'border-orange-200/15 bg-[#2a111b]/60 text-orange-50',
      stepIconWrap: 'border-orange-300/30 bg-orange-400/15 text-orange-200',
      stepNum: 'text-orange-200/55',
      closingCard:
        'border-orange-300/30 bg-gradient-to-br from-[#29101a] via-[#34141d] to-[#4b1e15] text-orange-50',
      closingHeartWrap: 'border-orange-300/35 bg-orange-400/15',
      closingHeart: 'text-rose-300',
      ctaPrimary:
        'bg-gradient-to-r from-orange-300 via-amber-300 to-yellow-300 text-slate-950 shadow-orange-950/35',
      ctaSecondary:
        'border-white/15 bg-white/5 text-orange-100 hover:bg-white/10',
    };
  }

  return {
    brandPill:
      'border-amber-300/30 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20',
    navGhost: 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10',
    navAccent:
      'border-amber-300/30 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25',
    heroPill: 'border-rose-300/25 bg-rose-500/10 text-rose-200',
    heroGradient: 'from-amber-200 via-yellow-300 to-amber-400',
    muted: 'text-amber-100/80',
    stepCard: 'border-white/10 bg-white/[0.03] text-amber-50',
    stepIconWrap: 'border-amber-300/30 bg-amber-400/15 text-amber-200',
    stepNum: 'text-amber-300/55',
    closingCard:
      'border-amber-300/30 bg-gradient-to-br from-[#131a2f] via-[#101526] to-[#231811] text-amber-50',
    closingHeartWrap: 'border-amber-300/35 bg-amber-400/15',
    closingHeart: 'text-rose-300',
    ctaPrimary:
      'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-amber-500/20',
    ctaSecondary:
      'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10',
  };
}

const STEPS = [
  {
    number: '01',
    title: 'Pon tu nombre, atmósfera y clave privada',
    description:
      'Elige cómo se verá tu mural, define tu propia clave y recibe un enlace corto de 4 caracteres al instante.',
    icon: Wand2,
  },
  {
    number: '02',
    title: 'Comparte por WhatsApp y guarda tu link',
    description:
      'Invita a tus seres queridos a dejar tarjetas sin registro; también lo recordamos en este dispositivo.',
    icon: Send,
  },
  {
    number: '03',
    title: 'Ábrelas solo tú el 31 al sonar el cañonazo',
    description:
      'Tus mensajes son 100% privados: nadie más los puede leer. El 31 de diciembre al sonar el cañonazo ábrelos con tu clave y compártelos como hoja escrita en tus Estados de WhatsApp.',
    icon: Clock,
  },
] as const;

export function HomeClient({ initialBoards = [] }: HomeClientProps) {
  const [theme, setTheme] = useState<BoardTheme>('gold-night');
  const [boards, setBoards] = useState<PublicBoardSummary[]>(initialBoards);
  const [cafeOpen, setCafeOpen] = useState(false);
  const [openBoardOpen, setOpenBoardOpen] = useState(false);
  const [sharingHomeStatus, setSharingHomeStatus] = useState(false);
  const [homeStatusNotice, setHomeStatusNotice] = useState<string | null>(null);

  function handleBoardCreated(newBoard: PublicBoardSummary) {
    setBoards((prev) => [
      newBoard,
      ...prev.filter((b) => b.slug !== newBoard.slug),
    ]);
  }

  async function handleShareHomeStatus() {
    setSharingHomeStatus(true);
    setHomeStatusNotice(null);
    try {
      const blob = await renderHomeStatusInvitePngBlob();
      const outcome = await shareOrDownloadImageBlob(
        blob,
        'tarjetas-fin-2026-estado.png',
        {
          title: 'Crea tu Muro de Mensajes de Fin de Año',
          text: `✨ Crea tu muro de mensajes de Fin de Año gratis en ${CANONICAL_APP_URL}`,
        }
      );
      if (outcome === 'downloaded') {
        setHomeStatusNotice(
          '¡Imagen vertical 9:16 descargada! Súbela a tu Estado de WhatsApp.'
        );
      }
    } catch {
      setHomeStatusNotice('No se pudo generar la imagen vertical en este navegador.');
    } finally {
      setSharingHomeStatus(false);
    }
  }

  const meta = THEME_META[theme] ?? THEME_META['gold-night'];
  const tokens = getHomeThemeTokens(theme);

  return (
    <div
      className={`relative min-h-screen overflow-x-hidden transition-colors duration-500 ${meta.bgClass}`}
    >
      <FestiveBackdrop theme={theme} />

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
        {/* Top Navigation */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tokens.brandPill}`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fin de Año · 2026 — 2027</span>
          </Link>

          <nav
            aria-label="Accesos rápidos"
            className="flex flex-wrap items-center gap-2"
          >
            <button
              type="button"
              onClick={() => setOpenBoardOpen(true)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tokens.navGhost}`}
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Abrir mi mural</span>
            </button>
            <button
              type="button"
              onClick={() => setCafeOpen(true)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tokens.navAccent}`}
            >
              <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Invítame un café</span>
            </button>
          </nav>
        </header>

        {/* Hero */}
        <section className="mx-auto mt-10 max-w-3xl text-center sm:mt-14">
          <p
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide transition-colors duration-500 ${tokens.heroPill}`}
          >
            <span>✦ Cápsula colectiva sin registro ni correos ✦</span>
          </p>

          <h1 className="font-display mt-4 text-3xl leading-[1.12] font-semibold tracking-tight sm:text-5xl">
            Un muro infinito para guardar{' '}
            <span
              className={`bg-gradient-to-r bg-clip-text text-transparent transition-all duration-500 ${tokens.heroGradient}`}
            >
              deseos de Fin de Año
            </span>
          </h1>

          <p
            className={`mx-auto mt-4 max-w-2xl text-sm leading-relaxed transition-colors duration-500 sm:text-base ${tokens.muted}`}
          >
            Crea tu cápsula con enlace corto y tu propia clave, recibe tarjetas
            selladas de tus seres queridos y ábrelas el 31 de diciembre al sonar
            el cañonazo.
          </p>
        </section>

        {/* Create Form (drives live atmosphere changes on the entire page) */}
        <section className="mx-auto mt-8 max-w-2xl sm:mt-10">
          <CreateBoardForm
            theme={theme}
            onThemeChange={setTheme}
            onBoardCreated={handleBoardCreated}
          />
        </section>

        {/* Festive Showcase of All Created Murals (newest -> oldest) */}
        <FestiveBoardsDirectory boards={boards} pageTheme={theme} />

        {/* 3-Step Visual Explanation */}
        <section
          aria-labelledby="how-it-works-title"
          className="mt-14 sm:mt-18"
        >
          <div className="text-center">
            <h2
              id="how-it-works-title"
              className="font-display text-2xl font-semibold sm:text-3xl"
            >
              ¿Cómo funciona?
            </h2>
            <p className={`mt-1.5 text-xs sm:text-sm ${tokens.muted}`}>
              Simple para ti, emocionante para quienes te escriben.
            </p>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-4 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <article
                  key={step.number}
                  className={`rounded-3xl border p-5 backdrop-blur-sm transition-colors duration-500 sm:p-6 ${tokens.stepCard}`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-colors duration-500 ${tokens.stepIconWrap}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      className={`font-mono text-xs font-bold tracking-widest ${tokens.stepNum}`}
                    >
                      {step.number}
                    </span>
                  </div>
                  <h3 className="font-display mt-4 text-lg font-semibold">
                    {step.title}
                  </h3>
                  <p
                    className={`mt-2 text-xs leading-relaxed sm:text-sm ${tokens.muted}`}
                  >
                    {step.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Warm Closing Signature Block by José Herrera */}
        <section className="mx-auto mt-14 max-w-3xl">
          <div
            className={`relative overflow-hidden rounded-3xl border p-6 text-center shadow-xl transition-colors duration-500 sm:p-8 ${tokens.closingCard}`}
          >
            <div
              className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border transition-colors duration-500 ${tokens.closingHeartWrap}`}
            >
              <Heart
                className={`h-6 w-6 ${tokens.closingHeart}`}
                aria-hidden="true"
              />
            </div>

            <h2 className="font-display mt-4 text-2xl font-semibold sm:text-3xl">
              Hecho con cariño por José Herrera
            </h2>
            <p
              className={`mx-auto mt-2.5 max-w-xl text-sm leading-relaxed ${tokens.muted}`}
            >
              Esta cápsula navideña y de Fin de Año es gratuita y sin anuncios. Si
              te sacó una sonrisa o reunió mensajes bonitos para tu gente, puedes
              apoyar el servidor invitándome un café.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setCafeOpen(true)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl px-6 py-3 text-sm font-bold shadow-lg transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${tokens.ctaPrimary}`}
              >
                <Coffee className="h-4 w-4" aria-hidden="true" />
                <span>Invítame un café</span>
              </button>
              <button
                type="button"
                onClick={() => setOpenBoardOpen(true)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${tokens.ctaSecondary}`}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Abrir mi mural</span>
              </button>
              <button
                type="button"
                onClick={() => void handleShareHomeStatus()}
                disabled={sharingHomeStatus}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-2xl border px-5 py-3 text-sm font-semibold transition disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${tokens.ctaSecondary}`}
              >
                {sharingHomeStatus ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                )}
                <span>Imagen Estado 9:16</span>
              </button>
            </div>
            {homeStatusNotice ? (
              <p
                role="status"
                className="mt-4 inline-block rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs font-medium"
              >
                {homeStatusNotice}
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <AuthorFooter
        theme={theme}
        onOpenCafe={() => setCafeOpen(true)}
        onOpenMyBoard={() => setOpenBoardOpen(true)}
      />

      <CafeModal isOpen={cafeOpen} onClose={() => setCafeOpen(false)} />
      <OpenMyBoardModal
        isOpen={openBoardOpen}
        onClose={() => setOpenBoardOpen(false)}
      />
    </div>
  );
}
