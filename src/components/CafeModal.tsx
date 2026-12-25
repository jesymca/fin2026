'use client';

import { useEffect } from 'react';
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

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cafe-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full overflow-x-hidden overflow-y-auto rounded-t-3xl border border-amber-300/35 bg-[#090f1f] p-5 text-amber-50 shadow-2xl sm:max-w-3xl sm:rounded-3xl sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ventana de apoyo"
          className="absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-amber-100 transition hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        {/* Heartfelt header */}
        <div className="mx-auto max-w-xl pr-6 text-center sm:pr-0">
          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-300/40 bg-gradient-to-br from-amber-400/25 to-rose-500/20 text-amber-200 shadow-lg">
            <Coffee className="h-6 w-6" aria-hidden="true" />
          </div>

          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-[11px] font-semibold text-amber-200">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>Feliz Navidad y Próspero 2027</span>
          </p>

          <h2
            id="cafe-modal-title"
            className="font-display mt-2.5 text-2xl leading-tight font-semibold text-amber-50 sm:text-3xl"
          >
            Invítame un café
          </h2>

          <p className="mt-2 text-xs leading-relaxed text-amber-100/80 sm:text-sm">
            ¡Gracias de corazón por usar{' '}
            <strong className="text-amber-200">Tarjetas de Fin de Año</strong>!
            Si esta cápsula te ayudó a reunir buenos deseos con tu gente, puedes
            apoyar su mantenimiento aquí:
          </p>

          <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-rose-200">
            <Heart className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
            <span>Con gratitud, {CAFE_PAYMENT_DATA.authorName}</span>
          </p>
        </div>

        <div className="mt-5">
          <CafePaymentCards compact />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs">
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
            className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-amber-100 transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
