'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  ArrowLeft,
  Crown,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MailOpen,
  RefreshCw,
  Share2,
  ShieldAlert,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ANONYMOUS_SENDER_LABEL,
  CARD_STYLE_META,
  THEME_META,
} from '@/lib/constants';
import { CANONICAL_APP_URL, renderCardToPngBlob } from '@/lib/card-export';
import {
  shareOrDownloadImageBlob,
  triggerBlobDownload,
} from '@/lib/share-image';
import {
  extractSlugFromInput,
  getDeviceBoardsRawSnapshot,
  parseDeviceBoardsSnapshot,
  saveDeviceBoard,
  subscribeDeviceBoards,
  type DeviceBoardEntry,
} from '@/lib/device-boards';
import type {
  BoardCardItem,
  BoardDetailResponse,
  PatchCardResponse,
} from '@/lib/types';
import { CopyButton } from './CopyButton';
import { CountdownClock } from './CountdownClock';
import {
  EnvelopeCard3D,
  useEnvelopeRevealController,
} from './EnvelopeCard3D';

interface OpenMyBoardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSlug?: string;
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function formatDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestamp));
}

export function OpenMyBoardModal({
  isOpen,
  onClose,
  initialSlug = '',
}: OpenMyBoardModalProps) {
  const mounted = useIsMounted();
  const rawDeviceBoards = useSyncExternalStore(
    subscribeDeviceBoards,
    getDeviceBoardsRawSnapshot,
    () => '[]'
  );
  const deviceBoards = useMemo(
    () => parseDeviceBoardsSnapshot(rawDeviceBoards),
    [rawDeviceBoards]
  );

  const [slugOverride, setSlugOverride] = useState<string | null>(null);
  const [manualSlugMode, setManualSlugMode] = useState<boolean | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerPassword, setOwnerPassword] = useState('');
  const [board, setBoard] = useState<BoardDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wrongPasswordAttempted, setWrongPasswordAttempted] = useState(false);
  const [filter, setFilter] = useState<'all' | 'visible' | 'hidden'>('all');
  const [togglingIds, setTogglingIds] = useState<Record<string, boolean>>({});
  const [exportingIds, setExportingIds] = useState<Record<string, boolean>>({});
  const [sharingStatusIds, setSharingStatusIds] = useState<
    Record<string, boolean>
  >({});
  const [statusNoticeCard, setStatusNoticeCard] = useState<BoardCardItem | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const { lastInteractiveId, getStage, openSingle, openAll, closeAll } =
    useEnvelopeRevealController();

  const slugInput =
    slugOverride ?? (initialSlug.trim() || deviceBoards[0]?.slug || '');
  const showSlugEditor = manualSlugMode ?? !extractSlugFromInput(slugInput);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const activeSlug = extractSlugFromInput(slugInput);
  const matchedDeviceBoard = deviceBoards.find(
    (entry) => entry.slug === activeSlug
  );

  function setSlugInput(value: string) {
    setSlugOverride(value);
  }

  function setShowSlugEditor(value: boolean) {
    setManualSlugMode(value);
  }

  async function fetchOwnerBoard(slug: string, code: string) {
    const response = await fetch(`/api/boards/${encodeURIComponent(slug)}`, {
      method: 'GET',
      headers: {
        'x-owner-code': code,
      },
      cache: 'no-store',
    });

    const payload = (await response.json().catch(() => null)) as
      | (BoardDetailResponse & { error?: string })
      | null;

    if (!response.ok || !payload || !payload.isOwner) {
      return { ok: false as const, status: response.status };
    }

    return { ok: true as const, data: payload };
  }

  async function handleUnlockSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setActionError(null);
    setWrongPasswordAttempted(false);

    const cleanSlug = extractSlugFromInput(slugInput);
    const cleanPassword = passwordInput.trim();

    if (!cleanSlug) {
      setShowSlugEditor(true);
      setError('No hay un mural seleccionado. Pega el enlace corto de tu mural.');
      return;
    }

    if (cleanPassword.length < 4) {
      setError('Introduce tu clave privada (mínimo 4 caracteres).');
      return;
    }

    setLoading(true);
    try {
      const result = await fetchOwnerBoard(cleanSlug, cleanPassword);
      if (!result.ok) {
        setWrongPasswordAttempted(true);
        setError(
          result.status === 404
            ? 'No encontramos ese mural (o ya expiró). Revisa abajo los murales creados desde este dispositivo.'
            : 'Contraseña incorrecta. Puede que estés intentando abrir un mural que no es el tuyo.'
        );
        return;
      }

      setBoard(result.data);
      setOwnerPassword(cleanPassword);
      setPasswordInput('');
      setShowPassword(false);
      setWrongPasswordAttempted(false);
      saveDeviceBoard({
        slug: result.data.slug,
        title: result.data.title,
        theme: result.data.theme,
        createdAt: result.data.createdAt,
      });
    } catch {
      setError('Error de conexión al verificar tu clave. Intenta de nuevo.');
    } finally {
      setLoading(false);
    }
  }

  function handleSelectDeviceBoard(entry: DeviceBoardEntry) {
    setSlugInput(entry.slug);
    setShowSlugEditor(false);
    setError(null);
    setWrongPasswordAttempted(false);
    setPasswordInput('');
  }

  async function handleRefresh() {
    if (!board || !ownerPassword) return;
    setRefreshing(true);
    setActionError(null);
    try {
      const result = await fetchOwnerBoard(board.slug, ownerPassword);
      if (result.ok) {
        setBoard(result.data);
      } else {
        setActionError('No pudimos actualizar las tarjetas en este momento.');
      }
    } catch {
      setActionError('No pudimos actualizar las tarjetas en este momento.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleToggleVisibility(card: BoardCardItem) {
    if (!board || !ownerPassword) return;
    const nextHidden = !card.isHidden;
    setActionError(null);
    setTogglingIds((prev) => ({ ...prev, [card.id]: true }));

    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-code': ownerPassword,
        },
        body: JSON.stringify({ isHidden: nextHidden }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (PatchCardResponse & { error?: string })
        | null;

      if (!response.ok || !payload?.ok) {
        setActionError(
          payload?.error ?? 'No se pudo cambiar la visibilidad de la tarjeta.'
        );
        return;
      }

      setBoard((prev) =>
        prev
          ? {
              ...prev,
              cards: prev.cards.map((item) =>
                item.id === card.id ? { ...item, isHidden: payload.isHidden } : item
              ),
            }
          : prev
      );
    } catch {
      setActionError('Error de conexión al actualizar la tarjeta.');
    } finally {
      setTogglingIds((prev) => ({ ...prev, [card.id]: false }));
    }
  }

  async function handleDownloadPng(card: BoardCardItem) {
    if (!board || !board.isUnlocked || !card.message) return;
    setActionError(null);
    setExportingIds((prev) => ({ ...prev, [card.id]: true }));
    try {
      const blob = await renderCardToPngBlob(card, board.title, {
        format: 'card',
        shareUrl: CANONICAL_APP_URL,
      });
      triggerBlobDownload(blob, `tarjeta-${board.slug}-${card.id.slice(0, 8)}.png`);
    } catch {
      setActionError('No pudimos generar el archivo PNG.');
    } finally {
      setExportingIds((prev) => ({ ...prev, [card.id]: false }));
    }
  }

  async function handleShareWhatsAppStatus(card: BoardCardItem) {
    if (!board || !board.isUnlocked || !card.message) return;
    setActionError(null);
    setStatusNoticeCard(null);
    setSharingStatusIds((prev) => ({ ...prev, [card.id]: true }));

    try {
      const blob = await renderCardToPngBlob(card, board.title, {
        format: 'status',
        shareUrl: CANONICAL_APP_URL,
      });
      const filename = `estado-${board.slug}-${card.id.slice(0, 8)}.png`;
      const outcome = await shareOrDownloadImageBlob(blob, filename, {
        title: `Tarjeta de ${card.senderName || ANONYMOUS_SENDER_LABEL}`,
        text: `${board.title} · Tarjeta de Fin de Año · ${CANONICAL_APP_URL}`,
      });
      if (outcome === 'downloaded') {
        setStatusNoticeCard(card);
      }
    } catch {
      setActionError(
        'No se pudo compartir directamente; prueba con Descargar PNG.'
      );
    } finally {
      setSharingStatusIds((prev) => ({ ...prev, [card.id]: false }));
    }
  }

  function handleLockOut() {
    closeAll();
    setBoard(null);
    setOwnerPassword('');
    setPasswordInput('');
    setShowPassword(false);
    setError(null);
    setWrongPasswordAttempted(false);
    setStatusNoticeCard(null);
    setActionError(null);
  }

  const origin =
    mounted && typeof window !== 'undefined' ? window.location.origin : '';

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="open-board-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-3xl border border-amber-300/35 bg-[#090f1f] text-amber-50 shadow-2xl ${
          board ? 'sm:max-w-4xl' : 'sm:max-w-lg'
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Pinned Header Bar — X close button is always visible */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0c1328] px-5 py-3.5 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
              {board ? (
                <Crown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="open-board-modal-title"
                className="font-display truncate text-lg font-semibold text-amber-50 sm:text-xl"
              >
                {board ? board.title : 'Abrir mi mural'}
              </h2>
              <p className="truncate text-[11px] text-amber-100/75">
                {board
                  ? `Modo propietario activo · /${board.slug}`
                  : matchedDeviceBoard
                    ? 'Detectamos tu mural en este dispositivo. Solo escribe tu clave privada.'
                    : 'Ingresa el enlace de tu mural y tu clave privada.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-amber-50 transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-5 sm:p-7">
        {!board ? (
          <div>
            <form
              onSubmit={handleUnlockSubmit}
              className="space-y-4"
              noValidate
            >
              {/* Auto-detected board summary pill */}
              {activeSlug && !showSlugEditor ? (
                <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/35 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-200">
                        <Smartphone className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold tracking-wide text-emerald-200 uppercase">
                          {matchedDeviceBoard
                            ? 'Mural guardado en este dispositivo'
                            : 'Mural seleccionado'}
                        </p>
                        <p className="truncate text-sm font-semibold text-amber-50">
                          {matchedDeviceBoard
                            ? matchedDeviceBoard.title
                            : `/${activeSlug}`}{' '}
                          <span className="font-mono text-xs text-emerald-200/85">
                            (/{activeSlug})
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowSlugEditor(true)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      Cambiar enlace
                    </button>
                  </div>

                  {deviceBoards.length > 1 ? (
                    <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5">
                      {deviceBoards.map((entry) => {
                        const selected = entry.slug === activeSlug;
                        return (
                          <button
                            key={entry.slug}
                            type="button"
                            onClick={() => handleSelectDeviceBoard(entry)}
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                              selected
                                ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                                : 'border-white/15 bg-black/30 text-amber-100 hover:bg-white/10'
                            }`}
                          >
                            {entry.title} (/{entry.slug})
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="open-modal-slug"
                      className="block text-sm font-semibold text-amber-100"
                    >
                      Enlace o identificador del mural
                    </label>
                    {deviceBoards.length > 0 && activeSlug ? (
                      <button
                        type="button"
                        onClick={() => setShowSlugEditor(false)}
                        className="text-xs font-medium text-amber-300 hover:underline"
                      >
                        Ocultar campo
                      </button>
                    ) : null}
                  </div>
                  <input
                    id="open-modal-slug"
                    name="slug"
                    type="text"
                    required
                    value={slugInput}
                    onChange={(event) => {
                      setSlugInput(event.target.value);
                      if (error) setError(null);
                      if (wrongPasswordAttempted) setWrongPasswordAttempted(false);
                    }}
                    placeholder="Ej. k7m9 o pega https://fin2026-2027.vercel.app/k7m9"
                    className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/40 px-4 py-3 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                  />
                </div>
              )}

              {/* Password field */}
              <div>
                <label
                  htmlFor="open-modal-password"
                  className="block text-sm font-semibold text-amber-100"
                >
                  Tu clave privada
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="open-modal-password"
                    name="ownerPassword"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoFocus
                    autoComplete="current-password"
                    value={passwordInput}
                    onChange={(event) => {
                      setPasswordInput(event.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Escribe la clave que creaste"
                    className="w-full rounded-2xl border border-white/15 bg-black/40 py-3 pr-12 pl-4 text-sm text-amber-50 placeholder:text-amber-100/35 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword
                        ? 'Ocultar clave privada'
                        : 'Mostrar clave privada'
                    }
                    className="absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl text-amber-200/75 transition hover:bg-white/10 hover:text-amber-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-400/40 bg-rose-950/50 p-3.5 text-xs leading-relaxed font-medium text-rose-100 sm:text-sm"
                >
                  <div className="flex items-start gap-2">
                    <ShieldAlert
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-300"
                      aria-hidden="true"
                    />
                    <span>{error}</span>
                  </div>
                </div>
              ) : null}

              {/* Device boards helper — prominently shown after a wrong password attempt (or when multiple exist) */}
              {wrongPasswordAttempted ? (
                <div className="rounded-2xl border border-amber-300/35 bg-amber-950/35 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-amber-200 uppercase">
                    <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Murales creados desde este dispositivo</span>
                  </p>

                  {deviceBoards.length === 0 ? (
                    <p className="mt-2 text-xs leading-relaxed text-amber-100/80">
                      No encontramos murales creados desde este navegador
                      todavía. Si lo creaste en otro teléfono o navegador, pega
                      su enlace corto arriba.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {deviceBoards.map((entry) => {
                        const isSelected = entry.slug === activeSlug;
                        const entryUrl = origin
                          ? `${origin}/${entry.slug}`
                          : `/${entry.slug}`;
                        return (
                          <div
                            key={entry.slug}
                            className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                              isSelected
                                ? 'border-amber-300/60 bg-amber-400/10'
                                : 'border-white/10 bg-black/35'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-amber-50">
                                {entry.title}
                              </p>
                              <p className="truncate font-mono text-[11px] text-amber-200/85">
                                {entryUrl}
                              </p>
                              <p className="mt-0.5 text-[11px] text-amber-100/60">
                                Creado el {formatDate(entry.createdAt)}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => handleSelectDeviceBoard(entry)}
                                className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                              >
                                {isSelected ? 'Usando este' : 'Usar este'}
                              </button>
                              <Link
                                href={`/${entry.slug}`}
                                onClick={onClose}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10"
                              >
                                <span>Ir</span>
                                <ExternalLink
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                {loading ? (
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
        ) : (
          /* Unlocked Owner Console inside modal */
          (() => {
            const themeMeta =
              THEME_META[board.theme] ?? THEME_META['gold-night'];
            const visibleCount = board.cards.filter((c) => !c.isHidden).length;
            const hiddenCount = board.cards.length - visibleCount;
            const filteredCards = board.cards.filter((card) => {
              if (filter === 'visible') return !card.isHidden;
              if (filter === 'hidden') return Boolean(card.isHidden);
              return true;
            });
            const openableIds = board.isUnlocked
              ? filteredCards.filter((c) => Boolean(c.message)).map((c) => c.id)
              : [];
            const sealedOpenableCount = openableIds.filter(
              (id) => getStage(id) === 'sealed'
            ).length;
            const anyRevealed = openableIds.some(
              (id) => getStage(id) !== 'sealed'
            );
            const shareUrl = origin
              ? `${origin}/${board.slug}`
              : `/${board.slug}`;
            const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
              `✨ Déjame una tarjeta en mi mural de Fin de Año "${board.title}":\n${shareUrl}`
            )}`;

            return (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleLockOut}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Cambiar de mural</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleRefresh}
                      disabled={refreshing}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
                        aria-hidden="true"
                      />
                      <span>Actualizar</span>
                    </button>

                    <Link
                      href={`/${board.slug}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25"
                    >
                      <span>Ver mural /{board.slug}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-amber-300/25 bg-black/30 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          <span>Modo propietario activo</span>
                        </span>
                        <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] text-amber-100/80">
                          {themeMeta.label}
                        </span>
                      </div>
                      <h3
                        className="font-display mt-2 text-xl font-semibold break-words text-amber-50 sm:text-2xl"
                      >
                        {board.title}
                      </h3>
                    </div>
                    <div className="shrink-0">
                      <CountdownClock
                        unlockAt={board.unlockAt}
                        isUnlocked={board.isUnlocked}
                        isOwner
                        onUnlocked={() => void handleRefresh()}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <CopyButton
                        text={shareUrl}
                        label="Copiar enlace"
                        variant="subtle"
                        size="sm"
                      />
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
                      >
                        <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                      {board.isUnlocked && openableIds.length > 0 ? (
                        sealedOpenableCount > 0 ? (
                          <button
                            type="button"
                            onClick={() => openAll(openableIds)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-3 py-1 text-xs font-bold text-slate-950 transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                          >
                            <MailOpen className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Abrir todas ({sealedOpenableCount})</span>
                          </button>
                        ) : anyRevealed ? (
                          <button
                            type="button"
                            onClick={closeAll}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                          >
                            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Cerrar sobres</span>
                          </button>
                        ) : null
                      ) : null}

                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className={`rounded-full border px-2.5 py-1 transition ${
                          filter === 'all'
                            ? 'border-amber-300 bg-amber-400 text-slate-950'
                            : 'border-white/15 bg-white/5 text-amber-100'
                        }`}
                      >
                        Todas ({board.cards.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilter('visible')}
                        className={`rounded-full border px-2.5 py-1 transition ${
                          filter === 'visible'
                            ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                            : 'border-white/15 bg-white/5 text-emerald-200'
                        }`}
                      >
                        Visibles ({visibleCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilter('hidden')}
                        className={`rounded-full border px-2.5 py-1 transition ${
                          filter === 'hidden'
                            ? 'border-rose-300 bg-rose-400 text-slate-950'
                            : 'border-white/15 bg-white/5 text-rose-200'
                        }`}
                      >
                        Ocultas ({hiddenCount})
                      </button>
                    </div>
                  </div>
                </div>

                {statusNoticeCard ? (
                  <div
                    role="status"
                    className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/55 px-3.5 py-2.5 text-xs text-emerald-100"
                  >
                    <span>
                      ¡Imagen 9:16 descargada! Súbela directo a tu Estado de
                      WhatsApp.
                    </span>
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `✨ Tarjeta de Fin de Año de ${statusNoticeCard.senderName || ANONYMOUS_SENDER_LABEL}:\n"${statusNoticeCard.message ?? ''}"\n\n${CANONICAL_APP_URL}`
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <Share2 className="h-3 w-3" aria-hidden="true" />
                      <span>Enviar texto</span>
                    </a>
                  </div>
                ) : null}

                {actionError ? (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl border border-rose-400/40 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-100"
                  >
                    {actionError}
                  </div>
                ) : null}

                {!board.isUnlocked ? (
                  <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-300/35 bg-amber-950/35 px-3.5 py-3 text-xs leading-relaxed text-amber-100">
                    <Lock
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
                      aria-hidden="true"
                    />
                    <p>
                      <strong className="font-semibold text-amber-200">
                        Sellado hasta el 31 de diciembre al sonar el cañonazo:
                      </strong>{' '}
                      los mensajes se revelarán únicamente para ti al terminar el
                      2026. Nadie más podrá leerlos.
                    </p>
                  </div>
                ) : null}

                <div className="mt-4">
                  {filteredCards.length === 0 ? (
                    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center text-sm text-amber-100/75">
                      {board.cards.length === 0
                        ? 'Aún no hay tarjetas en tu mural. ¡Comparte tu enlace corto!'
                        : 'No hay tarjetas en este filtro.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {filteredCards.map((card) => {
                        const meta =
                          CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
                        const senderLabel =
                          card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
                        const isToggling = Boolean(togglingIds[card.id]);
                        const isExporting = Boolean(exportingIds[card.id]);
                        const isSharingStatus = Boolean(
                          sharingStatusIds[card.id]
                        );
                        const canReadCard =
                          board.isUnlocked && Boolean(card.message);

                        if (canReadCard) {
                          return (
                            <EnvelopeCard3D
                              key={card.id}
                              card={card}
                              stage={getStage(card.id)}
                              formattedDate={formatDate(card.createdAt)}
                              compact
                              shouldFocusOnReveal={lastInteractiveId === card.id}
                              onOpen={() => openSingle(card.id, true)}
                              actions={
                                <div className="flex flex-wrap gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleShareWhatsAppStatus(card)
                                    }
                                    disabled={isSharingStatus}
                                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                                  >
                                    {isSharingStatus ? (
                                      <Loader2
                                        className="h-3 w-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Share2
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>Estado</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadPng(card)}
                                    disabled={isExporting}
                                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
                                  >
                                    {isExporting ? (
                                      <Loader2
                                        className="h-3 w-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Download
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>PNG</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleVisibility(card)}
                                    disabled={isToggling}
                                    className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl border border-current/25 bg-black/20 px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-black/35 disabled:opacity-50"
                                  >
                                    {isToggling ? (
                                      <Loader2
                                        className="h-3 w-3 animate-spin"
                                        aria-hidden="true"
                                      />
                                    ) : card.isHidden ? (
                                      <Eye
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <EyeOff
                                        className="h-3 w-3"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span>
                                      {card.isHidden
                                        ? 'Mostrar sobre'
                                        : 'Ocultar sobre'}
                                    </span>
                                  </button>
                                </div>
                              }
                            />
                          );
                        }

                        return (
                          <article
                            key={card.id}
                            className={`flex flex-col justify-between rounded-2xl border p-4 shadow-md ${
                              meta.surfaceClass
                            } ${
                              card.isHidden
                                ? 'opacity-70 ring-1 ring-rose-400/50'
                                : ''
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2 text-[11px]">
                                <span className="font-semibold opacity-80">
                                  {meta.label}
                                </span>
                                {card.isHidden ? (
                                  <span className="rounded-full bg-rose-950/80 px-2 py-0.5 font-bold text-rose-100">
                                    Oculta
                                  </span>
                                ) : (
                                  <span className="rounded-full bg-emerald-950/50 px-2 py-0.5 font-semibold text-emerald-200">
                                    Visible
                                  </span>
                                )}
                              </div>
                              <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-current/20 bg-black/20 px-3 py-3">
                                <Lock
                                  className="h-3.5 w-3.5 shrink-0 opacity-85"
                                  aria-hidden="true"
                                />
                                <p className="text-xs leading-relaxed opacity-85">
                                  Mensaje sellado hasta el 31 de diciembre al sonar el cañonazo.
                                </p>
                              </div>
                            </div>

                            <div className="mt-4 border-t border-current/15 pt-3">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="truncate font-semibold">
                                  — {senderLabel}
                                </span>
                                <span className="shrink-0 opacity-70">
                                  {formatDate(card.createdAt)}
                                </span>
                              </div>
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleVisibility(card)}
                                  disabled={isToggling}
                                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-current/25 bg-black/20 px-2.5 py-1.5 text-[11px] font-semibold transition hover:bg-black/35 disabled:opacity-50"
                                >
                                  {isToggling ? (
                                    <Loader2
                                      className="h-3 w-3 animate-spin"
                                      aria-hidden="true"
                                    />
                                  ) : card.isHidden ? (
                                    <Eye
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <EyeOff
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span>
                                    {card.isHidden ? 'Mostrar sobre' : 'Ocultar sobre'}
                                  </span>
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()
        )}
        </div>
      </div>
    </div>,
    document.body
  );
}
