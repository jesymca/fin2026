'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Crown,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { renderBoardStatusInvitePngBlob } from '@/lib/card-export';
import { THEME_META } from '@/lib/constants';
import {
  getDeviceBoardsRawSnapshot,
  parseDeviceBoardsSnapshot,
  saveDeviceBoard,
  subscribeDeviceBoards,
} from '@/lib/device-boards';
import { shareOrDownloadImageBlob } from '@/lib/share-image';
import type {
  BoardCardItem,
  BoardDetailResponse,
  PatchCardResponse,
} from '@/lib/types';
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

  // Owner password-only mode state (kept strictly in memory)
  const [ownerPassword, setOwnerPassword] = useState<string | null>(null);
  const [ownerModalOpen, setOwnerModalOpen] = useState(false);
  const [ownerPasswordInput, setOwnerPasswordInput] = useState('');
  const [showOwnerPassword, setShowOwnerPassword] = useState(false);
  const [ownerUnlockLoading, setOwnerUnlockLoading] = useState(false);
  const [ownerError, setOwnerError] = useState<string | null>(null);
  const rawDeviceBoards = useSyncExternalStore(
    subscribeDeviceBoards,
    getDeviceBoardsRawSnapshot,
    () => '[]'
  );
  const deviceBoards = useMemo(
    () => parseDeviceBoardsSnapshot(rawDeviceBoards),
    [rawDeviceBoards]
  );
  const isDeviceOwner = deviceBoards.some((entry) => entry.slug === board.slug);
  const isOwnMural = board.isOwner || isDeviceOwner;
  const [refreshing, setRefreshing] = useState(false);
  const [togglingCardId, setTogglingCardId] = useState<string | null>(null);
  const [sharingInviteStatus, setSharingInviteStatus] = useState(false);
  const [inviteStatusNotice, setInviteStatusNotice] = useState<string | null>(
    null
  );

  const themeMeta = THEME_META[board.theme] ?? THEME_META['gold-night'];
  const isLight = themeMeta.isLight;

  useEffect(() => {
    if (!ownerModalOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOwnerModalOpen(false);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [ownerModalOpen]);

  const refreshBoard = useCallback(
    async (explicitCode?: string | null) => {
      const codeToUse =
        explicitCode !== undefined ? explicitCode : ownerPassword;
      setRefreshing(true);
      try {
        const headers: HeadersInit = {};
        if (codeToUse) {
          headers['x-owner-code'] = codeToUse;
        }
        const response = await fetch(
          `/api/boards/${encodeURIComponent(board.slug)}`,
          {
            headers,
            cache: 'no-store',
          }
        );
        if (!response.ok) return;
        const updated = (await response.json()) as BoardDetailResponse;
        if (updated && updated.slug) {
          setBoard(updated);
        }
      } catch {
        // Keep existing board view on transient network failure
      } finally {
        setRefreshing(false);
      }
    },
    [board.slug, ownerPassword]
  );

  async function handleOwnerUnlockSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setOwnerError(null);

    const trimmedPassword = ownerPasswordInput.trim();
    if (!trimmedPassword) {
      setOwnerError('Ingresa tu clave privada para abrir tu mural.');
      return;
    }

    setOwnerUnlockLoading(true);
    try {
      const response = await fetch(
        `/api/boards/${encodeURIComponent(board.slug)}`,
        {
          method: 'GET',
          headers: {
            'x-owner-code': trimmedPassword,
          },
          cache: 'no-store',
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | (BoardDetailResponse & { error?: string })
        | null;

      if (!response.ok || !payload || !payload.isOwner) {
        setOwnerError(
          'Clave privada incorrecta. Si este no es tu mural, revisa abajo los murales creados desde este dispositivo.'
        );
        return;
      }

      setOwnerPassword(trimmedPassword);
      setBoard(payload);
      saveDeviceBoard({
        slug: payload.slug,
        title: payload.title,
        theme: payload.theme,
        createdAt: payload.createdAt,
      });
      setOwnerPasswordInput('');
      setShowOwnerPassword(false);
      setOwnerModalOpen(false);
    } catch {
      setOwnerError('Error de conexión al verificar la clave privada.');
    } finally {
      setOwnerUnlockLoading(false);
    }
  }

  async function handleExitOwnerMode() {
    setOwnerPassword(null);
    setSelectedCard(null);
    await refreshBoard(null);
  }

  async function handleToggleCardHidden(card: BoardCardItem) {
    if (!ownerPassword) return;
    const nextHidden = !card.isHidden;
    setTogglingCardId(card.id);

    try {
      const response = await fetch(
        `/api/cards/${encodeURIComponent(card.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'x-owner-code': ownerPassword,
          },
          body: JSON.stringify({ isHidden: nextHidden }),
        }
      );

      const payload = (await response.json().catch(() => null)) as
        | PatchCardResponse
        | null;

      if (!response.ok || !payload?.ok) {
        return;
      }

      setBoard((prev) => ({
        ...prev,
        cards: prev.cards.map((item) =>
          item.id === card.id ? { ...item, isHidden: payload.isHidden } : item
        ),
      }));
      setSelectedCard((prev) =>
        prev && prev.id === card.id
          ? { ...prev, isHidden: payload.isHidden }
          : prev
      );
    } finally {
      setTogglingCardId(null);
    }
  }

  function handleCardCreated(newCard: BoardCardItem) {
    setBoard((prev) => ({
      ...prev,
      cardCount: prev.cardCount + 1,
      cards: [newCard, ...prev.cards],
    }));
  }

  async function handleShareBoardStatusImage() {
    setSharingInviteStatus(true);
    setInviteStatusNotice(null);
    try {
      const blob = await renderBoardStatusInvitePngBlob(
        board.title,
        board.slug,
        board.theme
      );
      const outcome = await shareOrDownloadImageBlob(
        blob,
        `estado-mural-${board.slug}.png`,
        {
          title: `Déjale un mensaje a ${board.title}`,
          text: `✨ Déjame una tarjeta de Fin de Año:\n${shareUrl}`,
        }
      );
      if (outcome === 'downloaded') {
        setInviteStatusNotice(
          '¡Imagen vertical 9:16 descargada! Súbela a tu Estado de WhatsApp y pega tu enlace.'
        );
      }
    } catch {
      setInviteStatusNotice('No pudimos generar la imagen vertical en este navegador.');
    } finally {
      setSharingInviteStatus(false);
    }
  }

  const shareUrl =
    mounted && typeof window !== 'undefined'
      ? `${window.location.origin}/${board.slug}`
      : `/${board.slug}`;

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `✨ Deja una tarjeta en nuestro muro de Fin de Año "${board.title}" antes del cañonazo del 31:\n${shareUrl}`
  )}`;

  const visibleCount = board.cards.filter((c) => !c.isHidden).length;
  const hiddenCount = board.cards.length - visibleCount;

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

          <button
            type="button"
            onClick={() => {
              if (board.isOwner) {
                void refreshBoard();
              } else {
                setOwnerError(null);
                setOwnerModalOpen(true);
              }
            }}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              board.isOwner
                ? isLight
                  ? 'border-emerald-700/30 bg-emerald-100 text-emerald-950'
                  : 'border-emerald-400/45 bg-emerald-500/20 text-emerald-100'
                : isLight
                  ? 'border-amber-900/25 bg-amber-100/90 text-amber-950 hover:bg-amber-200/80'
                  : 'border-amber-300/35 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
            }`}
          >
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {board.isOwner ? 'Modo propietario activo' : 'Este es mi mural'}
            </span>
          </button>
        </header>

        {/* Active Owner Control Bar */}
        {board.isOwner ? (
          <div
            className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs sm:text-sm ${
              isLight
                ? 'border-emerald-700/25 bg-emerald-50/90 text-emerald-950'
                : 'border-emerald-400/35 bg-emerald-950/45 text-emerald-100 backdrop-blur-md'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold">
                <Crown className="h-4 w-4 text-amber-400" aria-hidden="true" />
                <span>Modo Propietario Activo</span>
              </span>
              <span aria-hidden="true" className="opacity-40">
                ·
              </span>
              <span>
                {visibleCount} {visibleCount === 1 ? 'visible' : 'visibles'} ·{' '}
                {hiddenCount} {hiddenCount === 1 ? 'oculta' : 'ocultas'}
              </span>
              <span className="hidden opacity-85 sm:inline">
                {board.isUnlocked
                  ? '(¡Cápsula abierta solo para ti! Toca cualquier tarjeta para leerla y compartirla en WhatsApp)'
                  : '(Tus mensajes están sellados hasta el 31 de diciembre al sonar el cañonazo · Solo tú podrás leerlos)'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshBoard()}
                disabled={refreshing}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                  isLight
                    ? 'border-emerald-800/25 bg-white text-emerald-900 hover:bg-emerald-100'
                    : 'border-white/15 bg-white/10 text-emerald-50 hover:bg-white/15'
                }`}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>Actualizar</span>
              </button>

              <button
                type="button"
                onClick={() => void handleExitOwnerMode()}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
                  isLight
                    ? 'border-rose-700/25 bg-white text-rose-800 hover:bg-rose-50'
                    : 'border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25'
                }`}
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salir de modo propietario</span>
              </button>
            </div>
          </div>
        ) : null}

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
              isOwner={board.isOwner}
              isLight={isLight}
              onUnlocked={() => void refreshBoard()}
            />
          </div>

          {/* Primary Actions */}
          <div className="mt-6 flex w-full max-w-3xl flex-wrap items-center justify-center gap-2.5 sm:gap-3">
            {!isOwnMural ? (
              <button
                type="button"
                onClick={() => setLeaveOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Dejar una tarjeta ✨</span>
              </button>
            ) : null}

            <CopyButton
              text={shareUrl}
              label="Copiar enlace"
              size="md"
              variant={isLight ? 'light' : 'subtle'}
              className="rounded-2xl"
            />

            <button
              type="button"
              onClick={() => void handleShareBoardStatusImage()}
              disabled={sharingInviteStatus}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              {sharingInviteStatus ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <svg
                  viewBox="0 0 32 32"
                  fill="currentColor"
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M16.01 3.2C8.94 3.2 3.2 8.93 3.2 16c0 2.26.59 4.46 1.71 6.4L3.09 29l6.79-1.78a12.76 12.76 0 0 0 6.13 1.56h.01c7.06 0 12.8-5.73 12.8-12.79 0-3.42-1.33-6.63-3.75-9.04a12.72 12.72 0 0 0-9.06-3.75zm0 23.42h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-4.03 1.06 1.08-3.93-.25-.4a10.58 10.58 0 0 1-1.63-5.64c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.52 3.12a10.56 10.56 0 0 1 3.11 7.51c0 5.87-4.77 10.62-10.63 10.62zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.89-1.78-2.21-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
                </svg>
              )}
              <span>WhatsApp</span>
            </button>

            {!board.isOwner ? (
              <button
                type="button"
                onClick={() => {
                  setOwnerError(null);
                  setOwnerModalOpen(true);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                  isLight
                    ? 'border-amber-900/25 bg-white/85 text-amber-950 hover:bg-amber-50'
                    : 'border-amber-300/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                }`}
              >
                <Crown className="h-4 w-4" aria-hidden="true" />
                <span>Este es mi mural</span>
              </button>
            ) : null}
          </div>

          {inviteStatusNotice ? (
            <div
              role="status"
              className={`mt-3 flex flex-wrap items-center justify-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                isLight
                  ? 'border-emerald-700/25 bg-emerald-50 text-emerald-950'
                  : 'border-emerald-400/35 bg-emerald-950/55 text-emerald-100'
              }`}
            >
              <span>{inviteStatusNotice}</span>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                <Share2 className="h-3 w-3" aria-hidden="true" />
                <span>Enviar enlace por texto</span>
              </a>
            </div>
          ) : null}
        </section>

        {/* Infinite Card Wall */}
        <div className="mt-8 sm:mt-10">
          <InfiniteCardWall
            cards={board.cards}
            isUnlocked={board.isUnlocked}
            isOwner={board.isOwner}
            isOwnMural={isOwnMural}
            theme={board.theme}
            onSelectCard={setSelectedCard}
            onLeaveCard={isOwnMural ? undefined : () => setLeaveOpen(true)}
          />
        </div>
      </div>

      {/* Password-Only Owner Unlock Modal */}
      {ownerModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="owner-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setOwnerModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md rounded-3xl border border-amber-300/30 bg-[#0d1426] p-5 text-amber-50 shadow-2xl sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
                  <Crown className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="owner-modal-title"
                    className="font-display text-xl font-semibold text-amber-50"
                  >
                    Este es mi mural
                  </h2>
                  <p className="text-xs text-amber-100/75">
                    Abre y modera las tarjetas con tu clave privada.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOwnerModalOpen(false)}
                aria-label="Cerrar ventana"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-amber-100 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleOwnerUnlockSubmit}
              className="mt-5 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="modal-owner-password"
                  className="block text-sm font-semibold text-amber-100"
                >
                  Tu clave privada
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="modal-owner-password"
                    name="ownerPassword"
                    type={showOwnerPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="current-password"
                    value={ownerPasswordInput}
                    onChange={(event) => {
                      setOwnerPasswordInput(event.target.value);
                      if (ownerError) setOwnerError(null);
                    }}
                    placeholder="Escribe la clave que elegiste al crear el mural"
                    className="w-full rounded-2xl border border-white/15 bg-black/40 py-3 pr-12 pl-4 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOwnerPassword((prev) => !prev)}
                    aria-label={
                      showOwnerPassword
                        ? 'Ocultar clave privada'
                        : 'Mostrar clave privada'
                    }
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-amber-200/75 transition hover:bg-white/10 hover:text-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {showOwnerPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {ownerError ? (
                <div className="space-y-3">
                  <p
                    role="alert"
                    className="rounded-xl border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs font-medium text-rose-100"
                  >
                    {ownerError}
                  </p>
                  {deviceBoards.some((d) => d.slug !== board.slug) ? (
                    <div className="rounded-xl border border-amber-300/30 bg-amber-950/35 p-3">
                      <p className="text-[11px] font-bold text-amber-200 uppercase">
                        Tus murales en este dispositivo:
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {deviceBoards
                          .filter((d) => d.slug !== board.slug)
                          .map((entry) => (
                            <Link
                              key={entry.slug}
                              href={`/${entry.slug}`}
                              onClick={() => setOwnerModalOpen(false)}
                              className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/35 px-3 py-2 text-xs text-amber-50 transition hover:bg-black/55"
                            >
                              <span className="truncate font-semibold">
                                {entry.title}
                              </span>
                              <span className="shrink-0 font-mono text-amber-300">
                                /{entry.slug} →
                              </span>
                            </Link>
                          ))}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={ownerUnlockLoading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition hover:brightness-105 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {ownerUnlockLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Verificando clave...</span>
                  </>
                ) : (
                  <>
                    <Crown className="h-4 w-4" aria-hidden="true" />
                    <span>Entrar a mi mural</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      ) : null}

      <CardModal
        card={selectedCard}
        boardTitle={board.title}
        boardSlug={board.slug}
        shareUrl={shareUrl}
        isUnlocked={board.isUnlocked}
        isOwner={board.isOwner}
        togglingHidden={
          selectedCard ? togglingCardId === selectedCard.id : false
        }
        onToggleHidden={handleToggleCardHidden}
        onRequestOwnerUnlock={() => {
          setOwnerError(null);
          setOwnerModalOpen(true);
        }}
        onClose={() => setSelectedCard(null)}
      />

      {!isOwnMural ? (
        <LeaveCardModal
          slug={board.slug}
          boardTitle={board.title}
          isOpen={leaveOpen}
          isUnlocked={board.isUnlocked}
          onClose={() => setLeaveOpen(false)}
          onCardCreated={handleCardCreated}
        />
      ) : null}

      <AuthorFooter theme={board.theme} />
    </div>
  );
}
