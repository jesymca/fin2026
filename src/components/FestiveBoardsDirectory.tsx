'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Mail,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { THEME_META } from '@/lib/constants';
import type { BoardTheme, PublicBoardSummary } from '@/lib/types';

interface FestiveBoardsDirectoryProps {
  boards: PublicBoardSummary[];
  pageTheme: BoardTheme;
}

const CARD_THEME_STYLES: Record<
  BoardTheme,
  {
    shell: string;
    badge: string;
    slugPill: string;
    recentPill: string;
    countPill: string;
    cta: string;
    glow: string;
  }
> = {
  'gold-night': {
    shell:
      'border-amber-300/35 bg-gradient-to-br from-[#10172b]/95 via-[#0d1222]/95 to-[#241b0d]/95 text-amber-50 hover:border-amber-300/75 shadow-lg shadow-black/35',
    badge: 'border-amber-300/35 bg-amber-400/15 text-amber-200',
    slugPill: 'border-white/10 bg-black/35 text-amber-200/80',
    recentPill:
      'border-amber-200/60 bg-gradient-to-r from-amber-400 to-yellow-300 text-slate-950',
    countPill: 'border-amber-300/30 bg-rose-900/55 text-amber-100',
    cta: 'text-amber-300 group-hover:text-amber-200',
    glow: 'from-amber-400/18 via-transparent to-yellow-300/10',
  },
  'midnight-blue': {
    shell:
      'border-sky-300/35 bg-gradient-to-br from-[#081938]/95 via-[#0b2149]/95 to-[#16325c]/95 text-sky-50 hover:border-sky-300/75 shadow-lg shadow-black/35',
    badge: 'border-sky-300/35 bg-sky-400/15 text-sky-200',
    slugPill: 'border-white/10 bg-black/35 text-sky-200/85',
    recentPill:
      'border-sky-200/60 bg-gradient-to-r from-sky-300 to-amber-200 text-slate-950',
    countPill: 'border-sky-300/30 bg-sky-950/70 text-sky-100',
    cta: 'text-amber-200 group-hover:text-white',
    glow: 'from-sky-400/18 via-transparent to-amber-200/10',
  },
  'warm-spark': {
    shell:
      'border-orange-300/35 bg-gradient-to-br from-[#260e18]/95 via-[#33131e]/95 to-[#461c13]/95 text-orange-50 hover:border-orange-300/75 shadow-lg shadow-black/35',
    badge: 'border-orange-300/35 bg-orange-400/15 text-orange-200',
    slugPill: 'border-white/10 bg-black/35 text-orange-200/85',
    recentPill:
      'border-orange-200/60 bg-gradient-to-r from-orange-300 to-amber-200 text-slate-950',
    countPill: 'border-rose-300/35 bg-rose-950/70 text-amber-100',
    cta: 'text-amber-200 group-hover:text-yellow-100',
    glow: 'from-orange-400/18 via-transparent to-rose-400/12',
  },
  'minimal-white': {
    shell:
      'border-amber-800/25 bg-gradient-to-br from-[#fffdf8] via-[#f8f1e3] to-[#ede0c7] text-stone-900 hover:border-amber-700/60 shadow-lg shadow-amber-950/10',
    badge: 'border-amber-800/25 bg-amber-200/65 text-amber-950',
    slugPill: 'border-amber-900/15 bg-amber-900/5 text-stone-700',
    recentPill:
      'border-amber-700/40 bg-gradient-to-r from-amber-700 to-amber-600 text-amber-50',
    countPill: 'border-amber-800/25 bg-amber-100 text-amber-950',
    cta: 'text-amber-800 group-hover:text-amber-950',
    glow: 'from-amber-400/20 via-transparent to-amber-600/10',
  },
};

export function FestiveBoardsDirectory({
  boards,
  pageTheme,
}: FestiveBoardsDirectoryProps) {
  const [query, setQuery] = useState('');
  const [searchUnlocked, setSearchUnlocked] = useState(false);

  if (boards.length === 0) {
    return null;
  }

  const isLightPage = THEME_META[pageTheme]?.isLight ?? false;
  const cleanQuery = query.trim().toLowerCase();
  const visibleBoards = cleanQuery
    ? boards.filter(
        (b) =>
          b.title.toLowerCase().includes(cleanQuery) ||
          b.slug.toLowerCase().includes(cleanQuery)
      )
    : boards;

  return (
    <section
      aria-labelledby="community-boards-title"
      className="mt-14 sm:mt-18"
    >
      {/* Festive New Year String-Lights Garland Divider */}
      <div
        aria-hidden="true"
        className="mx-auto mb-6 flex max-w-md items-center justify-center gap-3"
      >
        <span
          className={`h-px flex-1 ${
            isLightPage
              ? 'bg-gradient-to-r from-transparent via-amber-700/35 to-amber-700/60'
              : 'bg-gradient-to-r from-transparent via-amber-300/35 to-amber-300/70'
          }`}
        />
        <span className="flex items-center gap-2">
          <span className="animate-festive-bulb h-2 w-2 rounded-full bg-amber-300 shadow-sm shadow-amber-300" />
          <span
            className="animate-festive-bulb h-2.5 w-2.5 rounded-full bg-rose-400 shadow-sm shadow-rose-400"
            style={{ ['--bulb-delay' as string]: '0.8s' }}
          />
          <Sparkles
            className={`h-4 w-4 ${
              isLightPage ? 'text-amber-700' : 'text-amber-300'
            }`}
          />
          <span
            className="animate-festive-bulb h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-sm shadow-emerald-400"
            style={{ ['--bulb-delay' as string]: '1.5s' }}
          />
          <span
            className="animate-festive-bulb h-2 w-2 rounded-full bg-amber-300 shadow-sm shadow-amber-300"
            style={{ ['--bulb-delay' as string]: '2.1s' }}
          />
        </span>
        <span
          className={`h-px flex-1 ${
            isLightPage
              ? 'bg-gradient-to-l from-transparent via-amber-700/35 to-amber-700/60'
              : 'bg-gradient-to-l from-transparent via-amber-300/35 to-amber-300/70'
          }`}
        />
      </div>

      {/* Section Header */}
      <div className="text-center">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold ${
            isLightPage
              ? 'border-amber-800/25 bg-amber-100/90 text-amber-950'
              : 'border-amber-300/35 bg-amber-400/12 text-amber-200'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {boards.length}{' '}
            {boards.length === 1
              ? 'mural de Fin de Año creado'
              : 'murales de Fin de Año creados'}
          </span>
        </span>

        <h2
          id="community-boards-title"
          className="font-display mt-3 text-2xl font-semibold sm:text-3xl"
        >
          Muros de Fin de Año recién creados
        </h2>
        <p
          className={`mx-auto mt-1.5 max-w-xl text-xs leading-relaxed sm:text-sm ${
            isLightPage ? 'text-stone-600' : 'text-amber-100/75'
          }`}
        >
          Ordenados del más reciente al primero · Entra al mural de tus amigos o
          familia y déjales un deseo bonito para el 2027.
        </p>

        {/* Quick Search Filter */}
        {boards.length > 6 ? (
          <div className="relative mx-auto mt-5 max-w-md">
            <Search
              className={`pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 ${
                isLightPage ? 'text-amber-800/60' : 'text-amber-200/60'
              }`}
              aria-hidden="true"
            />
            <input
              type="text"
              name="public-mural-directory-filter"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              readOnly={!searchUnlocked}
              onFocus={() => setSearchUnlocked(true)}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar mural por nombre o código..."
              aria-label="Buscar mural por nombre o código"
              className={`w-full rounded-2xl border py-2.5 pr-9 pl-10 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                isLightPage
                  ? 'border-amber-900/20 bg-white/85 text-stone-900 placeholder:text-stone-400'
                  : 'border-white/15 bg-black/30 text-amber-50 placeholder:text-amber-100/45 backdrop-blur-sm'
              }`}
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Limpiar búsqueda"
                className="absolute top-1/2 right-2.5 inline-flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-amber-400/20 text-current hover:bg-amber-400/35"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Festive Murals Grid (strictly newest -> oldest) */}
      {visibleBoards.length === 0 ? (
        <div
          className={`mt-7 rounded-3xl border p-8 text-center text-sm ${
            isLightPage
              ? 'border-amber-900/20 bg-white/80 text-stone-700'
              : 'border-white/15 bg-white/[0.04] text-amber-100/80'
          }`}
        >
          No encontramos un mural con «{query.trim()}».
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleBoards.map((board, index) => {
            const meta = THEME_META[board.theme] ?? THEME_META['gold-night'];
            const cardStyle =
              CARD_THEME_STYLES[board.theme] ?? CARD_THEME_STYLES['gold-night'];
            const isNewest = !cleanQuery && index < 3;

            return (
              <Link
                key={board.slug}
                href={`/${board.slug}`}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${cardStyle.shell}`}
              >
                {/* Festive inner golden shimmer & hairline frame */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 bg-gradient-to-tr opacity-80 transition-opacity duration-300 group-hover:opacity-100 ${cardStyle.glow}`}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-2.5 rounded-2xl border border-current/10"
                />

                <div className="relative">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cardStyle.badge}`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: meta.accentHex }}
                        aria-hidden="true"
                      />
                      <span>{meta.label}</span>
                    </span>

                    {isNewest ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide uppercase shadow-sm ${cardStyle.recentPill}`}
                      >
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Nuevo</span>
                      </span>
                    ) : (
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold ${cardStyle.slugPill}`}
                      >
                        /{board.slug}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display mt-3.5 line-clamp-2 text-xl leading-snug font-semibold break-words">
                    {board.title}
                  </h3>
                  <p className="mt-1 text-xs opacity-75">
                    ✦ Cápsula 2026 — 2027 · /{board.slug}
                  </p>
                </div>

                <div className="relative mt-5 flex items-center justify-between gap-2 border-t border-current/15 pt-3.5">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${cardStyle.countPill}`}
                  >
                    <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {board.cardCount}{' '}
                      {board.cardCount === 1 ? 'tarjeta' : 'tarjetas'}
                    </span>
                  </span>

                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold transition-transform duration-300 group-hover:translate-x-0.5 ${cardStyle.cta}`}
                  >
                    <span>Dejar deseo</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
