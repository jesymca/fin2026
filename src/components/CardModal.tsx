'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  Calendar,
  Crown,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { ANONYMOUS_SENDER_LABEL, CARD_STYLE_META } from '@/lib/constants';
import { renderCardToPngBlob } from '@/lib/card-export';
import type { BoardCardItem } from '@/lib/types';
import { CardMessageText } from './CardMessageText';

interface CardModalProps {
  card: BoardCardItem | null;
  boardTitle: string;
  boardSlug: string;
  shareUrl?: string;
  isUnlocked: boolean;
  isOwner: boolean;
  togglingHidden?: boolean;
  onToggleHidden?: (card: BoardCardItem) => void | Promise<void>;
  onRequestOwnerUnlock?: () => void;
  onClose: () => void;
}

function formatCardDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp));
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function CardModal({
  card,
  boardTitle,
  boardSlug,
  shareUrl,
  isUnlocked,
  isOwner,
  togglingHidden = false,
  onToggleHidden,
  onRequestOwnerUnlock,
  onClose,
}: CardModalProps) {
  const [exporting, setExporting] = useState(false);
  const [sharingStatus, setSharingStatus] = useState(false);
  const [statusDownloadNotice, setStatusDownloadNotice] = useState<{
    cardId: string;
    message: string;
  } | null>(null);
  const [exportError, setExportError] = useState<{
    cardId: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (!card) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [card, onClose]);

  if (!card || typeof document === 'undefined') {
    return null;
  }

  const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
  const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
  const canReadMessage = isUnlocked && isOwner;
  const resolvedShareUrl =
    shareUrl ??
    (typeof window !== 'undefined'
      ? `${window.location.origin}/${boardSlug}`
      : `/${boardSlug}`);

  const whatsappTextHref = `https://wa.me/?text=${encodeURIComponent(
    `✨ Tarjeta de Fin de Año de ${senderLabel}:\n"${card.message ?? ''}"\n\nCrea el tuyo en https://fin2026-2027.vercel.app/`
  )}`;

  async function handleDownloadPng() {
    if (!card) return;
    setExporting(true);
    setExportError(null);
    try {
      const blob = await renderCardToPngBlob(card, boardTitle, {
        format: 'card',
        shareUrl: resolvedShareUrl,
      });
      triggerBlobDownload(blob, `tarjeta-fin-2026-${card.id.slice(0, 8)}.png`);
    } catch {
      setExportError({
        cardId: card.id,
        message: 'No se pudo generar la imagen PNG en este navegador.',
      });
    } finally {
      setExporting(false);
    }
  }

  async function handleShareWhatsAppStatus() {
    if (!card) return;
    setSharingStatus(true);
    setExportError(null);
    setStatusDownloadNotice(null);

    try {
      const blob = await renderCardToPngBlob(card, boardTitle, {
        format: 'status',
        shareUrl: resolvedShareUrl,
      });
      const filename = `estado-fin-2026-${card.id.slice(0, 8)}.png`;
      const file = new File([blob], filename, { type: 'image/png' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `Tarjeta de ${senderLabel}`,
          text: `${boardTitle} · Tarjeta de Fin de Año`,
        });
        return;
      }

      triggerBlobDownload(blob, filename);
      setStatusDownloadNotice({
        cardId: card.id,
        message:
          '¡Imagen 9:16 descargada! Súbela directo a tu Estado de WhatsApp.',
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setExportError({
        cardId: card.id,
        message:
          'No se pudo compartir directamente; prueba con Descargar PNG.',
      });
    } finally {
      setSharingStatus(false);
    }
  }

  const activeStatusNotice =
    statusDownloadNotice?.cardId === card.id
      ? statusDownloadNotice.message
      : null;
  const activeError =
    exportError?.cardId === card.id ? exportError.message : null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-modal-title"
      className="card3d-stage fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        key={card.id}
        className={`card-modal-emerge relative max-h-[86dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-7 ${
          canReadMessage ? meta.surfaceClass : meta.envelopeClass
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {canReadMessage ? (
          <div
            aria-hidden="true"
            className="envelope3d-gold-reveal pointer-events-none absolute inset-0 rounded-3xl border-2 border-amber-300/75"
          />
        ) : null}

        {/* Subtle decorative inner frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-2xl border border-current/15"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${meta.accentDot}`}
              aria-hidden="true"
            />
            <span
              id="card-modal-title"
              className="text-xs font-semibold tracking-wider uppercase opacity-80"
            >
              {canReadMessage ? meta.label : 'Sobre sellado'}
            </span>
            {isOwner && card.isHidden ? (
              <span className="rounded-full border border-rose-300/45 bg-rose-950/70 px-2 py-0.5 text-[10px] font-bold text-rose-100">
                Oculta al público
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tarjeta"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-current/20 bg-black/15 transition hover:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {canReadMessage ? (
          <div className="relative mt-5">
            <div className="flex items-center gap-1.5 text-xs opacity-75">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{boardTitle}</span>
            </div>

            <blockquote className="font-display mt-4 max-h-[38vh] overflow-y-auto pr-1 text-lg leading-relaxed whitespace-pre-wrap break-words sm:text-xl">
              <CardMessageText
                message={card.message}
                segments={card.messageSegments}
                style={card.style}
              />
            </blockquote>

            <div className="mt-6 border-t border-current/15 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-display text-base font-semibold">
                    — {senderLabel}
                  </p>
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs opacity-70">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    <span>Enviada el {formatCardDate(card.createdAt)}</span>
                  </p>
                </div>

                {isOwner && onToggleHidden ? (
                  <button
                    type="button"
                    onClick={() => onToggleHidden(card)}
                    disabled={togglingHidden}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/20 px-3 py-1.5 text-xs font-semibold transition hover:bg-black/35 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    {togglingHidden ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : card.isHidden ? (
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{card.isHidden ? 'Mostrar' : 'Ocultar'}</span>
                  </button>
                ) : null}
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  onClick={handleShareWhatsAppStatus}
                  disabled={sharingStatus}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-emerald-400 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 sm:text-sm"
                >
                  {sharingStatus ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Compartir en Estado de WhatsApp</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2.5 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Descargar PNG</span>
                </button>
              </div>
            </div>

            {activeStatusNotice ? (
              <div
                role="status"
                className="mt-3 flex flex-col gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/55 p-3 text-xs text-emerald-100"
              >
                <p className="font-medium">{activeStatusNotice}</p>
                <a
                  href={whatsappTextHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 font-bold text-slate-950 transition hover:bg-emerald-400"
                >
                  <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Enviar texto por WhatsApp</span>
                </a>
              </div>
            ) : null}

            {activeError ? (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-300">
                {activeError}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="relative mt-6 flex flex-col items-center py-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300/50 bg-rose-700/80 text-amber-100 shadow-lg">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>

            <h3 className="font-display mt-4 text-xl font-semibold sm:text-2xl">
              {isOwner
                ? 'Tarjeta sellada hasta el cañonazo del 31'
                : isUnlocked
                  ? 'Mensaje privado del propietario'
                  : 'Tarjeta sellada hasta el cañonazo del 31'}
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed opacity-85">
              {isOwner ? (
                <>
                  Dejada con cariño por <strong>{senderLabel}</strong> el{' '}
                  {formatCardDate(card.createdAt)}. Todos tus mensajes se
                  desbloquearán automáticamente el{' '}
                  <strong>31 de diciembre al sonar el cañonazo</strong> solo
                  para ti.
                </>
              ) : isUnlocked ? (
                <>
                  Dejada por <strong>{senderLabel}</strong> el{' '}
                  {formatCardDate(card.createdAt)}. Por privacidad, solo la
                  persona dueña de este mural puede leer los mensajes.
                </>
              ) : (
                <>
                  Dejada con cariño por <strong>{senderLabel}</strong> el{' '}
                  {formatCardDate(card.createdAt)}. Permanecerá sellada hasta el
                  31 de diciembre al sonar el cañonazo y solo podrá leerla el
                  propietario.
                </>
              )}
            </p>

            {isOwner && onToggleHidden ? (
              <button
                type="button"
                onClick={() => onToggleHidden(card)}
                disabled={togglingHidden}
                className="mt-5 inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/20 px-4 py-2 text-xs font-semibold transition hover:bg-black/35 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {togglingHidden ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : card.isHidden ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {card.isHidden
                    ? 'Mostrar sobre en el muro'
                    : 'Ocultar sobre del muro'}
                </span>
              </button>
            ) : !isOwner && onRequestOwnerUnlock ? (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequestOwnerUnlock();
                }}
                className="mt-6 inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/15 px-4 py-2 text-xs font-semibold transition hover:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>¿Es tu mural? Abrir con «Este es mi mural»</span>
              </button>
            ) : !isOwner ? (
              <Link
                href={`/abrir?slug=${encodeURIComponent(boardSlug)}`}
                className="mt-6 inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/15 px-4 py-2 text-xs font-semibold transition hover:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                <span>¿Creaste este mural? Abrir con tu clave</span>
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
