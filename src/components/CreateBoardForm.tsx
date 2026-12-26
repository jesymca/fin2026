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
  Lock,
  Share2,
  Sparkles,
} from 'lucide-react';
import { renderBoardStatusInvitePngBlob } from '@/lib/card-export';
import {
  BOARD_THEMES,
  type BoardTheme,
  type CreateBoardResponse,
  type PublicBoardSummary,
} from '@/lib/types';
import {
  MAX_OWNER_PASSWORD_LENGTH,
  MAX_TITLE_LENGTH,
  MIN_OWNER_PASSWORD_LENGTH,
  THEME_META,
} from '@/lib/constants';
import { saveDeviceBoard } from '@/lib/device-boards';
import { shareOrDownloadImageBlob } from '@/lib/share-image';
import { CopyButton } from './CopyButton';

const emptySubscribe = () => () => {};

function useIsMounted() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface CreateBoardFormProps {
  theme?: BoardTheme;
  onThemeChange?: (theme: BoardTheme) => void;
  onBoardCreated?: (board: PublicBoardSummary) => void;
}

function getFormSurfaceTokens(theme: BoardTheme) {
  if (theme === 'minimal-white') {
    return {
      card: 'border-amber-900/20 bg-white/85 text-stone-900 shadow-amber-900/10',
      muted: 'text-stone-600',
      label: 'text-stone-800',
      counter: 'text-amber-800/70',
      banner: 'border-amber-700/25 bg-amber-100/80 text-amber-950',
      bannerStrong: 'text-amber-900',
      bannerIcon: 'text-amber-700',
      input:
        'border-amber-900/20 bg-[#faf7f0] text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus-visible:ring-amber-500/40',
      eyeBtn: 'text-stone-500 hover:bg-amber-900/10 hover:text-stone-900',
      radioSelected:
        'border-amber-600 bg-amber-100/85 text-stone-900 shadow-sm',
      radioIdle:
        'border-amber-900/15 bg-stone-50/90 text-stone-800 hover:border-amber-700/35 hover:bg-amber-50/70',
      radioDesc: 'text-stone-600',
      radioCheck: 'text-amber-700',
      previewBox:
        'border-amber-900/20 bg-gradient-to-br from-[#fcfaf5] via-[#f5efe2] to-[#eadec5] text-stone-900',
      previewEnvelope:
        'border-amber-800/30 bg-white/90 text-stone-900',
      previewAccent: 'text-amber-700',
      accentIcon: 'text-amber-700',
      errorBox: 'border-rose-400/50 bg-rose-50 text-rose-900',
      submitBtn:
        'bg-gradient-to-r from-amber-700 via-amber-600 to-amber-700 text-amber-50 shadow-amber-900/20',
      secondaryBtn:
        'border-amber-900/20 bg-stone-100 text-stone-800 hover:bg-stone-200',
      warningBox:
        'border-amber-600/40 bg-amber-50/90 text-amber-950',
      reminderBox: 'border-amber-900/15 bg-stone-50 text-stone-700',
      urlBox: 'border-amber-900/25 bg-white text-stone-900',
    };
  }

  if (theme === 'midnight-blue') {
    return {
      card: 'border-sky-300/30 bg-[#0a1b3d]/85 text-sky-50 shadow-black/50',
      muted: 'text-sky-100/75',
      label: 'text-sky-100',
      counter: 'text-sky-200/70',
      banner: 'border-sky-300/30 bg-sky-400/10 text-sky-100',
      bannerStrong: 'text-amber-200',
      bannerIcon: 'text-sky-300',
      input:
        'border-sky-200/20 bg-[#050d20]/70 text-sky-50 placeholder:text-sky-100/40 focus:border-sky-300 focus-visible:ring-sky-400/50',
      eyeBtn: 'text-sky-200/75 hover:bg-white/10 hover:text-sky-50',
      radioSelected:
        'border-sky-300 bg-sky-400/20 text-sky-50 shadow-md shadow-sky-950/40',
      radioIdle:
        'border-white/10 bg-white/[0.04] text-sky-50 hover:border-sky-200/35 hover:bg-white/[0.08]',
      radioDesc: 'text-sky-100/70',
      radioCheck: 'text-sky-300',
      previewBox:
        'border-sky-300/30 bg-gradient-to-br from-[#061126] via-[#0d2247] to-[#1e3a5f] text-sky-50',
      previewEnvelope:
        'border-sky-300/40 bg-[#0b1f42]/90 text-sky-50',
      previewAccent: 'text-sky-300',
      accentIcon: 'text-sky-300',
      errorBox: 'border-rose-400/40 bg-rose-950/55 text-rose-100',
      submitBtn:
        'bg-gradient-to-r from-sky-300 via-amber-200 to-amber-300 text-slate-950 shadow-sky-900/30',
      secondaryBtn:
        'border-white/15 bg-white/5 text-sky-100 hover:bg-white/10',
      warningBox:
        'border-amber-300/35 bg-amber-950/45 text-amber-100',
      reminderBox: 'border-white/15 bg-white/[0.04] text-sky-100/85',
      urlBox: 'border-sky-300/35 bg-black/45 text-sky-50',
    };
  }

  if (theme === 'warm-spark') {
    return {
      card: 'border-orange-300/30 bg-[#271019]/85 text-orange-50 shadow-black/50',
      muted: 'text-orange-100/75',
      label: 'text-orange-100',
      counter: 'text-orange-200/70',
      banner: 'border-orange-300/30 bg-orange-400/12 text-orange-100',
      bannerStrong: 'text-amber-200',
      bannerIcon: 'text-orange-300',
      input:
        'border-orange-200/20 bg-[#14070d]/70 text-orange-50 placeholder:text-orange-100/40 focus:border-orange-300 focus-visible:ring-orange-400/50',
      eyeBtn: 'text-orange-200/75 hover:bg-white/10 hover:text-orange-50',
      radioSelected:
        'border-orange-300 bg-orange-400/20 text-orange-50 shadow-md shadow-rose-950/40',
      radioIdle:
        'border-white/10 bg-white/[0.04] text-orange-50 hover:border-orange-200/35 hover:bg-white/[0.08]',
      radioDesc: 'text-orange-100/70',
      radioCheck: 'text-orange-300',
      previewBox:
        'border-orange-300/30 bg-gradient-to-br from-[#170910] via-[#2e101c] to-[#471d14] text-orange-50',
      previewEnvelope:
        'border-orange-300/40 bg-[#2d121c]/90 text-orange-50',
      previewAccent: 'text-orange-300',
      accentIcon: 'text-orange-300',
      errorBox: 'border-rose-300/45 bg-rose-950/65 text-rose-100',
      submitBtn:
        'bg-gradient-to-r from-orange-300 via-amber-300 to-yellow-300 text-slate-950 shadow-orange-950/35',
      secondaryBtn:
        'border-white/15 bg-white/5 text-orange-100 hover:bg-white/10',
      warningBox:
        'border-amber-300/35 bg-amber-950/45 text-amber-100',
      reminderBox: 'border-white/15 bg-white/[0.04] text-orange-100/85',
      urlBox: 'border-orange-300/35 bg-black/45 text-orange-50',
    };
  }

  return {
    card: 'border-amber-300/25 bg-[#0d1426]/85 text-amber-50 shadow-black/45',
    muted: 'text-amber-100/75',
    label: 'text-amber-100',
    counter: 'text-amber-200/65',
    banner: 'border-amber-300/30 bg-amber-400/10 text-amber-100',
    bannerStrong: 'text-amber-200',
    bannerIcon: 'text-amber-300',
    input:
      'border-white/15 bg-black/35 text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus-visible:ring-amber-400/50',
    eyeBtn: 'text-amber-200/75 hover:bg-white/10 hover:text-amber-100',
    radioSelected:
      'border-amber-300 bg-amber-400/15 text-amber-50 shadow-md shadow-amber-950/30',
    radioIdle:
      'border-white/10 bg-white/[0.03] text-amber-50 hover:border-white/25 hover:bg-white/[0.06]',
    radioDesc: 'text-amber-100/70',
    radioCheck: 'text-amber-300',
    previewBox:
      'border-amber-300/25 bg-gradient-to-br from-[#090e1c] via-[#13192e] to-[#2b2110] text-amber-50',
    previewEnvelope:
      'border-amber-300/40 bg-[#141c31]/90 text-amber-50',
    previewAccent: 'text-amber-300',
    accentIcon: 'text-amber-300',
    errorBox: 'border-rose-400/40 bg-rose-950/50 text-rose-100',
    submitBtn:
      'bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-400 text-slate-950 shadow-amber-500/20',
    secondaryBtn:
      'border-white/15 bg-white/5 text-amber-100 hover:bg-white/10',
    warningBox:
      'border-amber-300/30 bg-amber-950/45 text-amber-100',
    reminderBox: 'border-white/10 bg-white/[0.03] text-amber-100/80',
    urlBox: 'border-amber-300/35 bg-black/45 text-amber-100',
  };
}

export function CreateBoardForm({
  theme: controlledTheme,
  onThemeChange,
  onBoardCreated,
}: CreateBoardFormProps) {
  const mounted = useIsMounted();
  const [title, setTitle] = useState('');
  const [internalTheme, setInternalTheme] = useState<BoardTheme>('gold-night');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreateBoardResponse | null>(null);
  const [sharingStatusImg, setSharingStatusImg] = useState(false);
  const [statusImgNotice, setStatusImgNotice] = useState<string | null>(null);

  const theme = controlledTheme ?? internalTheme;
  const activeMeta = THEME_META[theme] ?? THEME_META['gold-night'];
  const tokens = getFormSurfaceTokens(theme);

  function setTheme(nextTheme: BoardTheme) {
    if (onThemeChange) {
      onThemeChange(nextTheme);
    } else {
      setInternalTheme(nextTheme);
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedTitle = title.trim();
    if (trimmedTitle.length < 2) {
      setError('Escribe tu nombre (al menos 2 caracteres).');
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

      const nowTs = Date.now();
      saveDeviceBoard({
        slug: payload.slug,
        title: payload.title,
        theme: payload.theme,
        createdAt: nowTs,
      });

      onBoardCreated?.({
        slug: payload.slug,
        title: payload.title,
        theme: payload.theme,
        cardCount: 0,
        createdAt: nowTs,
      });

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
    setStatusImgNotice(null);
  }

  async function handleShareStatusInvite(
    boardData: CreateBoardResponse,
    shareUrl: string
  ) {
    setSharingStatusImg(true);
    setStatusImgNotice(null);
    try {
      const blob = await renderBoardStatusInvitePngBlob(
        boardData.title,
        boardData.slug,
        boardData.theme
      );
      const outcome = await shareOrDownloadImageBlob(
        blob,
        `estado-mural-${boardData.slug}.png`,
        {
          title: `Déjale un mensaje a ${boardData.title}`,
          text: `✨ Déjame una tarjeta de Fin de Año:\n${shareUrl}`,
        }
      );
      if (outcome === 'downloaded') {
        setStatusImgNotice(
          '¡Imagen vertical 9:16 descargada! Súbela a tu Estado de WhatsApp y pega tu enlace.'
        );
      }
    } catch {
      setStatusImgNotice('No se pudo generar la imagen vertical en este navegador.');
    } finally {
      setSharingStatusImg(false);
    }
  }

  if (created) {
    const createdTokens = getFormSurfaceTokens(created.theme);
    const shareUrl =
      mounted && typeof window !== 'undefined'
        ? `${window.location.origin}/${created.slug}`
        : created.publicUrl || `/${created.slug}`;
    const inviteWhatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `✨ Creé mi mural de Fin de Año (${created.title}). Déjame una tarjeta antes del cañonazo del 31:\n${shareUrl}`
    )}`;
    const saveSelfWhatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `📌 Link de mi mural de Fin de Año (${created.title}):\n${shareUrl}\n\nEntra y toca "Este es mi mural" con tu clave privada para abrir o moderar tus mensajes.`
    )}`;
    const createdTheme = THEME_META[created.theme] ?? THEME_META['gold-night'];

    return (
      <section
        aria-live="polite"
        className={`rounded-3xl border p-5 shadow-2xl backdrop-blur-md transition-colors duration-500 sm:p-8 ${createdTokens.card}`}
      >
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-200">
            <Check className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
            <span className={createdTheme.isLight ? 'text-emerald-900' : 'text-emerald-200'}>
              ¡Cápsula creada con éxito!
            </span>
          </span>
          <h2 className="font-display mt-3 text-2xl font-semibold sm:text-3xl">
            {created.title}
          </h2>
          <p className={`mt-1.5 text-xs sm:text-sm ${createdTokens.muted}`}>
            Atmósfera: <strong>{createdTheme.label}</strong> · Apertura: 31 de
            diciembre al sonar el cañonazo
          </p>
        </div>

        {/* Short Link + Bold Warning Card */}
        <div className={`mt-6 rounded-2xl border-2 p-4 sm:p-5 ${createdTokens.warningBox}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wider uppercase">
              Tu enlace corto de 4 caracteres
            </span>
            <CopyButton
              text={shareUrl}
              label="Copiar enlace"
              variant="gold"
              size="sm"
            />
          </div>

          <p
            className={`mt-2.5 break-all rounded-xl border px-4 py-3 text-center font-mono text-sm font-bold select-all sm:text-base ${createdTokens.urlBox}`}
          >
            {shareUrl}
          </p>

          <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs leading-relaxed sm:text-sm">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
              aria-hidden="true"
            />
            <p>
              <strong className="font-bold">
                ¡Guarda este LINK ahora! También lo guardamos en este
                dispositivo para que puedas encontrarlo desde «Abrir mi mural».
              </strong>
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => void handleShareStatusInvite(created, shareUrl)}
              disabled={sharingStatusImg}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
            >
              {sharingStatusImg ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <svg
                  viewBox="0 0 32 32"
                  fill="currentColor"
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                >
                  <path d="M16.01 3.2C8.94 3.2 3.2 8.93 3.2 16c0 2.26.59 4.46 1.71 6.4L3.09 29l6.79-1.78a12.76 12.76 0 0 0 6.13 1.56h.01c7.06 0 12.8-5.73 12.8-12.79 0-3.42-1.33-6.63-3.75-9.04a12.72 12.72 0 0 0-9.06-3.75zm0 23.42h-.01a10.6 10.6 0 0 1-5.41-1.48l-.39-.23-4.03 1.06 1.08-3.93-.25-.4a10.58 10.58 0 0 1-1.63-5.64c0-5.86 4.77-10.63 10.64-10.63 2.84 0 5.51 1.11 7.52 3.12a10.56 10.56 0 0 1 3.11 7.51c0 5.87-4.77 10.62-10.63 10.62zm5.83-7.96c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.21-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.89-1.78-2.21-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.21.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.52-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.26 3.45 5.47 4.84.76.33 1.36.53 1.82.68.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37z" />
                </svg>
              )}
              <span>Compartir por WhatsApp</span>
            </button>

            <a
              href={saveSelfWhatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 ${
                createdTheme.isLight
                  ? 'border-emerald-700/40 bg-emerald-100 text-emerald-950 hover:bg-emerald-200/80'
                  : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
              }`}
            >
              <Bookmark className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Guardar enlace en mi WhatsApp</span>
            </a>
          </div>

          {statusImgNotice ? (
            <div
              role="status"
              className="mt-3 flex flex-wrap items-center justify-center gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-center text-xs font-medium"
            >
              <span>{statusImgNotice}</span>
              <a
                href={inviteWhatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                <Share2 className="h-3 w-3" aria-hidden="true" />
                <span>Enviar enlace por texto</span>
              </a>
            </div>
          ) : null}
        </div>

        {/* Owner Reminder + Actions */}
        <div
          className={`mt-4 rounded-2xl border p-4 text-center text-xs leading-relaxed sm:text-sm ${createdTokens.reminderBox}`}
        >
          <p className="inline-flex items-center justify-center gap-1.5 font-semibold">
            <Crown className={`h-4 w-4 shrink-0 ${createdTokens.accentIcon}`} aria-hidden="true" />
            <span>Privacidad total solo para ti</span>
          </p>
          <p className="mt-1">
            Nadie más podrá leer tus tarjetas. El{' '}
            <strong>31 de diciembre al sonar el cañonazo</strong>, entra a tu
            mural y pulsa <strong>«Este es mi mural»</strong> con tu clave
            privada para leerlas y publicarlas en tus Estados de WhatsApp.
          </p>
        </div>

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <Link
            href={`/${created.slug}`}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold shadow-md transition hover:brightness-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${createdTokens.submitBtn}`}
          >
            <span>Ir a mi mural</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={handleReset}
            className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${createdTokens.secondaryBtn}`}
          >
            <span>Crear otro mural</span>
          </button>
        </div>
      </section>
    );
  }

  const previewName = title.trim() || 'Tu nombre';

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-3xl border p-5 shadow-2xl backdrop-blur-md transition-colors duration-500 sm:p-8 ${tokens.card}`}
      noValidate
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold sm:text-2xl">
            Crea tu cápsula de Fin de Año
          </h2>
          <p className={`mt-1 text-xs sm:text-sm ${tokens.muted}`}>
            Sin cuentas ni registros. Listo con enlace corto en segundos.
          </p>
        </div>
        <Sparkles
          className={`h-6 w-6 shrink-0 transition-colors duration-500 ${tokens.accentIcon}`}
          aria-hidden="true"
        />
      </div>

      {/* Fixed Midnight Festive Banner */}
      <div
        className={`mt-5 flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium transition-colors duration-500 sm:text-sm ${tokens.banner}`}
      >
        <Calendar
          className={`h-4 w-4 shrink-0 ${tokens.bannerIcon}`}
          aria-hidden="true"
        />
        <span>
          Todas las tarjetas se abrirán juntas el{' '}
          <strong className={tokens.bannerStrong}>
            31 de diciembre al sonar el cañonazo
          </strong>
          .
        </span>
      </div>

      {/* Creator Name (stored in board.title) */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="board-title"
            className={`text-sm font-semibold ${tokens.label}`}
          >
            Tu nombre
          </label>
          <span className={`font-mono text-xs ${tokens.counter}`}>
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
          placeholder="Ej. José Herrera, María, Familia Gómez..."
          className={`mt-2 w-full rounded-2xl border px-4 py-3 text-sm transition-colors duration-300 focus:outline-none focus-visible:ring-2 sm:text-base ${tokens.input}`}
        />
        <p className={`mt-1.5 text-xs ${tokens.muted}`}>
          Para que quienes entren sepan a quién le dejarán su mensaje de Fin de
          Año.
        </p>
      </div>

      {/* Owner Password */}
      <div className="mt-6">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="board-owner-password"
            className={`flex items-center gap-1.5 text-sm font-semibold ${tokens.label}`}
          >
            <KeyRound
              className={`h-4 w-4 ${tokens.accentIcon}`}
              aria-hidden="true"
            />
            <span>Crea tu clave privada</span>
          </label>
          <span className={`font-mono text-xs ${tokens.counter}`}>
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
            className={`w-full rounded-2xl border py-3 pr-12 pl-4 text-sm transition-colors duration-300 focus:outline-none focus-visible:ring-2 sm:text-base ${tokens.input}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={
              showPassword ? 'Ocultar clave privada' : 'Mostrar clave privada'
            }
            className={`absolute top-1/2 right-2.5 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-xl transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${tokens.eyeBtn}`}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <p className={`mt-1.5 text-xs ${tokens.muted}`}>
          Tú eliges tu propia clave para abrir y moderar tu mural cuando quieras.
        </p>
      </div>

      {/* Visual theme selector with live atmosphere preview */}
      <div className="mt-6">
        <span
          id="theme-group-label"
          className={`block text-sm font-semibold ${tokens.label}`}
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
                className={`group relative flex cursor-pointer items-center gap-3.5 rounded-2xl border p-3 text-left transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  selected ? tokens.radioSelected : tokens.radioIdle
                }`}
              >
                <div
                  className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-black/15 bg-gradient-to-br ${meta.previewGradient} shadow-inner`}
                  aria-hidden="true"
                >
                  <span
                    className="h-3.5 w-3.5 rounded-full shadow-sm"
                    style={{ backgroundColor: meta.accentHex }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">
                      {meta.label}
                    </span>
                    {selected ? (
                      <Check
                        className={`h-4 w-4 shrink-0 ${tokens.radioCheck}`}
                        aria-hidden="true"
                      />
                    ) : null}
                  </div>
                  <p className={`mt-0.5 line-clamp-2 text-xs ${tokens.radioDesc}`}>
                    {meta.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Live miniature preview of how visitors will see the wall */}
        <div
          aria-live="polite"
          className={`relative mt-4 overflow-hidden rounded-2xl border p-4 transition-all duration-500 ${tokens.previewBox}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold">
            <span className={`inline-flex items-center gap-1.5 ${tokens.previewAccent}`}>
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Vista previa · {activeMeta.label}</span>
            </span>
            <span className="opacity-70">Así verán tu mural</span>
          </div>

          <div className="mt-3 flex flex-col items-center gap-2.5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
            <div className="min-w-0">
              <p className="font-display truncate text-lg font-semibold sm:text-xl">
                {previewName}
              </p>
              <p className="text-xs opacity-75">
                Déjame una tarjeta antes del cañonazo del 31 de diciembre
              </p>
            </div>

            <div
              className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs shadow-sm transition-colors duration-500 ${tokens.previewEnvelope}`}
            >
              <Lock className={`h-3.5 w-3.5 ${tokens.previewAccent}`} aria-hidden="true" />
              <span className="font-semibold">Sobre sellado</span>
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className={`mt-5 rounded-2xl border px-4 py-3 text-xs font-medium sm:text-sm ${tokens.errorBox}`}
        >
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className={`mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold shadow-lg transition hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 sm:text-base ${tokens.submitBtn}`}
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
