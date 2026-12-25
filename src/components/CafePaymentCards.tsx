import { Smartphone, Wallet } from 'lucide-react';
import { CAFE_PAYMENT_DATA } from '@/lib/constants';
import { CopyButton } from './CopyButton';

interface CafePaymentCardsProps {
  compact?: boolean;
}

export function CafePaymentCards({ compact = false }: CafePaymentCardsProps) {
  const { pagoMovil, usdt } = CAFE_PAYMENT_DATA;
  const fullPagoMovilText = `Banco: ${pagoMovil.bankCode}\nCédula: ${pagoMovil.idNumber}\nTeléfono: ${pagoMovil.phone}`;

  return (
    <section
      aria-label="Opciones de apoyo"
      className={`grid grid-cols-1 gap-4 md:grid-cols-2 ${compact ? '' : 'gap-5'}`}
    >
      {/* Opción 1 — Pago Móvil (solo Venezuela) */}
      <article
        className={`flex min-w-0 flex-col justify-between rounded-3xl border border-amber-300/30 bg-[#0d1426]/90 shadow-2xl backdrop-blur-md ${
          compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-amber-400/15 text-amber-200">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                  Opción 1
                </span>
                <h3 className="font-display text-lg font-semibold text-amber-50 sm:text-xl">
                  Pago Móvil
                </h3>
              </div>
            </div>

            <CopyButton
              text={fullPagoMovilText}
              label="Copiar todo"
              variant="gold"
              size="sm"
            />
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-100/65">
                  Banco
                </p>
                <p className="font-mono text-xs leading-snug font-semibold break-words text-amber-50 sm:text-sm">
                  {pagoMovil.bankLabel}
                </p>
              </div>
              <CopyButton
                text={pagoMovil.bankCode}
                label="Copiar"
                ariaLabel={`Copiar código de banco ${pagoMovil.bankCode}`}
                variant="subtle"
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-100/65">
                  Cédula
                </p>
                <p className="font-mono text-sm font-semibold text-amber-50">
                  {pagoMovil.idNumber}
                </p>
              </div>
              <CopyButton
                text={pagoMovil.idNumber}
                label="Copiar"
                ariaLabel={`Copiar cédula ${pagoMovil.idNumber}`}
                variant="subtle"
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-100/65">
                  Teléfono
                </p>
                <p className="font-mono text-sm font-semibold text-amber-50">
                  {pagoMovil.phone}
                </p>
              </div>
              <CopyButton
                text={pagoMovil.phone}
                label="Copiar"
                ariaLabel={`Copiar teléfono ${pagoMovil.phone}`}
                variant="subtle"
              />
            </div>
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-amber-300/20 bg-amber-400/10 px-3 py-2 text-center text-xs font-medium text-amber-100/90">
          {pagoMovil.notice}
        </p>
      </article>

      {/* Opción 2 — USDT Internacional (ERC-20) */}
      <article
        className={`flex min-w-0 flex-col justify-between rounded-3xl border border-emerald-300/30 bg-[#0d1426]/90 shadow-2xl backdrop-blur-md ${
          compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
        }`}
      >
        <div>
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-300/35 bg-emerald-400/15 text-emerald-200">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <span className="text-[11px] font-bold tracking-wider text-emerald-300 uppercase">
                  Opción 2
                </span>
                <h3 className="font-display text-lg font-semibold text-amber-50 sm:text-xl">
                  USDT Internacional
                </h3>
              </div>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            <div className="rounded-2xl border border-white/10 bg-black/35 px-3.5 py-2.5">
              <p className="text-[11px] font-medium text-amber-100/65">Red</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-emerald-200">
                {usdt.network}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-amber-100/65">
                  Dirección de billetera
                </p>
                <CopyButton
                  text={usdt.address}
                  label="Copiar dirección"
                  ariaLabel="Copiar dirección USDT ERC-20"
                  variant="gold"
                />
              </div>
              <p className="mt-2.5 rounded-xl border border-white/10 bg-black/45 px-3 py-2.5 font-mono text-xs leading-relaxed break-all text-amber-50 select-all sm:text-sm">
                {usdt.address}
              </p>
            </div>
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-center text-xs font-medium text-emerald-100/90">
          {usdt.notice}
        </p>
      </article>
    </section>
  );
}
