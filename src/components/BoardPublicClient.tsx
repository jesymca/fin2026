'use client';

import { useCallback, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  KeyRound,
  Mail,
  Plus,
  Share2,
  Sparkles,
} from 'lucide-react';
import { THEME_META } from '@/lib/constants';
import type { BoardCardItem, BoardDetailResponse } from '@/lib/types';
import { AuthorFooter } from './AuthorFooter';
import { CardModal } from './CardModal';
import { CopyButton } from './CopyButton';
import { CountdownClock } from './CountdownClock';
import { FestiveBackdrop } from './FestiveBackdrop';
import { InfiniteCardWall } from './InfiniteCardWall';
import { LeaveCardModal } from './LeaveCardModal';

interface BoardPublicClientProps {
  initialBoard: BoardDetailResponse;
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function BoardPublicClient({ initialBoard }: BoardPublicClientProps) {
  const mounted = useIsMounted();
  const [board, setBoard] = useState<BoardDetailResponse>(initialBoard);
  const [selectedCard, setSelectedCard] = useState<BoardCardItem | null>(null);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const themeMeta = THEME_META[board.theme] ?? THEME_META['gold-night'];
  const isLight = themeMeta.isLight;

  const refreshBoard = useCallback(async () => {
    try {
      const response = await fetch(
        `/api/boards/${encodeURIComponent(board.slug)}`,
        { cache: 'no-store' }
      );
      if (!response.ok) return;
      const updated = (await response.json()) as BoardDetailResponse;
      if (updated && updated.slug) {
        setBoard(updated);
      }
    } catch {
      // Keep existing board view on transient network failure
    }
  }, [board.slug]);

  function handleCardCreated(newCard: BoardCardItem) {
    setBoard((prev) => ({
      ...prev,
      cardCount: prev.cardCount + 1,
      cards: [newCard, ...prev.cards],
    }));
  }

  const shareUrl =
    mounted && typeof window !== 'undefined'
      ? `${window.location.origin}/m/${board.slug}`
      : `/m/${board.slug}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `✨ Deja una tarjeta en nuestro muro de Fin de Año "${board.title}" antes de medianoche:\n${shareUrl}`
  )}`;

  return (
    <div className={`relative min-h-screen overflow-x-hidden ${themeMeta.bgClass}`}>
      <FestiveBackdrop theme={board.theme} />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isLight
                ? 'border-amber-900/20 bg-white/80 text-stone-800 hover:bg-white'
                : 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Crear otro mural</span>
          </Link>

          <Link
            href={`/abrir?slug=${encodeURIComponent(board.slug)}`}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              isLight
                ? 'border-amber-900/20 bg-white/80 text-amber-900 hover:bg-white'
                : 'border-amber-300/25 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Abrir con código</span>
          </Link>
        </header>

        {/* Hero / Board summary */}
        <section className="mt-7 flex flex-col items-center text-center sm:mt-9">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${themeMeta.badgeClass}`}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{themeMeta.label} · 2026 — 2027</span>
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                isLight
                  ? 'border-amber-900/20 bg-white/80 text-stone-800'
                  : 'border-white/15 bg-white/5 text-amber-100'
              }`}
            >
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {board.cardCount}{' '}
                {board.cardCount === 1 ? 'tarjeta recibida' : 'tarjetas recibidas'}
              </span>
            </span>
          </div>

          <h1 className="font-display mt-4 max-w-3xl text-3xl leading-tight font-semibold tracking-tight break-words sm:text-4xl md:text-5xl">
            {board.title}
          </h1>

          <div className="mt-5">
            <CountdownClock
              unlockAt={board.unlockAt}
              isUnlocked={board.isUnlocked}
              isLight={isLight}
              onUnlocked={refreshBoard}
            />
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex w-full max-w-2xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setLeaveOpen(true)}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Dejar una tarjeta ✨</span>
            </button>

            <CopyButton
              text={shareUrl}
              label="Copiar enlace"
              size="md"
              variant={isLight ? 'light' : 'subtle'}
              className="rounded-2xl"
            />

            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Share2 className="h-4 w-4" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
          </div>
        </section>

        {/* Infinite Card Wall */}
        <div className="mt-8 sm:mt-10">
          <InfiniteCardWall
            cards={board.cards}
            isUnlocked={board.isUnlocked}
            isOwner={board.isOwner}
            theme={board.theme}
            onSelectCard={setSelectedCard}
            onLeaveCard={() => setLeaveOpen(true)}
          />
        </div>
      </div>

      <CardModal
        card={selectedCard}
        boardTitle={board.title}
        boardSlug={board.slug}
        isUnlocked={board.isUnlocked}
        isOwner={board.isOwner}
        onClose={() => setSelectedCard(null)}
      />

      <LeaveCardModal
        slug={board.slug}
        isOpen={leaveOpen}
        isUnlocked={board.isUnlocked}
        onClose={() => setLeaveOpen(false)}
        onCardCreated={handleCardCreated}
      />

      <AuthorFooter theme={board.theme} />
    </div>
  );
}
