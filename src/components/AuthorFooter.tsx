import Link from 'next/link';
import { Coffee, Heart, KeyRound, Sparkles } from 'lucide-react';
import { THEME_META } from '@/lib/constants';
import type { BoardTheme } from '@/lib/types';

interface AuthorFooterProps {
  theme?: BoardTheme;
  isLight?: boolean;
}

export function AuthorFooter({ theme = 'gold-night', isLight }: AuthorFooterProps) {
  const resolvedLight = isLight ?? (THEME_META[theme]?.isLight ?? false);

  return (
    <footer
      className={`relative z-10 mt-14 border-t py-8 transition-colors ${
        resolvedLight
          ? 'border-amber-900/15 bg-amber-50/50 text-stone-700'
          : 'border-white/10 bg-black/20 text-amber-100/80'
      }`}
    >
      <div className="mx-auto flex w-full max-w-5xl flex-col items-center justify-between gap-5 px-4 sm:flex-row sm:px-6">
        <div className="flex flex-wrap items-center justify-center gap-2 text-center text-sm sm:justify-start">
          <span className="inline-flex items-center gap-1.5">
            <Heart
              className={`h-3.5 w-3.5 ${
                resolvedLight ? 'text-rose-600' : 'text-rose-400'
              }`}
              aria-hidden="true"
            />
            <span>
              Hecho por <strong className="font-semibold">José Herrera</strong>
            </span>
          </span>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link
            href="/cafe"
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              resolvedLight
                ? 'bg-amber-900/10 text-amber-900 hover:bg-amber-900/15'
                : 'bg-amber-400/15 text-amber-200 hover:bg-amber-400/25'
            }`}
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Invítame un café</span>
          </Link>
        </div>

        <nav
          aria-label="Navegación del pie de página"
          className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium sm:gap-5"
        >
          <Link
            href="/"
            className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              resolvedLight ? 'hover:text-stone-950' : 'hover:text-amber-200'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Crear mural</span>
          </Link>
          <Link
            href="/abrir"
            className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              resolvedLight ? 'hover:text-stone-950' : 'hover:text-amber-200'
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Abrir con código</span>
          </Link>
          <Link
            href="/cafe"
            className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              resolvedLight ? 'hover:text-stone-950' : 'hover:text-amber-200'
            }`}
          >
            <Coffee className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Apoyar</span>
          </Link>
        </nav>
      </div>
    </footer>
  );
}
