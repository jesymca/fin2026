'use client';

import { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  Crown,
  Eye,
  EyeOff,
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
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  THEME_META,
} from '@/lib/constants';
import { CopyButton } from './CopyButton';

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

export function CreateBoardForm() {
  const mounted = useIsMounted();
  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState<BoardTheme>('gold-night');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateBoardResponse | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Escribe un título de al menos 2 caracteres para tu mural.');
      return;
    }

    const trimmedPassword = ownerPassword.trim();
    if (trimmedPassword.length < MIN_OWNER_PASSWORD_LENGTH) {
      setError(
        `Tu clave privada debe tener al menos ${MIN_OWNER_PASSWORD_LENGTH} caracteres.`
      );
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
          ownerPassword: trimmedPassword,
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
    setOwnerPassword('');
    setShowPassword(false);
    setError(null);
  }

  if (created) {
    const shareUrl =
      mounted && typeof window !== 'undefined'
        ? `${window.location.origin}/${created.slug}`
        : created.publicUrl || `/${created.slug}`;
    const inviteWhatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `✨ Creé nuestro mural de Fin de Año "${created.title}". Déjame una tarjeta antes de medianoche:\n${shareUrl}`
    )}`;
    const saveSelfWhatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `📌 Link de mi mural de Fin de Año "${created.title}":\n${shareUrl}\n\nEntra y toca "Este es mi mural" con tu clave privada para abrir o moderar tus mensajes.`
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
            Tema: <strong className="text-amber-200">{createdTheme.label}</strong>{' '}
            · Apertura: 31 de diciembre (00:00)
          </p>
        </div>

        {/* Short Link + Bold Warning Card */}
        <div className="mt-6 rounded-2xl border-2 border-amber-400/55 bg-gradient-to-br from-amber-500/15 via-amber-400/5 to-rose-500/10 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider text-amber-200 uppercase">
              Tu enlace corto de 4 caracteres
            </span>
            <CopyButton
              text={shareUrl}
              label="Copiar enlace"
              variant="gold"
              size="sm"
            />
          </div>

          <p className="mt-2.5 break-all rounded-xl border border-amber-300/35 bg-black/45 px-4 py-3 text-center font-mono text-sm font-bold text-amber-100 select-all sm:text-base">
            {shareUrl}
          </p>

          <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-300/30 bg-amber-950/45 p-3.5 text-xs leading-relaxed text-amber-100 sm:text-sm">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <p>
              <strong className="font-bold text-amber-200">
                ¡Guarda este LINK ahora! Guárdalo en tus notas o envíatelo por
                WhatsApp para volver a entrar a tu mural y ver tus Mensajes de
                Fin de Año con tu clave privada.
              </strong>
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={inviteWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Share2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Compartir por WhatsApp</span>
            </a>

            <a
              href={saveSelfWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/25 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guardar enlace en mi WhatsApp</span>
            </a>
          </div>
        </div>

        {/* Owner Reminder + Actions */}
        <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center text-xs leading-relaxed text-amber-100/80 sm:text-sm">
          <p className="inline-flex items-center justify-center gap-1.5 font-semibold text-amber-200">
            <Crown className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>¿Quieres abrir o moderar tus tarjetas antes de medianoche?</span>
          </p>
          <p className="mt-1">
            Entra a tu mural y pulsa el botón{' '}
            <strong className="text-amber-100">«Este es mi mural»</strong> con
            la clave privada que acabas de crear.
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href={`/${created.slug}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-md transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
          >
            <span>Ir a mi mural</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-medium text-amber-100/80 transition hover:bg-white/10 hover:text-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <span>Crear otro mural</span>
          </button>
        </div>
      </section>
    );
  }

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
            Sin cuentas ni registros. Listo con enlace corto en segundos.
          </p>
        </div>
        <Sparkles className="h-6 w-6 shrink-0 text-amber-300" aria-hidden="true" />
      </div>

      {/* Fixed Midnight Festive Banner */}
      <div className="mt-5 flex items-center gap-2.5 rounded-2xl border border-amber-300/30 bg-amber-400/10 px-4 py-3 text-xs font-medium text-amber-100 sm:text-sm">
        <Calendar className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
        <span>
          Todas las tarjetas se abrirán juntas el{' '}
          <strong className="text-amber-200">
            31 de diciembre a la medianoche (00:00)
          </strong>
          .
        </span>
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

      {/* Owner Password */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="board-owner-password"
            className="flex items-center gap-1.5 text-sm font-semibold text-amber-100"
          >
            <KeyRound className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>Crea tu clave privada</span>
          </label>
          <span className="font-mono text-xs text-amber-200/65">
            {ownerPassword.trim().length}/{MAX_OWNER_PASSWORD_LENGTH}
          </span>
        </div>

        <div className="relative mt-2">
          <input
            id="board-owner-password"
            name="ownerPassword"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={MIN_OWNER_PASSWORD_LENGTH}
            maxLength={MAX_OWNER_PASSWORD_LENGTH}
            autoComplete="new-password"
            value={ownerPassword}
            onChange={(event) => {
              setOwnerPassword(event.target.value);
              if (error) setError(null);
            }}
            placeholder="Ej. navidad2026 o una clave que recuerdes"
            className="w-full rounded-2xl border border-white/15 bg-black/35 py-3 pr-12 pl-4 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 sm:text-base"
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword ? 'Ocultar clave privada' : 'Mostrar clave privada'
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

        <p className="mt-1.5 text-xs text-amber-100/70">
          Tú eliges tu propia clave para abrir y moderar tu mural cuando quieras.
        </p>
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
