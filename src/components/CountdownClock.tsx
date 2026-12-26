'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Calendar, Clock, Sparkles, Unlock } from 'lucide-react';
import { DEFAULT_UNLOCK_MS } from '@/lib/constants';

interface CountdownClockProps {
  unlockAt: number;
  isUnlocked?: boolean;
  isOwner?: boolean;
  isLight?: boolean;
  onUnlocked?: () => void;
}

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function formatStaticDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-VE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'America/Caracas',
  }).format(new Date(timestamp));
}

function formatLocalDate(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

function padTwo(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function CountdownClock({
  unlockAt,
  isUnlocked = false,
  isOwner = false,
  isLight = false,
  onUnlocked,
}: CountdownClockProps) {
  const mounted = useIsMounted();
  const [now, setNow] = useState<number>(() => Date.now());
  const retryAttemptsRef = useRef(0);
  const lastRetryAtRef = useRef(0);

  useEffect(() => {
    if (isUnlocked) {
      retryAttemptsRef.current = 0;
      return;
    }

    const triggerSyncIfDue = (current: number) => {
      if (current < unlockAt || !onUnlocked) {
        return;
      }
      // Reintenta cada 2.5 s (hasta 12 veces = 30 s) por si el reloj local va unos segundos adelante del servidor
      if (
        retryAttemptsRef.current < 12 &&
        current - lastRetryAtRef.current >= 2500
      ) {
        retryAttemptsRef.current += 1;
        lastRetryAtRef.current = current;
        onUnlocked();
      }
    };

    triggerSyncIfDue(Date.now());

    const interval = setInterval(() => {
      const current = Date.now();
      setNow(current);
      triggerSyncIfDue(current);
    }, 1000);

    return () => clearInterval(interval);
  }, [unlockAt, isUnlocked, onUnlocked]);

  const isDefaultCanonazo = unlockAt === DEFAULT_UNLOCK_MS;
  const reachedLocalZero = mounted && now >= unlockAt;

  if (isUnlocked) {
    return (
      <div
        className={`inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-sm ${
          isLight
            ? 'border-emerald-700/25 bg-emerald-100/90 text-emerald-950'
            : 'border-emerald-400/40 bg-emerald-500/15 text-emerald-100'
        }`}
      >
        <Unlock className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {isOwner
            ? '¡Feliz Año Nuevo 2027! Cápsula abierta solo para ti'
            : '¡Sonó el cañonazo! Solo el propietario puede abrir los mensajes'}
        </span>
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
      </div>
    );
  }

  if (reachedLocalZero) {
    return (
      <div
        className={`inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-semibold shadow-sm ${
          isLight
            ? 'border-amber-700/30 bg-amber-100/90 text-amber-950'
            : 'border-amber-300/45 bg-amber-400/15 text-amber-100'
        }`}
      >
        <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>¡Sonó el cañonazo! Sincronizando apertura con el servidor...</span>
      </div>
    );
  }

  if (!mounted) {
    return (
      <div
        className={`inline-flex flex-wrap items-center justify-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-medium sm:text-sm ${
          isLight
            ? 'border-amber-900/20 bg-white/80 text-stone-700'
            : 'border-amber-300/25 bg-white/5 text-amber-100/90'
        }`}
      >
        <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>
          {isDefaultCanonazo
            ? 'Apertura: 31 de diciembre al sonar el cañonazo (00:00 VET)'
            : `Apertura programada: ${formatStaticDate(unlockAt)} (VET)`}
        </span>
      </div>
    );
  }

  const diffMs = Math.max(0, unlockAt - now);
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const units = [
    { value: padTwo(days), label: days === 1 ? 'día' : 'días' },
    { value: padTwo(hours), label: 'horas' },
    { value: padTwo(minutes), label: 'min' },
    { value: padTwo(seconds), label: 'seg' },
  ];

  return (
    <div className="flex flex-col items-center gap-2">
      <div
        aria-live="off"
        aria-label={`Faltan ${days} días, ${hours} horas, ${minutes} minutos y ${seconds} segundos para abrir la cápsula`}
        className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5"
      >
        {units.map((unit) => (
          <div
            key={unit.label}
            className={`flex min-w-[60px] flex-col items-center rounded-2xl border px-3 py-2 backdrop-blur-sm sm:min-w-[68px] ${
              isLight
                ? 'border-amber-900/20 bg-white/85 text-stone-900 shadow-sm'
                : 'border-amber-300/25 bg-white/[0.06] text-amber-50'
            }`}
          >
            <span className="font-mono text-lg font-bold tracking-tight sm:text-xl">
              {unit.value}
            </span>
            <span
              className={`text-[10px] font-semibold tracking-wider uppercase ${
                isLight ? 'text-amber-800/80' : 'text-amber-200/75'
              }`}
            >
              {unit.label}
            </span>
          </div>
        ))}
      </div>
      <p
        className={`inline-flex items-center gap-1.5 text-center text-xs ${
          isLight ? 'text-stone-600' : 'text-amber-100/70'
        }`}
      >
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          {isDefaultCanonazo
            ? 'Se abre el 31 de diciembre al sonar el cañonazo (00:00 · hora Venezuela)'
            : `Se abre el ${formatLocalDate(unlockAt)}`}
        </span>
      </p>
    </div>
  );
}
