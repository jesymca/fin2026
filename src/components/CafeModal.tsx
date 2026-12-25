'use client';

import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { Coffee, ExternalLink, Heart, Sparkles, X } from 'lucide-react';
import { CAFE_PAYMENT_DATA } from '@/lib/constants';
import { CafePaymentCards } from './CafePaymentCards';

interface CafeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CafeModal({ isOpen, onClose }: CafeModalProps) {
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

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cafe-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86dvh] w-full flex-col overflow-hidden rounded-3xl border border-amber-300/35 bg-[#090f1f] text-amber-50 shadow-2xl sm:max-w-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* Pinned Header Bar — X close button is always visible and never overlaps */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 bg-[#0c1328] px-5 py-3.5 sm:px-7">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-rose-500/20 text-amber-200">
              <Coffee className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="cafe-modal-title"
                className="font-display truncate text-lg font-semibold text-amber-50 sm:text-xl"
              >
                Invítame un café
              </h2>
              <p className="truncate text-[11px] text-amber-200/80">
                Con gratitud, {CAFE_PAYMENT_DATA.authorName}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de apoyo"
            className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-white/20 bg-white/10 text-amber-50 transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-5 sm:px-7">
          <div className="mx-auto max-w-xl text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Feliz Navidad y Próspero 2027</span>
            </p>

            <p className="mt-2.5 text-xs leading-relaxed text-amber-100/85 sm:text-sm">
              ¡Gracias de corazón por usar{' '}
              <strong className="text-amber-200">Tarjetas de Fin de Año</strong>!
              Si esta cápsula te ayudó a reunir buenos deseos con tu gente,
              puedes apoyar su mantenimiento aquí:
            </p>

            <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200">
              <Heart className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
              <span>Hecho con cariño por {CAFE_PAYMENT_DATA.authorName}</span>
            </p>
          </div>

          <div className="mt-5">
            <CafePaymentCards compact />
          </div>
        </div>

        {/* Pinned Footer Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0c1328] px-5 py-3.5 text-xs sm:px-7">
          <Link
            href="/cafe"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 text-amber-200/85 underline-offset-4 transition hover:text-amber-100 hover:underline"
          >
            <span>Abrir página completa /cafe</span>
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex cursor-pointer items-center justify-center rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-amber-50 transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
