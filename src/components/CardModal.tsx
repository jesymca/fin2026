'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Download,
  KeyRound,
  Loader2,
  Lock,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import { ANONYMOUS_SENDER_LABEL, CARD_STYLE_META } from '@/lib/constants';
import { renderCardToPngBlob } from '@/lib/card-export';
import type { BoardCardItem } from '@/lib/types';

interface CardModalProps {
  card: BoardCardItem | null;
  boardTitle: string;
  boardSlug: string;
  isUnlocked: boolean;
  isOwner: boolean;
  onClose: () => void;
}

function formatCardDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp));
}

export function CardModal({
  card,
  boardTitle,
  boardSlug,
  isUnlocked,
  isOwner,
  onClose,
}: CardModalProps) {
  const [exporting, setExporting] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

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

  if (!card) {
    return null;
  }

  const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
  const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
  const canReadMessage = isUnlocked || isOwner;
  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function';

  async function handleDownloadPng() {
    if (!card) return;
    setExporting(true);
    setExportError(null);
    try {
      const blob = await renderCardToPngBlob(card, boardTitle);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `tarjeta-fin-2026-${card.id.slice(0, 8)}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setExportError('No se pudo generar la imagen PNG en este navegador.');
    } finally {
      setExporting(false);
    }
  }

  async function handleSharePng() {
    if (!card) return;
    setSharing(true);
    setExportError(null);
    try {
      const blob = await renderCardToPngBlob(card, boardTitle);
      const file = new File([blob], `tarjeta-fin-2026-${card.id.slice(0, 8)}.png`, {
        type: 'image/png',
      });
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        navigator.canShare?.({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: `Tarjeta de ${senderLabel}`,
          text: `${boardTitle} · Tarjeta de Fin de Año`,
        });
      } else {
        await handleDownloadPng();
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      setExportError('No se pudo compartir directamente; prueba con Descargar PNG.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="card-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`relative w-full max-w-lg overflow-hidden rounded-3xl border p-5 shadow-2xl sm:p-7 ${
          canReadMessage ? meta.surfaceClass : meta.envelopeClass
        }`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Subtle decorative inner frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-2xl border border-current/15"
        />

        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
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
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar tarjeta"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-current/20 bg-black/15 transition hover:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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

            <blockquote className="font-display mt-4 max-h-[45vh] overflow-y-auto pr-1 text-lg leading-relaxed whitespace-pre-wrap break-words sm:text-xl">
              {card.message ?? ''}
            </blockquote>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-current/15 pt-4">
              <div>
                <p className="font-display text-base font-semibold">
                  — {senderLabel}
                </p>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs opacity-70">
                  <Calendar className="h-3 w-3" aria-hidden="true" />
                  <span>Enviada el {formatCardDate(card.createdAt)}</span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
                >
                  {exporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>Descargar imagen (PNG)</span>
                </button>

                {canShareFiles ? (
                  <button
                    type="button"
                    onClick={handleSharePng}
                    disabled={sharing}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/15 px-3 py-2 text-xs font-semibold transition hover:bg-black/25 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
                  >
                    {sharing ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Share2 className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>Compartir</span>
                  </button>
                ) : null}
              </div>
            </div>

            {exportError ? (
              <p role="alert" className="mt-3 text-xs font-medium text-rose-300">
                {exportError}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="relative mt-6 flex flex-col items-center py-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300/50 bg-rose-700/80 text-amber-100 shadow-lg">
              <Lock className="h-7 w-7" aria-hidden="true" />
            </div>

            <h3 className="font-display mt-4 text-xl font-semibold sm:text-2xl">
              Tarjeta sellada hasta Fin de Año
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed opacity-85">
              Dejada con cariño por <strong>{senderLabel}</strong> el{' '}
              {formatCardDate(card.createdAt)}. Su mensaje se revelará cuando la
              cuenta regresiva llegue a cero.
            </p>

            <Link
              href={`/abrir?slug=${encodeURIComponent(boardSlug)}`}
              className="mt-6 inline-flex items-center gap-1.5 rounded-xl border border-current/25 bg-black/15 px-4 py-2 text-xs font-semibold transition hover:bg-black/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>¿Creaste este mural? Abrir con código privado</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
