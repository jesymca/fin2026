'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Compass,
  LayoutGrid,
  Lock,
  Mail,
  MailOpen,
  Orbit,
  Pause,
  Play,
  Plus,
  Share2,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  ANONYMOUS_SENDER_LABEL,
  CARD_STYLE_META,
  THEME_META,
} from '@/lib/constants';
import type { BoardCardItem, BoardTheme } from '@/lib/types';
import { usePrefersReducedMotion } from '@/lib/use-reduced-motion';
import { CardMessageText } from './CardMessageText';
import {
  EnvelopeCard3D,
  useEnvelopeRevealController,
} from './EnvelopeCard3D';

interface InfiniteCardWallProps {
  cards: BoardCardItem[];
  isUnlocked: boolean;
  isOwner: boolean;
  isOwnMural?: boolean;
  theme: BoardTheme;
  onSelectCard: (card: BoardCardItem) => void;
  onLeaveCard?: () => void;
}

interface CardNodeLayout {
  baseX: number;
  baseY: number;
  tiltDeg: number;
  bobSpeed: number;
  bobAmpX: number;
  bobAmpY: number;
  phase: number;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 1.45;

function hashId(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function wrapCoordinate(delta: number, period: number): number {
  const half = period / 2;
  let wrapped = ((((delta + half) % period) + period) % period) - half;
  if (wrapped >= half) {
    wrapped -= period;
  }
  return wrapped;
}

function formatShortDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'short',
  }).format(new Date(timestamp));
}

function computeConstellationLayout(cards: BoardCardItem[]): CardNodeLayout[] {
  const goldenAngle = 2.399963229728653;
  return cards.map((card, index) => {
    const seed = hashId(card.id);
    const jitterX = ((seed % 53) - 26) * 1.1;
    const jitterY = (((seed >> 6) % 53) - 26) * 1.1;
    const tiltDeg = (((seed >> 12) % 9) - 4) * 0.65;
    const phase = ((seed >> 16) % 628) / 100;

    if (index === 0) {
      return {
        baseX: jitterX * 0.45,
        baseY: -12 + jitterY * 0.45,
        tiltDeg,
        bobSpeed: 0.65,
        bobAmpX: 6,
        bobAmpY: 8,
        phase,
      };
    }

    const radius = 215 * Math.sqrt(index + 0.55);
    const angle = index * goldenAngle;

    return {
      baseX: Math.cos(angle) * radius + jitterX,
      baseY: Math.sin(angle) * radius * 0.78 + jitterY,
      tiltDeg,
      bobSpeed: 0.55 + ((seed >> 4) % 5) * 0.08,
      bobAmpX: 5 + ((seed >> 8) % 5),
      bobAmpY: 7 + ((seed >> 11) % 6),
      phase,
    };
  });
}

export function InfiniteCardWall({
  cards,
  isUnlocked,
  isOwner,
  isOwnMural = false,
  theme,
  onSelectCard,
  onLeaveCard,
}: InfiniteCardWallProps) {
  const showOwnerEmptyCopy = isOwner || isOwnMural;
  const [viewMode, setViewMode] = useState<'infinite' | 'grid'>('infinite');
  const [isPaused, setIsPaused] = useState(false);
  const [zoomPercent, setZoomPercent] = useState(100);
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  const prefersReducedMotion = usePrefersReducedMotion();
  const themeMeta = THEME_META[theme] ?? THEME_META['gold-night'];
  const isLight = themeMeta.isLight;
  const canRevealContent = isUnlocked && isOwner;
  const { lastInteractiveId, getStage, openSingle, openAll, closeAll } =
    useEnvelopeRevealController();
  const openableIds = useMemo(
    () =>
      canRevealContent
        ? cards.filter((c) => Boolean(c.message)).map((c) => c.id)
        : [],
    [canRevealContent, cards]
  );
  const sealedOpenableCount = openableIds.filter(
    (id) => getStage(id) === 'sealed'
  ).length;
  const anyRevealed = openableIds.some((id) => getStage(id) !== 'sealed');

  const layouts = useMemo(() => computeConstellationLayout(cards), [cards]);

  const tilePeriod = useMemo(() => {
    const count = Math.max(1, cards.length);
    return {
      w: Math.max(6200, Math.ceil(Math.sqrt(count + 1) * 620)),
      h: Math.max(4000, Math.ceil(Math.sqrt(count + 1) * 480)),
    };
  }, [cards.length]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const gridPrimaryRef = useRef<HTMLDivElement | null>(null);
  const gridParallaxRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const emptyCardRef = useRef<HTMLDivElement | null>(null);

  const cameraRef = useRef({ x: 0, y: 0, zoom: 1 });
  const resetAnimRef = useRef<{ active: boolean }>({ active: false });
  const hoveringCardRef = useRef(false);
  const draggingRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
    hasDragged: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
    hasDragged: false,
  });
  const justDraggedRef = useRef(false);
  const dragSuppressTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (dragSuppressTimeoutRef.current) {
        clearTimeout(dragSuppressTimeoutRef.current);
      }
    };
  }, []);

  const applyZoom = useCallback((nextZoom: number) => {
    const clamped = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
    cameraRef.current.zoom = clamped;
    setZoomPercent(Math.round(clamped * 100));
  }, []);

  const handleRecenter = useCallback(() => {
    if (prefersReducedMotion) {
      cameraRef.current.x = 0;
      cameraRef.current.y = 0;
      applyZoom(1);
      return;
    }
    resetAnimRef.current.active = true;
    applyZoom(1);
  }, [applyZoom, prefersReducedMotion]);

  // Continuous 60fps infinite movement + toroidal wrapping loop
  useEffect(() => {
    if (viewMode !== 'infinite') {
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const elapsedSec = now / 1000;

      const cam = cameraRef.current;

      if (resetAnimRef.current.active) {
        cam.x += (0 - cam.x) * Math.min(1, dt * 8);
        cam.y += (0 - cam.y) * Math.min(1, dt * 8);
        if (Math.abs(cam.x) < 0.6 && Math.abs(cam.y) < 0.6) {
          cam.x = 0;
          cam.y = 0;
          resetAnimRef.current.active = false;
        }
      } else if (
        !isPaused &&
        !prefersReducedMotion &&
        !draggingRef.current.active &&
        !hoveringCardRef.current
      ) {
        // Gentle infinite organic drift across the constellation
        cam.x += 13 * dt;
        cam.y += Math.sin(elapsedSec * 0.25) * 6 * dt;
      }

      if (stageRef.current) {
        stageRef.current.style.transform = `scale(${cam.zoom})`;
      }

      if (gridPrimaryRef.current) {
        gridPrimaryRef.current.style.backgroundPosition = `${-cam.x * cam.zoom}px ${-cam.y * cam.zoom}px`;
      }
      if (gridParallaxRef.current) {
        gridParallaxRef.current.style.backgroundPosition = `${-cam.x * 0.42 * cam.zoom}px ${-cam.y * 0.42 * cam.zoom}px`;
      }

      if (cards.length === 0 && emptyCardRef.current) {
        const wx = wrapCoordinate(0 - cam.x, tilePeriod.w);
        const wy = wrapCoordinate(0 - cam.y, tilePeriod.h);
        const bobY =
          !isPaused && !prefersReducedMotion
            ? Math.sin(elapsedSec * 1.1) * 7
            : 0;
        emptyCardRef.current.style.transform = `translate3d(${wx}px, ${wy + bobY}px, 0) translate(-50%, -50%)`;
      }

      for (let i = 0; i < layouts.length; i += 1) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const layout = layouts[i];
        const bobX =
          !isPaused && !prefersReducedMotion
            ? Math.sin(elapsedSec * layout.bobSpeed + layout.phase) * layout.bobAmpX
            : 0;
        const bobY =
          !isPaused && !prefersReducedMotion
            ? Math.cos(elapsedSec * layout.bobSpeed * 0.85 + layout.phase) *
              layout.bobAmpY
            : 0;

        const wx = wrapCoordinate(layout.baseX + bobX - cam.x, tilePeriod.w);
        const wy = wrapCoordinate(layout.baseY + bobY - cam.y, tilePeriod.h);

        el.style.transform = `translate3d(${wx}px, ${wy}px, 0) translate(-50%, -50%) rotate(${layout.tiltDeg}deg)`;
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    viewMode,
    isPaused,
    prefersReducedMotion,
    layouts,
    cards.length,
    tilePeriod.w,
    tilePeriod.h,
  ]);

  // Wheel zoom listener
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewMode !== 'infinite') {
      return;
    }

    function onWheel(event: WheelEvent) {
      event.preventDefault();
      const delta = -event.deltaY * 0.0012;
      applyZoom(cameraRef.current.zoom + delta);
    }

    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => viewport.removeEventListener('wheel', onWheel);
  }, [viewMode, applyZoom]);

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    resetAnimRef.current.active = false;
    draggingRef.current = {
      active: true,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      camStartX: cameraRef.current.x,
      camStartY: cameraRef.current.y,
      hasDragged: false,
    };
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = draggingRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    const distance = Math.hypot(dx, dy);

    if (!drag.hasDragged && distance > 6) {
      drag.hasDragged = true;
      setIsDraggingUI(true);
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
    }

    if (drag.hasDragged) {
      const zoom = cameraRef.current.zoom;
      cameraRef.current.x = drag.camStartX - dx / zoom;
      cameraRef.current.y = drag.camStartY - dy / zoom;
    }
  }

  function handlePointerUpOrCancel(event: React.PointerEvent<HTMLDivElement>) {
    const drag = draggingRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }
    if (drag.hasDragged) {
      justDraggedRef.current = true;
      if (dragSuppressTimeoutRef.current) {
        clearTimeout(dragSuppressTimeoutRef.current);
      }
      dragSuppressTimeoutRef.current = setTimeout(() => {
        justDraggedRef.current = false;
      }, 140);
      try {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore release errors
      }
    }
    drag.active = false;
    drag.pointerId = null;
    drag.hasDragged = false;
    setIsDraggingUI(false);
  }

  function handleCardClick(card: BoardCardItem) {
    if (justDraggedRef.current) {
      return;
    }
    if (canRevealContent && card.message) {
      const stage = getStage(card.id);
      if (stage === 'sealed') {
        openSingle(card.id, false);
        return;
      }
      if (stage === 'opening') {
        return;
      }
    }
    onSelectCard(card);
  }

  function renderCardContent(card: BoardCardItem, compact: boolean) {
    const meta = CARD_STYLE_META[card.style] ?? CARD_STYLE_META.classic;
    const senderLabel = card.senderName?.trim() || ANONYMOUS_SENDER_LABEL;

    if (!canRevealContent) {
      return (
        <div
          className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left shadow-lg transition group-hover:shadow-xl ${meta.envelopeClass}`}
        >
          {/* Decorative envelope flap lines */}
          <svg
            aria-hidden="true"
            viewBox="0 0 240 60"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 left-0 h-12 w-full opacity-35"
          >
            <path
              d="M0,0 L120,48 L240,0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>

          <div className="relative flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-current/20 bg-black/15 px-2.5 py-0.5 text-[11px] font-semibold">
              <span
                className={`h-2 w-2 rounded-full ${meta.accentDot}`}
                aria-hidden="true"
              />
              <span>
                {isOwner && card.isHidden
                  ? 'Oculta'
                  : isUnlocked
                    ? 'Mensaje privado'
                    : 'Tarjeta sellada'}
              </span>
            </span>

            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-amber-300/45 bg-rose-700/85 text-amber-100 shadow-sm">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>

          <div className="relative mt-4">
            <p className="text-[11px] tracking-wide uppercase opacity-70">
              {isUnlocked
                ? 'Solo visible para el propietario'
                : 'Se abre el 31 al sonar el cañonazo'}
            </p>
            <p className="font-display mt-0.5 truncate text-base font-semibold">
              De: {senderLabel}
            </p>
          </div>

          <div className="relative mt-3 flex items-center justify-between border-t border-current/15 pt-2 text-[11px] opacity-75">
            <span>{formatShortDate(card.createdAt)}</span>
            <span className="font-semibold">Toca para ver</span>
          </div>
        </div>
      );
    }

    // Unlocked & owner: 3D envelope opening directly inside the floating node
    const stage = getStage(card.id);
    const isSnow = card.style === 'snow';

    if (stage !== 'revealed') {
      const isOpening = stage === 'opening';
      return (
        <div className="envelope3d-stage relative h-full w-full">
          <div className="envelope3d-preserve relative h-full w-full">
            <div
              className={`envelope3d-preserve relative flex h-full w-full flex-col justify-between rounded-2xl border p-4 text-left shadow-lg transition group-hover:shadow-xl ${meta.envelopeClass} ${
                isOpening ? 'envelope3d-pocket-opening' : ''
              }`}
            >
              {/* 3D Triangular Top Flap */}
              <div
                aria-hidden="true"
                className={`envelope3d-flap pointer-events-none absolute top-0 right-0 left-0 z-20 h-[55%] ${
                  isOpening ? 'envelope3d-flap-opening' : ''
                }`}
              >
                <div
                  className={`envelope3d-backface envelope3d-flap-front envelope3d-flap-clip absolute inset-0 rounded-t-2xl ${
                    isSnow
                      ? 'bg-gradient-to-b from-amber-100/95 via-amber-50/90 to-amber-200/75'
                      : 'bg-gradient-to-b from-white/14 via-white/6 to-black/25'
                  }`}
                >
                  <svg
                    viewBox="0 0 240 90"
                    preserveAspectRatio="none"
                    className="h-full w-full opacity-55"
                  >
                    <path
                      d="M2,2 L120,86 L238,2"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>
                <div
                  className={`envelope3d-backface envelope3d-flap-back envelope3d-flap-clip absolute inset-0 rounded-t-2xl ${
                    isSnow
                      ? 'bg-gradient-to-b from-amber-200/90 to-stone-100/95'
                      : 'bg-gradient-to-b from-amber-300/28 via-amber-200/14 to-slate-900/70'
                  }`}
                />
              </div>

              {/* Wax Seal */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-[52%] left-1/2 z-30 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-amber-200/85 bg-gradient-to-br from-amber-400 via-amber-500 to-rose-700 text-slate-950 shadow-md transition-transform duration-300 group-hover:scale-110 ${
                  isOpening ? 'envelope3d-seal-opening' : ''
                }`}
              >
                <MailOpen className="h-4 w-4" />
              </span>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-current/20 bg-black/20 px-2 py-0.5 text-[10px] font-semibold">
                  <span
                    className={`h-2 w-2 rounded-full ${meta.accentDot}`}
                    aria-hidden="true"
                  />
                  <span>{meta.label}</span>
                </span>
                {card.isHidden ? (
                  <span className="rounded-full border border-rose-300/45 bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-100">
                    Oculta
                  </span>
                ) : (
                  <span className="rounded-full border border-amber-300/45 bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold">
                    Abrir
                  </span>
                )}
              </div>

              <div className="relative z-10 mt-auto border-t border-current/15 pt-2">
                <p className="font-display truncate text-sm font-semibold">
                  De: {senderLabel}
                </p>
                <div className="mt-0.5 flex items-center justify-between text-[10px] opacity-80">
                  <span>{formatShortDate(card.createdAt)}</span>
                  <span className="font-semibold">
                    {isOpening ? 'Abriendo...' : 'Toca para abrir'}
                  </span>
                </div>
              </div>
            </div>

            {isOpening ? (
              <div
                aria-hidden="true"
                className={`envelope3d-card-emerging pointer-events-none absolute inset-0 z-30 flex flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left shadow-xl ${meta.surfaceClass}`}
              >
                <p
                  className={`font-display line-clamp-4 break-words leading-relaxed ${
                    compact ? 'text-sm' : 'text-base'
                  }`}
                >
                  <CardMessageText
                    message={card.message}
                    segments={card.messageSegments}
                    style={card.style}
                  />
                </p>
                <span className="truncate border-t border-current/15 pt-2 text-xs font-semibold">
                  — {senderLabel}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left shadow-lg transition group-hover:shadow-xl ${meta.surfaceClass}`}
      >
        <div
          aria-hidden="true"
          className="envelope3d-gold-reveal pointer-events-none absolute inset-0 rounded-2xl border-2 border-amber-300/80"
        />
        <div className="relative flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 rounded-full ${meta.accentDot}`}
              aria-hidden="true"
            />
            <span className="text-[11px] font-semibold opacity-80">
              {meta.label}
            </span>
          </div>

          {isOwner && card.isHidden ? (
            <span className="rounded-full border border-rose-300/40 bg-rose-950/60 px-2 py-0.5 text-[10px] font-bold text-rose-200">
              Oculta
            </span>
          ) : (
            <Sparkles className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
          )}
        </div>

        <p
          className={`font-display relative mt-3 break-words leading-relaxed ${
            compact ? 'line-clamp-4 text-sm' : 'line-clamp-5 text-base'
          }`}
        >
          <CardMessageText
            message={card.message}
            segments={card.messageSegments}
            style={card.style}
          />
        </p>

        <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-current/15 pt-2.5 text-xs">
          <span className="truncate font-semibold">— {senderLabel}</span>
          <span className="shrink-0 text-[10px] font-semibold opacity-75">
            Ampliar · {formatShortDate(card.createdAt)}
          </span>
        </div>
      </div>
    );
  }

  return (
    <section aria-label="Muro de tarjetas de Fin de Año" className="w-full">
      {/* Toolbar & View Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Modo de visualización del muro"
            className={`inline-flex rounded-2xl border p-1 ${
              isLight
                ? 'border-amber-900/20 bg-white/80'
                : 'border-white/15 bg-white/5 backdrop-blur-sm'
            }`}
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'infinite'}
              onClick={() => setViewMode('infinite')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:text-sm ${
                viewMode === 'infinite'
                  ? isLight
                    ? 'bg-amber-900 text-amber-50 shadow-sm'
                    : 'bg-amber-400 text-slate-950 shadow-sm'
                  : isLight
                    ? 'text-stone-700 hover:bg-amber-100/60'
                    : 'text-amber-100/80 hover:bg-white/10'
              }`}
            >
              <Orbit className="h-4 w-4" aria-hidden="true" />
              <span>Muro Infinito ✨</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 sm:text-sm ${
                viewMode === 'grid'
                  ? isLight
                    ? 'bg-amber-900 text-amber-50 shadow-sm'
                    : 'bg-amber-400 text-slate-950 shadow-sm'
                  : isLight
                    ? 'text-stone-700 hover:bg-amber-100/60'
                    : 'text-amber-100/80 hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              <span>Vista Cuadrícula 🗂️</span>
            </button>
          </div>

          {canRevealContent && openableIds.length > 0 ? (
            sealedOpenableCount > 0 ? (
              <button
                type="button"
                onClick={() => openAll(openableIds)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-sm"
              >
                <MailOpen className="h-4 w-4" aria-hidden="true" />
                <span>Abrir todas ({sealedOpenableCount})</span>
              </button>
            ) : anyRevealed ? (
              <button
                type="button"
                onClick={closeAll}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:text-sm ${
                  isLight
                    ? 'border-amber-900/20 bg-white/85 text-amber-950 hover:bg-amber-50'
                    : 'border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25'
                }`}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                <span>Cerrar sobres</span>
              </button>
            ) : null
          ) : null}
        </div>

        {viewMode === 'infinite' ? (
          <div
            className={`flex flex-wrap items-center gap-1.5 rounded-2xl border px-2 py-1 ${
              isLight
                ? 'border-amber-900/20 bg-white/80 text-stone-800'
                : 'border-white/15 bg-white/5 text-amber-100 backdrop-blur-sm'
            }`}
          >
            <button
              type="button"
              onClick={() => applyZoom(cameraRef.current.zoom - 0.15)}
              aria-label="Alejar zoom"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-[44px] text-center font-mono text-xs font-semibold">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => applyZoom(cameraRef.current.zoom + 0.15)}
              aria-label="Acercar zoom"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>

            <span
              aria-hidden="true"
              className="mx-0.5 h-4 w-px bg-current opacity-20"
            />

            <button
              type="button"
              onClick={handleRecenter}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Centrar</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPaused((prev) => !prev)}
              aria-pressed={isPaused}
              aria-label={
                isPaused ? 'Reanudar movimiento' : 'Pausar movimiento'
              }
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition hover:bg-amber-400/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              {isPaused || prefersReducedMotion ? (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Mover</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Pausar</span>
                </>
              )}
            </button>
          </div>
        ) : null}
      </div>

      {/* Mode 1: Infinite Spatial Canvas */}
      {viewMode === 'infinite' ? (
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          className={`relative h-[500px] w-full touch-none overflow-hidden rounded-3xl border shadow-2xl select-none sm:h-[580px] md:h-[640px] ${
            isDraggingUI ? 'cursor-grabbing' : 'cursor-grab'
          } ${
            isLight
              ? 'border-amber-900/20 bg-gradient-to-br from-[#fcf9f1] via-[#f5eedf] to-[#ebe0c8]'
              : theme === 'midnight-blue'
                ? 'border-sky-300/20 bg-gradient-to-br from-[#061126] via-[#0a1a38] to-[#0f2448]'
                : theme === 'warm-spark'
                  ? 'border-orange-300/20 bg-gradient-to-br from-[#190a12] via-[#260f1a] to-[#341614]'
                  : 'border-amber-300/20 bg-gradient-to-br from-[#090e1d] via-[#0e152b] to-[#1a1816]'
          }`}
        >
          {/* Parallax starry background layer */}
          <div
            ref={gridParallaxRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-60"
            style={{
              backgroundImage: isLight
                ? 'radial-gradient(rgba(180, 83, 9, 0.22) 1.5px, transparent 1.5px)'
                : 'radial-gradient(rgba(253, 224, 71, 0.35) 1.4px, transparent 1.4px)',
              backgroundSize: '130px 130px',
            }}
          />

          {/* Primary coordinate dot grid layer */}
          <div
            ref={gridPrimaryRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-50"
            style={{
              backgroundImage: isLight
                ? 'radial-gradient(rgba(120, 113, 108, 0.18) 1px, transparent 1px)'
                : 'radial-gradient(rgba(255, 255, 255, 0.16) 1px, transparent 1px)',
              backgroundSize: '52px 52px',
            }}
          />

          {/* Centered infinite stage */}
          <div
            ref={stageRef}
            className="absolute top-1/2 left-1/2 h-0 w-0"
            style={{ transformOrigin: '0 0' }}
          >
            {cards.length === 0 ? (
              <div
                ref={emptyCardRef}
                className="absolute top-0 left-0 w-[270px] sm:w-[310px]"
                style={{ transform: 'translate3d(0px, 0px, 0) translate(-50%, -50%)' }}
              >
                <div
                  className={`rounded-3xl border p-6 text-center shadow-2xl backdrop-blur-md ${
                    isLight
                      ? 'border-amber-900/20 bg-white/90 text-stone-900'
                      : 'border-amber-300/35 bg-[#10182d]/90 text-amber-50'
                  }`}
                >
                  <Sparkles
                    className={`mx-auto h-7 w-7 ${
                      isLight ? 'text-amber-700' : 'text-amber-300'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="font-display mt-3 text-xl font-semibold">
                    {showOwnerEmptyCopy
                      ? 'Tu mural está listo para recibir tarjetas ✨'
                      : 'Este muro espera su primera tarjeta ✨'}
                  </h3>
                  <p
                    className={`mt-2 text-xs leading-relaxed sm:text-sm ${
                      isLight ? 'text-stone-600' : 'text-amber-100/75'
                    }`}
                  >
                    {showOwnerEmptyCopy
                      ? 'Comparte tu enlace corto por WhatsApp para recibir mensajes de Fin de Año.'
                      : 'Deja un mensaje especial para iniciar la cápsula de Fin de Año.'}
                  </p>
                  {onLeaveCard && !showOwnerEmptyCopy ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onLeaveCard();
                      }}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Dejar primera tarjeta</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : (
              cards.map((card, index) => {
                const layout = layouts[index];
                return (
                  <button
                    key={card.id}
                    ref={(el) => {
                      cardRefs.current[index] = el;
                    }}
                    type="button"
                    onClick={() => handleCardClick(card)}
                    onMouseEnter={() => {
                      hoveringCardRef.current = true;
                    }}
                    onMouseLeave={() => {
                      hoveringCardRef.current = false;
                    }}
                    onFocus={() => {
                      hoveringCardRef.current = true;
                    }}
                    onBlur={() => {
                      hoveringCardRef.current = false;
                    }}
                    aria-label={
                      canRevealContent
                        ? `Abrir tarjeta de ${card.senderName || ANONYMOUS_SENDER_LABEL}`
                        : `Ver sobre sellado de ${card.senderName || ANONYMOUS_SENDER_LABEL}`
                    }
                    className="group absolute top-0 left-0 h-[184px] w-[224px] cursor-pointer rounded-2xl transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:h-[196px] sm:w-[244px]"
                    style={{
                      transform: `translate3d(${layout.baseX}px, ${layout.baseY}px, 0) translate(-50%, -50%) rotate(${layout.tiltDeg}deg)`,
                      willChange: 'transform',
                    }}
                  >
                    {renderCardContent(card, true)}
                  </button>
                );
              })
            )}
          </div>

          {/* Subtle bottom spatial gesture hint */}
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
            <span
              className={`rounded-full border px-3 py-1 text-[11px] font-medium backdrop-blur-md ${
                isLight
                  ? 'border-amber-900/15 bg-white/75 text-stone-700'
                  : 'border-white/10 bg-black/45 text-amber-100/80'
              }`}
            >
              Arrastra para explorar el muro infinito · Toca una tarjeta para abrir
            </span>
          </div>
        </div>
      ) : /* Mode 2: Accessible Responsive Grid */
      cards.length === 0 ? (
        <div
          className={`rounded-3xl border p-8 text-center ${
            isLight
              ? 'border-amber-900/20 bg-white/85 text-stone-900'
              : 'border-white/15 bg-white/[0.04] text-amber-50'
          }`}
        >
          <Sparkles
            className={`mx-auto h-7 w-7 ${
              isLight ? 'text-amber-700' : 'text-amber-300'
            }`}
            aria-hidden="true"
          />
          <h3 className="font-display mt-3 text-xl font-semibold">
            {showOwnerEmptyCopy
              ? 'Tu mural está listo para recibir tarjetas ✨'
              : 'Este muro espera su primera tarjeta ✨'}
          </h3>
          <p
            className={`mt-2 text-sm ${
              isLight ? 'text-stone-600' : 'text-amber-100/75'
            }`}
          >
            {showOwnerEmptyCopy
              ? 'Comparte tu enlace corto por WhatsApp para recibir mensajes de Fin de Año.'
              : 'Sé la primera persona en dejar un mensaje de Fin de Año.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => {
            if (canRevealContent && card.message) {
              return (
                <EnvelopeCard3D
                  key={card.id}
                  card={card}
                  stage={getStage(card.id)}
                  formattedDate={formatShortDate(card.createdAt)}
                  compact
                  showVisibilityBadge={isOwner}
                  shouldFocusOnReveal={lastInteractiveId === card.id}
                  onOpen={() => openSingle(card.id, true)}
                  onClickRevealed={() => onSelectCard(card)}
                  actions={
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onSelectCard(card);
                      }}
                      className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ampliar / Compartir en Estado</span>
                    </button>
                  }
                />
              );
            }

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectCard(card)}
                className="group min-h-[190px] w-full cursor-pointer rounded-2xl text-left transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {renderCardContent(card, false)}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
