'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { MailOpen, Sparkles } from 'lucide-react';
import { ANONYMOUS_SENDER_LABEL, CARD_STYLE_META } from '@/lib/constants';
import type { BoardCardItem } from '@/lib/types';
import { usePrefersReducedMotion } from '@/lib/use-reduced-motion';
import { CardMessageText } from './CardMessageText';

export type EnvelopeRevealStage = 'sealed' | 'opening' | 'revealed';

const ENVELOPE_OPEN_MS = 720;
const REDUCED_OPEN_MS = 160;
const STAGGER_STEP_MS = 75;
const MAX_STAGGER_SPREAD_MS = 900;

export function useEnvelopeRevealController() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const [stages, setStages] = useState<Record<string, EnvelopeRevealStage>>({});
  const [lastInteractiveId, setLastInteractiveId] = useState<string | null>(null);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearPendingTimers = useCallback(() => {
    for (const timer of timersRef.current) {
      clearTimeout(timer);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  const scheduleTimer = useCallback((fn: () => void, delayMs: number) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, delayMs);
    timersRef.current.push(id);
  }, []);

  const getStage = useCallback(
    (cardId: string): EnvelopeRevealStage => stages[cardId] ?? 'sealed',
    [stages]
  );

  const openSingle = useCallback(
    (cardId: string, focusAfter = true) => {
      setStages((prev) => {
        const current = prev[cardId] ?? 'sealed';
        if (current !== 'sealed') {
          return prev;
        }
        return { ...prev, [cardId]: 'opening' };
      });

      if (focusAfter) {
        setLastInteractiveId(cardId);
      }

      const duration = prefersReducedMotion
        ? REDUCED_OPEN_MS
        : ENVELOPE_OPEN_MS;

      scheduleTimer(() => {
        setStages((prev) =>
          prev[cardId] === 'opening' ? { ...prev, [cardId]: 'revealed' } : prev
        );
      }, duration);
    },
    [prefersReducedMotion, scheduleTimer]
  );

  const openAll = useCallback(
    (cardIds: string[]) => {
      const sealedIds = cardIds.filter(
        (id) => (stages[id] ?? 'sealed') === 'sealed'
      );
      if (sealedIds.length === 0) {
        return;
      }

      setLastInteractiveId(null);

      const duration = prefersReducedMotion
        ? REDUCED_OPEN_MS
        : ENVELOPE_OPEN_MS;
      const stepMs = prefersReducedMotion
        ? 0
        : sealedIds.length > 1
          ? Math.min(
              STAGGER_STEP_MS,
              Math.floor(MAX_STAGGER_SPREAD_MS / (sealedIds.length - 1))
            )
          : 0;

      sealedIds.forEach((cardId, index) => {
        const startDelay = index * stepMs;

        const triggerOpen = () => {
          setStages((prev) => {
            if ((prev[cardId] ?? 'sealed') !== 'sealed') {
              return prev;
            }
            return { ...prev, [cardId]: 'opening' };
          });

          scheduleTimer(() => {
            setStages((prev) =>
              prev[cardId] === 'opening'
                ? { ...prev, [cardId]: 'revealed' }
                : prev
            );
          }, duration);
        };

        if (startDelay === 0) {
          triggerOpen();
        } else {
          scheduleTimer(triggerOpen, startDelay);
        }
      });
    },
    [prefersReducedMotion, scheduleTimer, stages]
  );

  const closeAll = useCallback(() => {
    clearPendingTimers();
    setLastInteractiveId(null);
    setStages({});
  }, [clearPendingTimers]);

  return {
    stages,
    lastInteractiveId,
    getStage,
    openSingle,
    openAll,
    closeAll,
  };
}

interface EnvelopeCard3DProps {
  card: BoardCardItem;
  stage: EnvelopeRevealStage;
  formattedDate: string;
  compact?: boolean;
  showVisibilityBadge?: boolean;
  shouldFocusOnReveal?: boolean;
  onOpen: () => void;
  onClickRevealed?: () => void;
  actions?: ReactNode;
}

export function EnvelopeCard3D({
  card,
  stage,
  formattedDate,
  compact = false,
  showVisibilityBadge = true,
  shouldFocusOnReveal = false,
  onOpen,
  onClickRevealed,
  actions,
}: EnvelopeCard3DProps) {
  const revealedRef = useRef<HTMLElement | null>(null);
  const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
  const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;
  const isSnow = card.style === 'snow';

  useEffect(() => {
    if (stage === 'revealed' && shouldFocusOnReveal) {
      revealedRef.current?.focus({ preventScroll: true });
    }
  }, [stage, shouldFocusOnReveal]);

  const hiddenRing = card.isHidden ? 'opacity-75 ring-1 ring-rose-400/55' : '';

  if (stage === 'revealed') {
    const clickableProps = onClickRevealed
      ? {
          role: 'button' as const,
          tabIndex: 0,
          onClick: onClickRevealed,
          onKeyDown: (event: React.KeyboardEvent<HTMLElement>) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              onClickRevealed();
            }
          },
        }
      : {
          tabIndex: -1,
        };

    return (
      <article
        ref={revealedRef}
        aria-label={`Tarjeta revelada de ${senderLabel}`}
        {...clickableProps}
        className={`relative flex flex-col justify-between rounded-2xl border shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
          compact ? 'p-4' : 'p-5'
        } ${meta.surfaceClass} ${hiddenRing} ${
          onClickRevealed ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-xl' : ''
        }`}
      >
        {/* Brief golden highlight sweep on reveal (auto-fades via opacity) */}
        <div
          aria-hidden="true"
          className="envelope3d-gold-reveal pointer-events-none absolute -inset-0.5 rounded-2xl border-2 border-amber-300/85 bg-gradient-to-tr from-amber-300/12 via-transparent to-yellow-200/18"
        />

        <div className="relative">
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

            {showVisibilityBadge ? (
              <div className="flex items-center gap-2">
                {card.isHidden ? (
                  <span className="rounded-full border border-rose-300/45 bg-rose-950/75 px-2.5 py-0.5 text-[11px] font-bold text-rose-100">
                    {compact ? 'Oculta' : 'Oculta al público'}
                  </span>
                ) : (
                  <span className="rounded-full border border-emerald-400/35 bg-emerald-950/45 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                    Visible
                  </span>
                )}
              </div>
            ) : (
              <Sparkles className="h-3.5 w-3.5 opacity-65" aria-hidden="true" />
            )}
          </div>

          <p
            className={`font-display mt-3.5 leading-relaxed whitespace-pre-wrap break-words ${
              compact ? 'text-sm sm:text-base' : 'text-base'
            }`}
          >
            <CardMessageText
              message={card.message}
              segments={card.messageSegments}
              style={card.style}
            />
          </p>
        </div>

        <div className="relative mt-4 border-t border-current/15 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="truncate font-semibold">— {senderLabel}</span>
            <span className="shrink-0 opacity-70">{formattedDate}</span>
          </div>

          {actions ? <div className="mt-3">{actions}</div> : null}
        </div>
      </article>
    );
  }

  const isOpening = stage === 'opening';

  return (
    <div className="envelope3d-stage relative">
      <div className="envelope3d-preserve relative">
        {/* Sealed / Opening Envelope Interactive Shell */}
        <button
          type="button"
          onClick={onOpen}
          disabled={isOpening}
          aria-expanded={isOpening}
          aria-label={`Abrir sobre de ${senderLabel}`}
          className={`group envelope3d-preserve relative flex w-full cursor-pointer flex-col justify-between rounded-2xl border text-left shadow-lg transition-transform duration-300 hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-default focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
            compact ? 'min-h-[205px] p-4' : 'min-h-[228px] p-5'
          } ${meta.envelopeClass} ${hiddenRing} ${
            isOpening ? 'envelope3d-pocket-opening' : ''
          }`}
        >
          {/* Decorative lower envelope fold seams (clipped safely inside rounded body) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
          >
            <svg
              viewBox="0 0 320 200"
              preserveAspectRatio="none"
              className="h-full w-full opacity-25"
            >
              <path
                d="M0,200 L128,112 M320,200 L192,112"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
          </div>

          {/* 3D Triangular Top Flap (rotates backward 180deg from top center) */}
          <div
            aria-hidden="true"
            className={`envelope3d-flap pointer-events-none absolute top-0 right-0 left-0 z-20 h-[56%] ${
              isOpening ? 'envelope3d-flap-opening' : ''
            }`}
          >
            {/* Front outer face of the flap */}
            <div
              className={`envelope3d-backface envelope3d-flap-front envelope3d-flap-clip absolute inset-0 rounded-t-2xl ${
                isSnow
                  ? 'bg-gradient-to-b from-amber-100/95 via-amber-50/90 to-amber-200/75'
                  : 'bg-gradient-to-b from-white/14 via-white/6 to-black/25'
              }`}
            >
              <svg
                viewBox="0 0 320 120"
                preserveAspectRatio="none"
                className="h-full w-full opacity-55"
              >
                <path
                  d="M2,2 L160,116 L318,2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            </div>

            {/* Inner reverse face of the flap (visible once rotated past 90deg — zero mirrored text) */}
            <div
              className={`envelope3d-backface envelope3d-flap-back envelope3d-flap-clip absolute inset-0 rounded-t-2xl ${
                isSnow
                  ? 'bg-gradient-to-b from-amber-200/90 to-stone-100/95'
                  : 'bg-gradient-to-b from-amber-300/28 via-amber-200/14 to-slate-900/70'
              }`}
            />
          </div>

          {/* Centered Wax Seal Medallion at the flap tip */}
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-[54%] left-1/2 z-30 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-200/85 bg-gradient-to-br from-amber-400 via-amber-500 to-rose-700 text-slate-950 shadow-lg transition-transform duration-300 group-hover:scale-110 ${
              isOpening ? 'envelope3d-seal-opening' : ''
            }`}
          >
            <MailOpen className="h-4.5 w-4.5" />
          </span>

          {/* Envelope Header Row */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-current/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-[2px]">
              <span
                className={`h-2 w-2 rounded-full ${meta.accentDot}`}
                aria-hidden="true"
              />
              <span>{meta.label}</span>
            </span>

            {showVisibilityBadge ? (
              card.isHidden ? (
                <span className="rounded-full border border-rose-300/45 bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-100">
                  Oculta
                </span>
              ) : (
                <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold">
                  Lista para abrir
                </span>
              )
            ) : (
              <span className="rounded-full border border-amber-300/40 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold">
                Lista para abrir
              </span>
            )}
          </div>

          {/* Envelope Footer / Sender Signature */}
          <div className="relative z-10 mt-14 border-t border-current/15 pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display truncate text-base font-semibold">
                De: {senderLabel}
              </p>
              <span className="shrink-0 text-[11px] opacity-75">
                {formattedDate}
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-85">
              <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>
                {isOpening
                  ? 'Abriendo sobre...'
                  : 'Toca o presiona Enter para abrir este sobre'}
              </span>
            </p>
          </div>
        </button>

        {/* Emerging Inner Letter Card Layer during 'opening' transition */}
        {isOpening ? (
          <div
            aria-hidden="true"
            className={`envelope3d-card-emerging pointer-events-none absolute inset-0 z-30 flex flex-col justify-between rounded-2xl border shadow-2xl ${
              compact ? 'p-4' : 'p-5'
            } ${meta.surfaceClass}`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${meta.accentDot}`}
                />
                <span className="text-xs font-semibold opacity-80">
                  {meta.label}
                </span>
              </div>
              <p
                className={`font-display mt-3.5 line-clamp-4 leading-relaxed whitespace-pre-wrap break-words ${
                  compact ? 'text-sm sm:text-base' : 'text-base'
                }`}
              >
                <CardMessageText
                  message={card.message}
                  segments={card.messageSegments}
                  style={card.style}
                />
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-current/15 pt-2.5 text-xs">
              <span className="truncate font-semibold">— {senderLabel}</span>
              <span className="shrink-0 opacity-70">{formattedDate}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
