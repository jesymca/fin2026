'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  KeyRound,
  Loader2,
  Share2,
  Sparkles,
} from 'lucide-react';
import {
  BOARD_THEMES,
  type BoardTheme,
  type CreateBoardResponse,
} from '@/lib/types';
import {
  DEFAULT_UNLOCK_MS,
  MAX_TITLE_LENGTH,
  THEME_META,
} from '@/lib/constants';
import { CopyButton } from './CopyButton';

type UnlockPreset = 'default' | 'eve-midnight' | 'new-year' | 'custom';

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

function toLocalDatetimeInputValue(timestamp: number): string {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function formatReadableUnlock(timestamp: number): string {
  return new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export function CreateBoardForm() {
  const mounted = useIsMounted();
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState<BoardTheme>('gold-night');
  const [preset, setPreset] = useState<UnlockPreset>('default');
  const [unlockInput, setUnlockInput] = useState('2026-12-31T00:00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateBoardResponse | null>(null);

  function selectPreset(nextPreset: UnlockPreset) {
    setPreset(nextPreset);
    setError(null);
    if (nextPreset === 'default') {
      setUnlockInput(
        typeof window !== 'undefined'
          ? toLocalDatetimeInputValue(DEFAULT_UNLOCK_MS)
          : '2026-12-31T00:00'
      );
      return;
    }
    if (nextPreset === 'eve-midnight') {
      setUnlockInput('2026-12-31T23:59');
      return;
    }
    if (nextPreset === 'new-year') {
      setUnlockInput('2027-01-01T00:00');
    }
  }

  function resolveUnlockTimestamp(): number | null {
    if (preset === 'default') {
      return DEFAULT_UNLOCK_MS;
    }
    const parsed = new Date(unlockInput).getTime();
    if (!Number.isFinite(parsed) || Number.isNaN(parsed)) {
      return null;
    }
    return parsed;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Escribe un título de al menos 2 caracteres para tu mural.');
      return;
    }

    const unlockAt = resolveUnlockTimestamp();
    if (unlockAt === null) {
      setError('Elige una fecha y hora válida para abrir la cápsula.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/boards', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: trimmedTitle,
          theme,
          unlockAt,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (CreateBoardResponse & { error?: string; message?: string })
        | null;

      if (!response.ok || !payload || !payload.slug) {
        setError(
          payload?.error ??
            payload?.message ??
            'No pudimos crear el mural en este momento. Intenta de nuevo.'
        );
        return;
      }

      setCreated(payload);
    } catch {
      setError('Error de conexión al crear el mural. Verifica tu internet.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setCreated(null);
    setTitle('');
    setTheme('gold-night');
    setPreset('default');
    setUnlockInput('2026-12-31T00:00');
    setError(null);
  }

  if (created) {
    const shareUrl =
      mounted && typeof window !== 'undefined'
        ? `${window.location.origin}/m/${created.slug}`
        : created.publicUrl || `/m/${created.slug}`;
    const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `✨ Creé nuestro mural de Fin de Año "${created.title}". Déjame una tarjeta antes de medianoche:\n${shareUrl}`
    )}`;
    const createdTheme = THEME_META[created.theme] ?? THEME_META['gold-night'];

    return (
      <section
        aria-live="polite"
        className="rounded-3xl border border-amber-300/30 bg-[#0d1426]/90 p-5 shadow-2xl shadow-black/50 backdrop-blur-md sm:p-8"
      >
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            <span>¡Cápsula creada con éxito!</span>
          </span>
          <h2 className="font-display mt-3 text-2xl font-semibold text-amber-50 sm:text-3xl">
            {created.title}
          </h2>
          <p className="mt-1.5 text-xs text-amber-100/75 sm:text-sm">
            Tema: <strong className="text-amber-200">{createdTheme.label}</strong>
            {mounted ? ` · Se abre el ${formatReadableUnlock(created.unlockAt)}` : ''}
          </p>
        </div>

        {/* Public share box */}
        <div className="mt-6 rounded-2xl border border-white/15 bg-white/[0.04] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tracking-wider text-amber-200/80 uppercase">
              Enlace público para recibir tarjetas
            </span>
            <CopyButton
              text={shareUrl}
              label="Copiar enlace"
              variant="subtle"
              size="sm"
            />
          </div>
          <p className="mt-2 break-all rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 font-mono text-xs text-amber-50 sm:text-sm">
            {shareUrl}
          </p>

          <div className="mt-3 flex flex-col gap-2.5 sm:flex-row">
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Compartir por WhatsApp</span>
            </a>
            <Link
              href={`/m/${created.slug}`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-300/35 bg-amber-400/15 px-4 py-2.5 text-sm font-semibold text-amber-100 transition hover:bg-amber-400/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span>Ver mi mural</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Private Owner Code card */}
        <div className="mt-5 rounded-2xl border-2 border-amber-400/55 bg-gradient-to-br from-amber-500/15 via-amber-400/5 to-rose-500/10 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-amber-300 uppercase">
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>Tu código privado</span>
            </span>
            <CopyButton
              text={created.ownerCode}
              label="Copiar código"
              variant="gold"
              size="sm"
            />
          </div>

          <div className="mt-3 rounded-xl border border-amber-300/35 bg-black/45 px-4 py-3 text-center">
            <p className="font-mono text-2xl font-bold tracking-[0.2em] text-amber-200 select-all sm:text-3xl">
              {created.ownerCode}
            </p>
          </div>

          <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-950/35 p-3 text-xs leading-relaxed text-rose-100 sm:text-sm">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <p>
              <strong className="font-bold text-amber-200">
                Guarda este código ahora. No pedimos correo ni contraseña, así que no se
                puede recuperar si lo pierdes.
              </strong>
            </p>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href={`/abrir?slug=${encodeURIComponent(created.slug)}`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-amber-300/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Probar acceso de propietario</span>
            </Link>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-amber-100/80 transition hover:bg-white/10 hover:text-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span>Crear otro mural</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const previewTimestamp = resolveUnlockTimestamp() ?? DEFAULT_UNLOCK_MS;

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-amber-300/25 bg-[#0d1426]/85 p-5 shadow-2xl shadow-black/45 backdrop-blur-md sm:p-8"
      noValidate
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-amber-50 sm:text-2xl">
            Crea tu cápsula de Fin de Año
          </h2>
          <p className="mt-1 text-xs text-amber-100/75 sm:text-sm">
            Sin cuentas ni registros. Listo en menos de 15 segundos.
          </p>
        </div>
        <Sparkles className="h-6 w-6 shrink-0 text-amber-300" aria-hidden="true" />
      </div>

      {/* Title */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="board-title"
            className="text-sm font-semibold text-amber-100"
          >
            Nombre del mural
          </label>
          <span className="font-mono text-xs text-amber-200/65">
            {title.length}/{MAX_TITLE_LENGTH}
          </span>
        </div>
        <input
          id="board-title"
          name="title"
          type="text"
          required
          minLength={2}
          maxLength={MAX_TITLE_LENGTH}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            if (error) setError(null);
          }}
          placeholder="Ej. Deseos 2026 para la familia, Amigos de Caracas..."
          className="mt-2 w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 sm:text-base"
        />
      </div>

      {/* Visual theme selector */}
      <div className="mt-6">
        <span
          id="theme-group-label"
          className="block text-sm font-semibold text-amber-100"
        >
          Elige la atmósfera del muro
        </span>
        <div
          role="radiogroup"
          aria-labelledby="theme-group-label"
          className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          {BOARD_THEMES.map((themeId) => {
            const meta = THEME_META[themeId];
            const selected = theme === themeId;
            return (
              <button
                key={themeId}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => setTheme(themeId)}
                className={`group relative flex items-center gap-3.5 rounded-2xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  selected
                    ? 'border-amber-300 bg-amber-400/15 shadow-md shadow-amber-950/30'
                    : 'border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]'
                }`}
              >
                <div
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br ${meta.previewGradient} shadow-inner`}
                  aria-hidden="true"
                >
                  <span
                    className="h-3 w-3 rounded-full shadow-sm"
                    style={{ backgroundColor: meta.accentHex }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold text-amber-50">
                      {meta.label}
                    </span>
                    {selected ? (
                      <Check
                        className="h-4 w-4 shrink-0 text-amber-300"
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-amber-100/70">
                    {meta.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unlock date/time */}
      <div className="mt-6">
        <label
          htmlFor="board-unlock-at"
          className="flex items-center gap-1.5 text-sm font-semibold text-amber-100"
        >
          <Calendar className="h-4 w-4 text-amber-300" aria-hidden="true" />
          <span>¿Cuándo se abrirán las tarjetas?</span>
        </label>

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => selectPreset('default')}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              preset === 'default'
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/15 bg-white/5 text-amber-100/85 hover:bg-white/10'
            }`}
          >
            31 dic · 00:00 (Por defecto)
          </button>
          <button
            type="button"
            onClick={() => selectPreset('eve-midnight')}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              preset === 'eve-midnight'
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/15 bg-white/5 text-amber-100/85 hover:bg-white/10'
            }`}
          >
            31 dic · 23:59
          </button>
          <button
            type="button"
            onClick={() => selectPreset('new-year')}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              preset === 'new-year'
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-white/15 bg-white/5 text-amber-100/85 hover:bg-white/10'
            }`}
          >
            1 ene · 00:00
          </button>
        </div>

        <input
          id="board-unlock-at"
          name="unlockAt"
          type="datetime-local"
          value={unlockInput}
          onChange={(event) => {
            setUnlockInput(event.target.value);
            setPreset('custom');
            if (error) setError(null);
          }}
          className="mt-3 w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-2.5 text-sm text-amber-50 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50"
        />
        <p className="mt-1.5 text-xs text-amber-100/65">
          {mounted
            ? `Apertura programada: ${formatReadableUnlock(previewTimestamp)}`
            : 'Por defecto: 31 de diciembre de 2026 a las 00:00 (hora Venezuela).'}
        </p>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-rose-400/40 bg-rose-950/50 px-4 py-3 text-xs font-medium text-rose-100 sm:text-sm"
        >
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-6 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 sm:text-base"
      >
        {submitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>Creando tu cápsula festiva...</span>
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>Crear mi mural infinito</span>
          </>
        )}
      </button>
    </form>
  );
}
