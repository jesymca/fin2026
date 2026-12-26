'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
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

interface OwnerPortalClientProps {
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

export function OwnerPortalClient({ initialSlug = '' }: OwnerPortalClientProps) {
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
  const slugInput = slugOverride ?? (initialSlug || deviceBoards[0]?.slug || '');
  const setSlugInput = (value: string) => setSlugOverride(value);
  const [codeInput, setCodeInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [ownerCode, setOwnerCode] = useState('');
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
      throw new Error('Clave privada incorrecta o mural expirado');
    }

    return payload;
  }

  async function handleUnlockSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setActionError(null);

    const cleanSlug = extractSlugFromInput(slugInput);
    const cleanCode = codeInput.trim();

    if (!cleanSlug) {
      setError('Introduce el enlace o identificador de tu mural.');
      return;
    }
    if (cleanCode.length < 4) {
      setError('Introduce tu clave privada (mínimo 4 caracteres).');
      return;
    }

    setLoading(true);
    setWrongPasswordAttempted(false);
    try {
      const unlockedBoard = await fetchOwnerBoard(cleanSlug, cleanCode);
      setBoard(unlockedBoard);
      setOwnerCode(cleanCode);
      saveDeviceBoard({
        slug: unlockedBoard.slug,
        title: unlockedBoard.title,
        theme: unlockedBoard.theme,
        createdAt: unlockedBoard.createdAt,
      });
    } catch (err) {
      setWrongPasswordAttempted(true);
      setError(
        err instanceof Error
          ? `${err.message}. Si intentaste abrir un mural que no es tuyo, revisa abajo los murales creados desde este dispositivo.`
          : 'Clave privada incorrecta. Revisa abajo los murales creados desde este dispositivo.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRefresh() {
    if (!board || !ownerCode) return;
    setRefreshing(true);
    setActionError(null);
    try {
      const updated = await fetchOwnerBoard(board.slug, ownerCode);
      setBoard(updated);
    } catch {
      setActionError('No pudimos actualizar las tarjetas en este momento.');
    } finally {
      setRefreshing(false);
    }
  }

  async function handleToggleVisibility(card: BoardCardItem) {
    if (!board || !ownerCode) return;
    const nextHidden = !card.isHidden;
    setActionError(null);
    setTogglingIds((prev) => ({ ...prev, [card.id]: true }));

    try {
      const response = await fetch(`/api/cards/${encodeURIComponent(card.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-owner-code': ownerCode,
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
    setOwnerCode('');
    setCodeInput('');
    setShowPassword(false);
    setStatusNoticeCard(null);
    setActionError(null);
  }

  if (!board) {
    return (
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>
        </div>

        <form
          onSubmit={handleUnlockSubmit}
          className="rounded-3xl border border-amber-300/30 bg-[#0d1426]/90 p-5 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-8"
          noValidate
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-amber-50">
                Abrir mi mural
              </h1>
              <p className="text-xs text-amber-100/75 sm:text-sm">
                Gestiona tus sobres y, el 31 de diciembre al sonar el cañonazo, lee en privado tus tarjetas y compártelas en WhatsApp.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="owner-slug"
                className="block text-sm font-semibold text-amber-100"
              >
                Enlace o identificador del mural
              </label>
              <input
                id="owner-slug"
                name="slug"
                type="text"
                required
                value={slugInput}
                onChange={(event) => {
                  setSlugInput(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ej. k7m9 o pega https://fin2026-2027.vercel.app/k7m9"
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
              />
            </div>

            <div>
              <label
                htmlFor="owner-code"
                className="block text-sm font-semibold text-amber-100"
              >
                Tu clave privada
              </label>
              <div className="relative mt-1.5">
                <input
                  id="owner-code"
                  name="ownerCode"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={codeInput}
                  onChange={(event) => {
                    setCodeInput(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="La clave que elegiste al crear el mural"
                  className="w-full rounded-2xl border border-white/15 bg-black/35 py-3 pr-12 pl-4 text-sm text-amber-100 placeholder:text-amber-100/35 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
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
          </div>

          {error ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 sm:text-sm"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          {wrongPasswordAttempted ? (
            <div className="mt-4 rounded-2xl border border-amber-300/35 bg-amber-950/35 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-200 uppercase">
                <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Murales creados desde este dispositivo</span>
              </p>
              {deviceBoards.length === 0 ? (
                <p className="mt-2 text-xs text-amber-100/80">
                  No encontramos murales creados desde este navegador todavía.
                </p>
              ) : (
                <div className="mt-2.5 space-y-2">
                  {deviceBoards.map((entry) => (
                    <div
                      key={entry.slug}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-amber-50">
                          {entry.title}
                        </p>
                        <p className="font-mono text-[11px] text-amber-200/85">
                          /{entry.slug}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSlugInput(entry.slug);
                          setCodeInput('');
                          setError(null);
                          setWrongPasswordAttempted(false);
                        }}
                        className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-slate-950 transition hover:bg-amber-300"
                      >
                        Usar este
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Verificando clave...</span>
              </>
            ) : (
              <>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Entrar como propietario</span>
              </>
            )}
          </button>
        </form>
      </div>
    );
  }

  const themeMeta = THEME_META[board.theme] ?? THEME_META['gold-night'];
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
  const anyRevealed = openableIds.some((id) => getStage(id) !== 'sealed');

  const shareUrl =
    mounted && typeof window !== 'undefined'
      ? `${window.location.origin}/${board.slug}`
      : `/${board.slug}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `✨ Déjame una tarjeta en nuestro muro de Fin de Año "${board.title}":\n${shareUrl}`
  )}`;

  return (
    <div className="mx-auto w-full max-w-5xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleLockOut}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cambiar de mural</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-white/10 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Actualizar</span>
          </button>

          <Link
            href={`/${board.slug}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <span>Ver muro público</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Console Header */}
      <section className="rounded-3xl border border-amber-300/25 bg-[#0d1426]/85 p-5 shadow-2xl backdrop-blur-md sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Modo propietario activo</span>
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-amber-100/80">
                {themeMeta.label}
              </span>
            </div>
            <h1 className="font-display mt-3 text-2xl font-semibold break-words text-amber-50 sm:text-3xl">
              {board.title}
            </h1>
            <p className="mt-1 text-xs text-amber-100/75 sm:text-sm">
              {board.isUnlocked
                ? 'Tus tarjetas ya están abiertas solo para ti. Compártelas como hoja escrita en tus Estados de WhatsApp.'
                : 'Tus tarjetas permanecerán selladas hasta el 31 de diciembre al sonar el cañonazo (solo tú podrás leerlas).'}
            </p>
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

        {/* Share bar & Stats */}
        <div className="mt-6 flex flex-col gap-4 border-t border-white/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <CopyButton
              text={shareUrl}
              label="Copiar enlace público"
              variant="subtle"
              size="sm"
            />
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Compartir por WhatsApp</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            {board.isUnlocked && openableIds.length > 0 ? (
              sealedOpenableCount > 0 ? (
                <button
                  type="button"
                  onClick={() => openAll(openableIds)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-3.5 py-1 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                >
                  <MailOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Abrir todas ({sealedOpenableCount})</span>
                </button>
              ) : anyRevealed ? (
                <button
                  type="button"
                  onClick={closeAll}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-3 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Cerrar sobres</span>
                </button>
              ) : null
            ) : null}

            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full border px-3 py-1 transition ${
                filter === 'all'
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10'
              }`}
            >
              Todas ({board.cards.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('visible')}
              className={`rounded-full border px-3 py-1 transition ${
                filter === 'visible'
                  ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                  : 'border-white/15 bg-white/5 text-emerald-200 hover:bg-white/10'
              }`}
            >
              Visibles ({visibleCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter('hidden')}
              className={`rounded-full border px-3 py-1 transition ${
                filter === 'hidden'
                  ? 'border-rose-300 bg-rose-400 text-slate-950'
                  : 'border-white/15 bg-white/5 text-rose-200 hover:bg-white/10'
              }`}
            >
              Ocultas ({hiddenCount})
            </button>
          </div>
        </div>
      </section>

      {statusNoticeCard ? (
        <div
          role="status"
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-950/55 px-4 py-3 text-xs text-emerald-100 sm:text-sm"
        >
          <span>
            ¡Imagen 9:16 descargada! Súbela directo a tu Estado de WhatsApp.
          </span>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(
              `✨ Tarjeta de Fin de Año de ${statusNoticeCard.senderName || ANONYMOUS_SENDER_LABEL}:\n"${statusNoticeCard.message ?? ''}"\n\n${CANONICAL_APP_URL}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Enviar texto por WhatsApp</span>
          </a>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="mt-4 rounded-2xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 sm:text-sm"
        >
          {actionError}
        </div>
      ) : null}

      {!board.isUnlocked ? (
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300/35 bg-amber-950/35 px-4 py-3.5 text-xs leading-relaxed text-amber-100 sm:text-sm">
          <Lock
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold text-amber-200">
              Sobres sellados hasta el 31 de diciembre al sonar el cañonazo:
            </strong>{' '}
            para mantener la magia del Fin de Año, los mensajes permanecerán
            cerrados hasta el último segundo del 2026. Al sonar el cañonazo, solo
            tú podrás abrirlos y publicarlos como hoja escrita en tus Estados de
            WhatsApp.
          </p>
        </div>
      ) : null}

      {/* Cards management grid */}
      <section className="mt-6">
        {filteredCards.length === 0 ? (
          <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-8 text-center">
            <p className="font-display text-lg text-amber-100">
              {board.cards.length === 0
                ? 'Aún no hay tarjetas en este mural ✨'
                : 'No hay tarjetas en este filtro.'}
            </p>
            <p className="mt-1 text-sm text-amber-100/70">
              Comparte el enlace público para empezar a recibir mensajes de Fin de Año.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {filteredCards.map((card) => {
              const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
              const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
              const isToggling = Boolean(togglingIds[card.id]);
              const isExporting = Boolean(exportingIds[card.id]);
              const isSharingStatus = Boolean(sharingStatusIds[card.id]);
              const canReadCard = board.isUnlocked && Boolean(card.message);

              if (canReadCard) {
                return (
                  <EnvelopeCard3D
                    key={card.id}
                    card={card}
                    stage={getStage(card.id)}
                    formattedDate={formatDate(card.createdAt)}
                    shouldFocusOnReveal={lastInteractiveId === card.id}
                    onOpen={() => openSingle(card.id, true)}
                    actions={
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleShareWhatsAppStatus(card)}
                          disabled={isSharingStatus}
                          className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                        >
                          {isSharingStatus ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Estado de WhatsApp</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDownloadPng(card)}
                          disabled={isExporting}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                        >
                          {isExporting ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : (
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>Descargar PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleVisibility(card)}
                          disabled={isToggling}
                          className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-current/25 bg-black/20 px-3 py-2 text-xs font-semibold transition hover:bg-black/35 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        >
                          {isToggling ? (
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                          ) : card.isHidden ? (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          <span>
                            {card.isHidden ? 'Mostrar sobre' : 'Ocultar sobre'}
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
                  className={`flex flex-col justify-between rounded-2xl border p-5 shadow-lg transition ${
                    meta.surfaceClass
                  } ${card.isHidden ? 'opacity-70 ring-1 ring-rose-400/50' : ''}`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${meta.accentDot}`}
                          aria-hidden="true"
                        />
                        <span className="text-xs font-semibold opacity-80">
                          {meta.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {card.isHidden ? (
                          <span className="rounded-full border border-rose-300/45 bg-rose-950/70 px-2.5 py-0.5 text-[11px] font-bold text-rose-100">
                            Oculta al público
                          </span>
                        ) : (
                          <span className="rounded-full border border-emerald-400/35 bg-emerald-950/40 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                            Visible
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-3 rounded-xl border border-current/20 bg-black/20 px-3.5 py-4">
                      <Lock
                        className="h-4 w-4 shrink-0 opacity-85"
                        aria-hidden="true"
                      />
                      <p className="text-xs leading-relaxed opacity-85 sm:text-sm">
                        Mensaje sellado hasta el 31 de diciembre al sonar el cañonazo.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 border-t border-current/15 pt-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold">— {senderLabel}</span>
                      <span className="opacity-70">{formatDate(card.createdAt)}</span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(card)}
                        disabled={isToggling}
                        className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-current/25 bg-black/20 px-3 py-2 text-xs font-semibold transition hover:bg-black/35 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                      >
                        {isToggling ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : card.isHidden ? (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{card.isHidden ? 'Mostrar sobre' : 'Ocultar sobre'}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
