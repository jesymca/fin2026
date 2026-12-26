'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Loader2, Mail, Send, Sparkles, X } from 'lucide-react';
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
import { usePrefersReducedMotion } from '@/lib/use-reduced-motion';

type SendStage = 'idle' | 'folding' | 'sent';

const FOLD_ANIMATION_MS = 960;
const REDUCED_FOLD_ANIMATION_MS = 160;

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

interface LeaveCardModalProps {
  slug: string;
  boardTitle?: string;
  isOpen: boolean;
  isUnlocked: boolean;
  onClose: () => void;
  onCardCreated: (card: BoardCardItem) => void;
}

interface CardComposerPalette {
  isLight: boolean;
  headerBg: string;
  headerBorder: string;
  closeBtn: string;
  titleIcon: string;
  muted: string;
  label: string;
  counter: string;
  counterWarn: string;
  input: string;
  sheet: string;
  sheetLine: string;
  ringOffset: string;
  ringActive: string;
  submitBtn: string;
  secondaryBtn: string;
  errorBox: string;
}

const CARD_COMPOSER_PALETTES: Record<CardStyle, CardComposerPalette> = {
  classic: {
    isLight: false,
    headerBg: 'bg-[#121728]/90',
    headerBorder: 'border-amber-400/20',
    closeBtn: 'border-amber-200/25 bg-white/10 text-amber-50 hover:bg-white/20',
    titleIcon: 'text-amber-300',
    muted: 'text-amber-100/75',
    label: 'text-amber-100',
    counter: 'text-amber-200/70',
    counterWarn: 'text-amber-300',
    input:
      'border-amber-300/25 bg-black/35 text-amber-50 placeholder:text-amber-100/45 focus:border-amber-300 focus-visible:ring-amber-400/50',
    sheet: 'border-amber-400/35 bg-black/25',
    sheetLine: 'border-amber-300/20',
    ringOffset: 'ring-offset-[#121728]',
    ringActive: 'ring-amber-300',
    submitBtn:
      'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-amber-500/20',
    secondaryBtn:
      'border-white/20 bg-white/10 text-amber-50 hover:bg-white/15',
    errorBox: 'border-rose-400/40 bg-rose-950/60 text-rose-100',
  },
  spark: {
    isLight: false,
    headerBg: 'bg-[#26140c]/90',
    headerBorder: 'border-orange-300/25',
    closeBtn: 'border-orange-200/25 bg-white/10 text-orange-50 hover:bg-white/20',
    titleIcon: 'text-orange-300',
    muted: 'text-orange-100/80',
    label: 'text-orange-100',
    counter: 'text-orange-200/75',
    counterWarn: 'text-yellow-300',
    input:
      'border-orange-300/30 bg-black/35 text-orange-50 placeholder:text-orange-100/45 focus:border-orange-300 focus-visible:ring-orange-400/50',
    sheet: 'border-orange-300/35 bg-black/25',
    sheetLine: 'border-orange-300/20',
    ringOffset: 'ring-offset-[#26140c]',
    ringActive: 'ring-orange-300',
    submitBtn:
      'bg-gradient-to-r from-orange-300 via-amber-300 to-yellow-300 text-slate-950 shadow-orange-500/20',
    secondaryBtn:
      'border-white/20 bg-white/10 text-orange-50 hover:bg-white/15',
    errorBox: 'border-rose-300/45 bg-rose-950/65 text-rose-100',
  },
  pine: {
    isLight: false,
    headerBg: 'bg-[#091f17]/90',
    headerBorder: 'border-emerald-300/25',
    closeBtn:
      'border-emerald-200/25 bg-white/10 text-emerald-50 hover:bg-white/20',
    titleIcon: 'text-emerald-300',
    muted: 'text-emerald-100/80',
    label: 'text-emerald-100',
    counter: 'text-emerald-200/75',
    counterWarn: 'text-amber-300',
    input:
      'border-emerald-300/30 bg-black/35 text-emerald-50 placeholder:text-emerald-100/45 focus:border-emerald-300 focus-visible:ring-emerald-400/50',
    sheet: 'border-emerald-300/35 bg-black/25',
    sheetLine: 'border-emerald-300/20',
    ringOffset: 'ring-offset-[#091f17]',
    ringActive: 'ring-emerald-300',
    submitBtn:
      'bg-gradient-to-r from-emerald-300 via-teal-200 to-amber-300 text-slate-950 shadow-emerald-600/20',
    secondaryBtn:
      'border-white/20 bg-white/10 text-emerald-50 hover:bg-white/15',
    errorBox: 'border-rose-400/45 bg-rose-950/60 text-rose-100',
  },
  crimson: {
    isLight: false,
    headerBg: 'bg-[#2c0b16]/90',
    headerBorder: 'border-rose-300/25',
    closeBtn: 'border-rose-200/25 bg-white/10 text-rose-50 hover:bg-white/20',
    titleIcon: 'text-rose-300',
    muted: 'text-rose-100/80',
    label: 'text-rose-100',
    counter: 'text-rose-200/75',
    counterWarn: 'text-amber-300',
    input:
      'border-rose-300/30 bg-black/35 text-rose-50 placeholder:text-rose-100/45 focus:border-rose-300 focus-visible:ring-rose-400/50',
    sheet: 'border-rose-300/35 bg-black/25',
    sheetLine: 'border-rose-300/20',
    ringOffset: 'ring-offset-[#2c0b16]',
    ringActive: 'ring-rose-300',
    submitBtn:
      'bg-gradient-to-r from-rose-300 via-amber-200 to-amber-300 text-slate-950 shadow-rose-600/20',
    secondaryBtn:
      'border-white/20 bg-white/10 text-rose-50 hover:bg-white/15',
    errorBox: 'border-amber-300/45 bg-black/45 text-amber-100',
  },
  snow: {
    isLight: true,
    headerBg: 'bg-[#fbf7ee]/95',
    headerBorder: 'border-amber-900/15',
    closeBtn:
      'border-amber-900/20 bg-amber-900/5 text-stone-800 hover:bg-amber-900/15',
    titleIcon: 'text-amber-700',
    muted: 'text-stone-600',
    label: 'text-stone-800',
    counter: 'text-amber-900/70',
    counterWarn: 'text-rose-700',
    input:
      'border-amber-900/20 bg-white/85 text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus-visible:ring-amber-500/40',
    sheet: 'border-amber-800/25 bg-white/80',
    sheetLine: 'border-amber-800/20',
    ringOffset: 'ring-offset-[#f7f2e7]',
    ringActive: 'ring-amber-700',
    submitBtn:
      'bg-gradient-to-r from-amber-800 via-amber-700 to-amber-800 text-amber-50 shadow-amber-900/20',
    secondaryBtn:
      'border-amber-900/20 bg-white/75 text-stone-800 hover:bg-white',
    errorBox: 'border-rose-400/60 bg-rose-50 text-rose-900',
  },
  aurora: {
    isLight: false,
    headerBg: 'bg-[#131130]/90',
    headerBorder: 'border-indigo-300/25',
    closeBtn:
      'border-indigo-200/25 bg-white/10 text-indigo-50 hover:bg-white/20',
    titleIcon: 'text-indigo-300',
    muted: 'text-indigo-100/80',
    label: 'text-indigo-100',
    counter: 'text-indigo-200/75',
    counterWarn: 'text-amber-300',
    input:
      'border-indigo-300/30 bg-black/35 text-indigo-50 placeholder:text-indigo-100/45 focus:border-indigo-300 focus-visible:ring-indigo-400/50',
    sheet: 'border-indigo-300/35 bg-black/25',
    sheetLine: 'border-indigo-300/20',
    ringOffset: 'ring-offset-[#131130]',
    ringActive: 'ring-indigo-300',
    submitBtn:
      'bg-gradient-to-r from-indigo-300 via-violet-200 to-amber-200 text-slate-950 shadow-indigo-600/20',
    secondaryBtn:
      'border-white/20 bg-white/10 text-indigo-50 hover:bg-white/15',
    errorBox: 'border-rose-400/45 bg-rose-950/60 text-rose-100',
  },
};

export function LeaveCardModal({
  slug,
  boardTitle,
  isOpen,
  isUnlocked,
  onClose,
  onCardCreated,
}: LeaveCardModalProps) {
  const [senderName, setSenderName] = useState('');
  const [message, setMessage] = useState('');
  const [style, setStyle] = useState<CardStyle>('classic');
  const [website, setWebsite] = useState('');
  const [sendStage, setSendStage] = useState<SendStage>('idle');
  const [error, setError] = useState<string | null>(null);
  const [sentCard, setSentCard] = useState<BoardCardItem | null>(null);
  const prefersReducedMotion = usePrefersReducedMotion();
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && sendStage !== 'folding') {
        setSentCard(null);
        setSendStage('idle');
        setError(null);
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, sendStage]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const activeStyleMeta = CARD_STYLE_META[style] ?? CARD_STYLE_META.classic;
  const palette = CARD_COMPOSER_PALETTES[style] ?? CARD_COMPOSER_PALETTES.classic;
  const isFolding = sendStage === 'folding';

  function resetForAnother() {
    setSentCard(null);
    setSendStage('idle');
    setMessage('');
    setSenderName('');
    setError(null);
  }

  function handleCloseModal() {
    if (sendStage === 'folding') {
      return;
    }
    setSentCard(null);
    setSendStage('idle');
    setError(null);
    onClose();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendStage !== 'idle') {
      return;
    }
    setError(null);

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setError('Escribe un mensaje para dejar tu tarjeta.');
      return;
    }

    setSendStage('folding');
    const animPromise = waitMs(
      prefersReducedMotion ? REDUCED_FOLD_ANIMATION_MS : FOLD_ANIMATION_MS
    );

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
        if (!mountedRef.current) return;
        setSendStage('idle');
        setError(
          payload?.error ??
            payload?.message ??
            'No pudimos guardar tu tarjeta. Intenta de nuevo en unos segundos.'
        );
        return;
      }

      // Esperamos a que finalice la secuencia de plegado 3D (o fade reducido)
      await animPromise;
      if (!mountedRef.current) return;

      // Nunca adjuntamos el texto del mensaje al muro público: solo el propietario podrá leerlo.
      const newCard: BoardCardItem = {
        id: payload.card.id,
        senderName: payload.card.senderName,
        style: payload.card.style,
        createdAt: payload.card.createdAt,
      };

      onCardCreated(newCard);
      setMessage('');
      setSenderName('');
      setSentCard(newCard);
      setSendStage('sent');
    } catch {
      if (!mountedRef.current) return;
      setSendStage('idle');
      setError('Error de red al enviar la tarjeta. Revisa tu conexión.');
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="leave-card-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={handleCloseModal}
    >
      <div
        className={`flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-3xl border shadow-2xl transition-all duration-500 sm:max-w-xl ${activeStyleMeta.surfaceClass}`}
        onClick={(event) => event.stopPropagation()}
      >
        {/* Pinned Header Bar */}
        <div
          className={`flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5 transition-colors duration-500 sm:px-7 ${palette.headerBg} ${palette.headerBorder}`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles
              className={`h-5 w-5 shrink-0 ${palette.titleIcon}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="leave-card-title"
                className="font-display truncate text-lg font-semibold sm:text-xl"
              >
                {boardTitle
                  ? `Deja una tarjeta para ${boardTitle}`
                  : 'Dejar una tarjeta de Fin de Año'}
              </h2>
              <p className={`truncate text-[11px] ${palette.muted}`}>
                Vista previa en vivo · {activeStyleMeta.label}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            disabled={isFolding}
            aria-label="Cerrar formulario"
            className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition disabled:cursor-not-allowed disabled:opacity-45 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${palette.closeBtn}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-5 sm:p-7">
          {sendStage === 'sent' && sentCard ? (
            <div className="card3d-sent-enter flex flex-col items-center py-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-500/20 text-emerald-300 shadow-lg shadow-emerald-500/15">
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h3 className="font-display mt-4 text-2xl font-semibold">
                ¡Tarjeta sellada y enviada al muro!
              </h3>
              <p className={`mt-2 max-w-sm text-sm leading-relaxed ${palette.muted}`}>
                {isUnlocked
                  ? 'Tu sobre ya llegó al mural. Solo su propietario podrá abrirlo y leer tu mensaje con su clave privada.'
                  : 'Tu sobre ya flota en el muro infinito y permanecerá sellado hasta el 31 de diciembre al sonar el cañonazo (solo visible para el propietario).'}
              </p>
              <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${palette.submitBtn}`}
                >
                  Ver en el muro
                </button>
                <button
                  type="button"
                  onClick={resetForAnother}
                  className={`inline-flex flex-1 cursor-pointer items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${palette.secondaryBtn}`}
                >
                  Dejar otra tarjeta
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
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

              {/* Live Color Palette Picker first so user watches the sheet change in real time */}
              <div
                className={`transition-opacity duration-300 ${
                  isFolding ? 'pointer-events-none opacity-45' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    id="card-style-label"
                    className={`block text-sm font-semibold ${palette.label}`}
                  >
                    Elige el color de tu tarjeta
                  </span>
                  <span className={`text-[11px] font-medium ${palette.muted}`}>
                    {activeStyleMeta.tagline}
                  </span>
                </div>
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
                        disabled={isFolding}
                        aria-checked={selected}
                        onClick={() => setStyle(styleId)}
                        className={`cursor-pointer rounded-2xl border p-2.5 text-left transition-all duration-300 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                          meta.surfaceClass
                        } ${
                          selected
                            ? `scale-[1.02] ring-2 ring-offset-2 ${palette.ringActive} ${palette.ringOffset}`
                            : 'opacity-80 hover:opacity-100'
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

              {/* 3D Perspective Stage for Live Letter Sheet + Fold-and-Send Animation */}
              <div className="card3d-stage relative">
                <div
                  className={`card3d-preserve relative rounded-2xl border p-4 transition-colors duration-500 sm:p-5 ${
                    palette.sheet
                  } ${isFolding ? 'card3d-folding-body' : ''}`}
                >
                  {/* Inner letter fields */}
                  <div className={isFolding ? 'card3d-folding-inner' : ''}>
                    <div
                      className={`mb-4 flex items-center justify-between border-b pb-2.5 text-[11px] font-semibold tracking-wider uppercase ${palette.sheetLine} ${palette.muted}`}
                    >
                      <span>✦ Hoja de Fin de Año · 2026 — 2027</span>
                      <span className="flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full ${activeStyleMeta.accentDot}`}
                          aria-hidden="true"
                        />
                        <span>{activeStyleMeta.label}</span>
                      </span>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <label
                          htmlFor="card-message"
                          className={`text-sm font-semibold ${palette.label}`}
                        >
                          Tu deseo para este Fin de Año
                        </label>
                        <span
                          className={`font-mono text-xs ${
                            message.length >= MAX_MESSAGE_LENGTH - 25
                              ? palette.counterWarn
                              : palette.counter
                          }`}
                        >
                          {message.length} / {MAX_MESSAGE_LENGTH}
                        </span>
                      </div>
                      <textarea
                        id="card-message"
                        name="message"
                        required
                        disabled={isFolding}
                        rows={4}
                        maxLength={MAX_MESSAGE_LENGTH}
                        value={message}
                        onChange={(event) => {
                          setMessage(event.target.value);
                          if (error) setError(null);
                        }}
                        placeholder="Escribe un agradecimiento, un recuerdo especial o un deseo bonito para el 2027..."
                        className={`font-display mt-2 w-full resize-y rounded-2xl border px-4 py-3 text-base leading-relaxed transition-colors duration-300 focus:outline-none focus-visible:ring-2 ${palette.input}`}
                      />
                    </div>

                    <div className="mt-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <label
                          htmlFor="card-sender"
                          className={`text-sm font-semibold ${palette.label}`}
                        >
                          Tu firma
                        </label>
                        <span className={`font-mono text-xs ${palette.counter}`}>
                          {senderName.length}/{MAX_SENDER_LENGTH}
                        </span>
                      </div>
                      <input
                        id="card-sender"
                        name="senderName"
                        type="text"
                        disabled={isFolding}
                        maxLength={MAX_SENDER_LENGTH}
                        value={senderName}
                        onChange={(event) => setSenderName(event.target.value)}
                        placeholder="Para que sepa de quién es la tarjeta"
                        className={`mt-1.5 w-full rounded-2xl border px-4 py-2.5 text-sm transition-colors duration-300 focus:outline-none focus-visible:ring-2 ${palette.input}`}
                      />
                    </div>
                  </div>

                  {/* 3D Top Fold Flap Overlay (rendered strictly while folding) */}
                  {isFolding ? (
                    <>
                      <div
                        aria-hidden="true"
                        className="card3d-folding-flap pointer-events-none absolute top-0 right-0 left-0 z-20 h-[52%]"
                      >
                        {/* Front face of upper half folding toward the viewer */}
                        <div
                          className={`card3d-backface card3d-folding-flap-front absolute inset-0 rounded-t-2xl border-b border-amber-300/35 ${
                            palette.isLight
                              ? 'bg-gradient-to-b from-amber-50/90 to-amber-100/80'
                              : 'bg-gradient-to-b from-white/10 to-black/30 backdrop-blur-[2px]'
                          }`}
                        />

                        {/* Back face of upper half (sealed envelope exterior, right-side-up) */}
                        <div
                          className={`card3d-backface card3d-folding-flap-back absolute inset-0 flex flex-col items-center justify-center overflow-hidden rounded-b-2xl border shadow-2xl ${activeStyleMeta.envelopeClass}`}
                        >
                          <svg
                            viewBox="0 0 320 90"
                            preserveAspectRatio="none"
                            className="pointer-events-none absolute top-0 left-0 h-16 w-full opacity-40"
                          >
                            <path
                              d="M0,0 L160,78 L320,0"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            />
                          </svg>
                          <span className="relative flex h-11 w-11 items-center justify-center rounded-full border-2 border-amber-300/80 bg-gradient-to-br from-rose-700 to-rose-900 text-amber-100 shadow-lg">
                            <Mail className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="font-display relative mt-2 text-xs font-semibold tracking-wider uppercase opacity-90">
                            ✦ Sobre sellado · 2026 — 2027
                          </span>
                        </div>
                      </div>

                      {/* Subtle golden rim glint as the letter seals */}
                      <div
                        aria-hidden="true"
                        className="card3d-folding-glint pointer-events-none absolute -inset-0.5 z-30 rounded-2xl border-2 border-amber-300/85 bg-gradient-to-tr from-amber-400/15 via-transparent to-yellow-200/20"
                      />
                    </>
                  ) : null}
                </div>
              </div>

              {error ? (
                <div
                  role="alert"
                  className={`rounded-2xl border px-4 py-3 text-xs font-medium sm:text-sm ${palette.errorBox}`}
                >
                  {error}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={isFolding}
                className={`inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${palette.submitBtn}`}
              >
                {isFolding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Doblando y sellando tu carta...</span>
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
    </div>,
    document.body
  );
}
