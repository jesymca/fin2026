'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Send, Sparkles, X } from 'lucide-react';
import {
  CARD_STYLE_META,
  MAX_MESSAGE_LENGTH,
  MAX_SENDER_LENGTH,
} from '@/lib/constants';
import {
  CARD_STYLES,
  type BoardCardItem,
  type CardStyle,
  type CreateCardResponse,
} from '@/lib/types';

interface LeaveCardModalProps {
  slug: string;
  isOpen: boolean;
  isUnlocked: boolean;
  onClose: () => void;
  onCardCreated: (card: BoardCardItem) => void;
}

export function LeaveCardModal({
  slug,
  isOpen,
  isUnlocked,
  onClose,
  onCardCreated,
}: LeaveCardModalProps) {
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [style, setStyle] = useState<CardStyle>('classic');
  const [website, setWebsite] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentCard, setSentCard] = useState<BoardCardItem | null>(null);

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

  if (!isOpen) {
    return null;
  }

  function resetForAnother() {
    setSentCard(null);
    setMessage('');
    setError(null);
  }

  function handleCloseModal() {
    setSentCard(null);
    setError(null);
    onClose();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError('Escribe un mensaje para dejar tu tarjeta.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/cards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          slug,
          senderName: senderName.trim() || undefined,
          message: trimmedMessage,
          style,
          website,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (CreateCardResponse & { error?: string; message?: string })
        | null;

      if (!response.ok || !payload || !payload.card) {
        setError(
          payload?.error ??
            payload?.message ??
            'No pudimos guardar tu tarjeta. Intenta de nuevo en unos segundos.'
        );
        return;
      }

      const newCard: BoardCardItem = {
        id: payload.card.id,
        senderName: payload.card.senderName,
        style: payload.card.style,
        createdAt: payload.card.createdAt,
        ...(isUnlocked ? { message: trimmedMessage } : {}),
      };

      onCardCreated(newCard);
      setSentCard(newCard);
    } catch {
      setError('Error de red al enviar la tarjeta. Revisa tu conexión.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-card-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={handleCloseModal}
    >
      <div
        className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-amber-300/30 bg-[#0d1426] p-5 text-amber-50 shadow-2xl sm:max-w-xl sm:rounded-3xl sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h2 id="leave-card-title" className="font-display text-xl font-semibold">
              Dejar una tarjeta de Fin de Año
            </h2>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Cerrar formulario"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-amber-100 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {sentCard ? (
          <div className="mt-6 flex flex-col items-center py-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-200">
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </div>
            <h3 className="font-display mt-4 text-2xl font-semibold text-amber-50">
              ¡Tarjeta guardada en la cápsula!
            </h3>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-amber-100/80">
              {isUnlocked
                ? 'Tu deseo ya es visible en el muro infinito para celebrar juntos.'
                : 'Tu sobre ya flota en el muro infinito y permanecerá sellado hasta el 31 de diciembre a medianoche.'}
            </p>
            <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={handleCloseModal}
                className="inline-flex flex-1 items-center justify-center rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                Ver en el muro
              </button>
              <button
                type="button"
                onClick={resetForAnother}
                className="inline-flex flex-1 items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
              >
                Dejar otra tarjeta
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
            {/* Honeypot invisible field */}
            <input
              type="text"
              name="website"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              className="sr-only"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
            />

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="card-sender"
                  className="text-sm font-semibold text-amber-100"
                >
                  Tu firma
                </label>
                <span className="font-mono text-xs text-amber-200/60">
                  {senderName.length}/{MAX_SENDER_LENGTH}
                </span>
              </div>
              <input
                id="card-sender"
                name="senderName"
                type="text"
                maxLength={MAX_SENDER_LENGTH}
                value={senderName}
                onChange={(event) => setSenderName(event.target.value)}
                placeholder="Para que sepa de quién es la tarjeta"
                className="mt-1.5 w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-amber-50 placeholder:text-amber-100/45 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="card-message"
                  className="text-sm font-semibold text-amber-100"
                >
                  Tu deseo para este Fin de Año
                </label>
                <span
                  className={`font-mono text-xs ${
                    message.length >= MAX_MESSAGE_LENGTH - 25
                      ? 'text-amber-300'
                      : 'text-amber-200/60'
                  }`}
                >
                  {message.length} / {MAX_MESSAGE_LENGTH}
                </span>
              </div>
              <textarea
                id="card-message"
                name="message"
                required
                rows={4}
                maxLength={MAX_MESSAGE_LENGTH}
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value);
                  if (error) setError(null);
                }}
                placeholder="Escribe un agradecimiento, un recuerdo especial o un deseo bonito para el 2027..."
                className="mt-1.5 w-full resize-y rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-sm leading-relaxed text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
              />
            </div>

            <div>
              <span
                id="card-style-label"
                className="block text-sm font-semibold text-amber-100"
              >
                Diseño de tu tarjeta
              </span>
              <div
                role="radiogroup"
                aria-labelledby="card-style-label"
                className="mt-2 grid grid-cols-2 gap-2.5 sm:grid-cols-3"
              >
                {CARD_STYLES.map((styleId) => {
                  const meta = CARD_STYLE_META[styleId];
                  const selected = style === styleId;
                  return (
                    <button
                      key={styleId}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setStyle(styleId)}
                      className={`rounded-2xl border p-2.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                        meta.surfaceClass
                      } ${
                        selected
                          ? 'ring-2 ring-amber-300 ring-offset-2 ring-offset-[#0d1426]'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 shrink-0 rounded-full ${meta.accentDot}`}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-bold">
                          {meta.label}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-1 text-[11px] opacity-80">
                        {meta.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                className="rounded-2xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 sm:text-sm"
              >
                {error}
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Sellando tarjeta...</span>
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>Enviar tarjeta al muro</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
