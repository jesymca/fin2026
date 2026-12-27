'use client';

import { Fragment, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AdminModerationMatch,
  AdminModerationOverview,
  ProfanityRuleCategory,
} from '@/lib/types';
import { CardMessageText } from './CardMessageText';

interface AdminModerationSectionProps {
  moderation: AdminModerationOverview | null;
  loading: boolean;
  onRefreshDashboard: () => Promise<void>;
  onModerationUpdated: (next: AdminModerationOverview) => void;
}

const CATEGORY_LABELS: Record<ProfanityRuleCategory, string> = {
  strong: 'Fuerte',
  venezuelan: 'Modismo VE',
  general: 'Ofensa general',
  custom: 'Personalizada',
};

function renderHighlightedRawMessage(
  rawMessage: string,
  matches: AdminModerationMatch[]
): ReactNode {
  if (matches.length === 0) {
    return rawMessage;
  }

  const parts: ReactNode[] = [];
  let cursor = 0;

  matches.forEach((match, idx) => {
    if (match.start > cursor) {
      parts.push(
        <Fragment key={`txt-${idx}`}>
          {rawMessage.slice(cursor, match.start)}
        </Fragment>
      );
    }

    parts.push(
      <mark
        key={`m-${match.matchKey}-${idx}`}
        className={`rounded px-1 py-0.5 font-semibold ${
          match.effectiveFiltered
            ? 'border border-rose-400/50 bg-rose-500/25 text-rose-100'
            : 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-100 line-through decoration-emerald-300/70'
        }`}
      >
        {rawMessage.slice(match.start, match.end)}
      </mark>
    );

    cursor = match.end;
  });

  if (cursor < rawMessage.length) {
    parts.push(<Fragment key="txt-end">{rawMessage.slice(cursor)}</Fragment>);
  }

  return parts;
}

export function AdminModerationSection({
  moderation,
  loading,
  onRefreshDashboard,
  onModerationUpdated,
}: AdminModerationSectionProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [customTermInput, setCustomTermInput] = useState('');
  const [ruleSearch, setRuleSearch] = useState('');
  const [showAllRules, setShowAllRules] = useState(true);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function runModerationAction(
    key: string,
    body: Record<string, unknown>,
    successMsg?: string
  ) {
    setBusyKey(key);
    setActionError(null);
    if (successMsg) {
      setActionNotice(null);
    }

    try {
      const response = await fetch(`/api/admin/moderation?_t=${Date.now()}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache, no-store, max-age=0',
          Pragma: 'no-cache',
        },
        body: JSON.stringify(body),
      });

      const payload = (await response.json().catch(() => null)) as
        | (AdminModerationOverview & { error?: string })
        | null;

      if (!response.ok || !payload || !payload.stats) {
        setActionError(
          payload?.error ?? 'No se pudo aplicar el cambio de moderación.'
        );
        return;
      }

      onModerationUpdated(payload);
      if (successMsg) {
        setActionNotice(successMsg);
      }
    } catch {
      setActionError('Error de conexión al guardar la configuración.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleToggleCardHidden(cardId: string, currentHidden: boolean) {
    setBusyKey(`hide:${cardId}`);
    setActionError(null);
    try {
      const response = await fetch(`/api/admin/cards/${encodeURIComponent(cardId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isHidden: !currentHidden }),
      });
      if (!response.ok) {
        setActionError('No se pudo cambiar la visibilidad de la tarjeta.');
        return;
      }
      await onRefreshDashboard();
      setActionNotice(
        !currentHidden
          ? 'Tarjeta ocultada al público.'
          : 'Tarjeta visible nuevamente.'
      );
    } catch {
      setActionError('Error de red al cambiar la visibilidad.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleAddCustomTerm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const clean = customTermInput.trim();
    if (clean.length < 2) {
      setActionError('Escribe al menos 2 caracteres para agregar al diccionario.');
      return;
    }
    await runModerationAction(
      'add-custom',
      { action: 'add_custom_term', term: clean },
      `Palabra "${clean}" agregada y activada en el filtro.`
    );
    setCustomTermInput('');
  }

  if (loading && !moderation) {
    return (
      <div className="flex items-center justify-center rounded-3xl border border-white/10 bg-[#0d1426]/80 py-14">
        <Loader2
          className="h-6 w-6 animate-spin text-amber-300"
          aria-hidden="true"
        />
        <span className="ml-2.5 text-sm text-amber-100/80">
          Escaneando tarjetas en busca de palabras ofensivas...
        </span>
      </div>
    );
  }

  if (!moderation) {
    return null;
  }

  const normalizedRuleQuery = ruleSearch.trim().toLowerCase();
  const visibleRules = moderation.rules.filter((rule) =>
    normalizedRuleQuery
      ? rule.label.toLowerCase().includes(normalizedRuleQuery) ||
        rule.id.toLowerCase().includes(normalizedRuleQuery)
      : true
  );

  return (
    <section
      aria-label="Moderación y filtro de ofensas venezolanas"
      className="space-y-6"
    >
      {/* Master Control & Counters Card */}
      <div className="rounded-3xl border border-rose-300/25 bg-[#0d1426]/90 p-5 shadow-2xl sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                  moderation.globalEnabled
                    ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                    : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                }`}
              >
                {moderation.globalEnabled ? (
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {moderation.globalEnabled
                    ? 'Filtro de Ofensas ACTIVO'
                    : 'Filtro Global PAUSADO'}
                </span>
              </span>
              <span className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs text-amber-100/80">
                {moderation.stats.totalCardsScanned} tarjetas analizadas
              </span>
            </div>

            <h2 className="font-display mt-3 text-xl font-semibold text-amber-50 sm:text-2xl">
              Filtro de Ofensas Venezolanas y Buenos Deseos 2027
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-amber-100/75 sm:text-sm">
              Cada ofensa filtrada se reemplaza en el muro del 31 de diciembre
              por el aviso en rojo{' '}
              <span className="font-semibold text-rose-300">
                (En este espacio usaron una palabra detectada como ofensa y el
                espacio no fue creado para eso)
              </span>{' '}
              seguido de una oración aleatoria distinta de buenos deseos 2027.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() =>
                void runModerationAction(
                  'enable-all',
                  { action: 'enable_all_filters' },
                  '¡Todos los filtros (globales e individuales) quedaron habilitados!'
                )
              }
              className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-300 to-teal-300 px-4 py-2.5 text-xs font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-105 disabled:opacity-50 sm:text-sm"
            >
              {busyKey === 'enable-all' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Habilitar todos los filtros</span>
            </button>

            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() =>
                void runModerationAction(
                  'toggle-global',
                  {
                    action: 'set_global_enabled',
                    enabled: !moderation.globalEnabled,
                  },
                  !moderation.globalEnabled
                    ? 'Filtro global activado.'
                    : 'Filtro global pausado temporalmente.'
                )
              }
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                moderation.globalEnabled
                  ? 'border-rose-400/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25'
                  : 'border-amber-300/35 bg-amber-400/15 text-amber-100 hover:bg-amber-400/25'
              }`}
            >
              {moderation.globalEnabled ? 'Pausar global' : 'Activar global'}
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-rose-400/30 bg-rose-950/35 p-3.5">
            <p className="text-[11px] font-medium text-rose-200/80">
              Palabras ofensivas detectadas
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-rose-200">
              {moderation.stats.totalWordsDetected}
            </p>
          </div>

          <div className="rounded-2xl border border-amber-300/25 bg-amber-950/30 p-3.5">
            <p className="text-[11px] font-medium text-amber-200/80">
              Tarjetas con coincidencias
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-amber-200">
              {moderation.stats.flaggedCardsCount}
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/35 p-3.5">
            <p className="text-[11px] font-medium text-emerald-200/80">
              Reemplazos activos (filtradas)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-200">
              {moderation.stats.activeFilteredWords}
            </p>
          </div>

          <div className="rounded-2xl border border-sky-400/30 bg-sky-950/35 p-3.5">
            <p className="text-[11px] font-medium text-sky-200/80">
              Palabras mantenidas (cariño/excepción)
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-sky-200">
              {moderation.stats.disabledWordsCount}
            </p>
          </div>
        </div>

        {actionNotice ? (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-400/40 bg-emerald-950/55 px-4 py-2.5 text-xs font-medium text-emerald-100"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
            <span>{actionNotice}</span>
          </div>
        ) : null}

        {actionError ? (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-rose-950/55 px-4 py-2.5 text-xs font-medium text-rose-100"
          >
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
            <span>{actionError}</span>
          </div>
        ) : null}
      </div>

      {/* Flagged Cards Individual Controls */}
      <div className="rounded-3xl border border-white/10 bg-[#0d1426]/85 p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-display text-lg font-semibold text-amber-50 sm:text-xl">
              Tarjetas detectadas ({moderation.flaggedCards.length})
            </h3>
            <p className="text-xs text-amber-100/70">
              Desactiva el filtro de forma individual cuando la palabra sea de
              cariño (ej. «Coño marico te quiero mucho») sin apagar el filtro del
              resto del sistema.
            </p>
          </div>
        </div>

        {moderation.flaggedCards.length === 0 ? (
          <div className="py-10 text-center">
            <Sparkles
              className="mx-auto h-7 w-7 text-emerald-300"
              aria-hidden="true"
            />
            <p className="font-display mt-3 text-lg text-amber-50">
              No se detectaron palabras ofensivas en las tarjetas actuales ✨
            </p>
            <p className="mt-1 text-xs text-amber-100/70">
              Todas las {moderation.stats.totalCardsScanned} tarjetas registradas
              tienen mensajes limpios. Cualquier tarjeta nueva que llegue con
              ofensas aparecerá aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {moderation.flaggedCards.map((item) => {
              const allDisabledInCard = item.matches.every(
                (m) => !m.effectiveFiltered
              );
              const anyFilteredInCard = item.matches.some(
                (m) => m.effectiveFiltered
              );

              return (
                <article
                  key={item.cardId}
                  className="rounded-2xl border border-white/15 bg-black/35 p-4 sm:p-5"
                >
                  {/* Card Metadata & Quick Card Controls */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono font-bold text-amber-200">
                          /{item.boardSlug}
                        </span>
                        <span className="font-semibold text-amber-50">
                          Para: {item.boardTitle}
                        </span>
                        <span className="text-amber-100/65">
                          · De: <strong>{item.senderName}</strong>
                        </span>
                        {item.isHidden ? (
                          <span className="rounded-full bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                            Oculta al público
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() =>
                          void runModerationAction(
                            `card:${item.cardId}`,
                            {
                              action: 'toggle_card_override',
                              cardId: item.cardId,
                              matchKey: '*',
                              disabled: anyFilteredInCard,
                            },
                            anyFilteredInCard
                              ? 'Oración completa mantenida sin filtro en esta tarjeta.'
                              : 'Filtro reactivado en esta tarjeta.'
                          )
                        }
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                          allDisabledInCard
                            ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30'
                            : 'border-sky-300/40 bg-sky-500/15 text-sky-100 hover:bg-sky-500/25'
                        }`}
                      >
                        {allDisabledInCard
                          ? 'Reactivar filtro en tarjeta'
                          : 'Mantener oración completa'}
                      </button>

                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() =>
                          void handleToggleCardHidden(item.cardId, item.isHidden)
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/10 disabled:opacity-50"
                      >
                        {item.isHidden ? (
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{item.isHidden ? 'Mostrar' : 'Ocultar'}</span>
                      </button>

                      <Link
                        href={`/${item.boardSlug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
                      >
                        <span>Mural</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>

                  {/* Raw Original Text with Highlights */}
                  <div className="mt-3 rounded-xl border border-white/10 bg-[#0b1020] p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-amber-200/70 uppercase">
                      Texto original escrito ({item.matches.length}{' '}
                      {item.matches.length === 1
                        ? 'coincidencia'
                        : 'coincidencias'}
                      )
                    </p>
                    <p className="font-display mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-amber-50 sm:text-base">
                      {renderHighlightedRawMessage(item.rawMessage, item.matches)}
                    </p>
                  </div>

                  {/* Per-Word Individual Toggle Buttons inside this card */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-amber-100/70">
                      Control individual:
                    </span>
                    {item.matches.map((match) => {
                      const canToggleOccurrence =
                        moderation.globalEnabled && !match.ruleDisabled;
                      const willKeep = !match.effectiveFiltered;

                      return (
                        <button
                          key={match.matchKey}
                          type="button"
                          disabled={busyKey !== null || !canToggleOccurrence}
                          onClick={() =>
                            void runModerationAction(
                              `occ:${item.cardId}:${match.matchKey}`,
                              {
                                action: 'toggle_card_override',
                                cardId: item.cardId,
                                matchKey: match.matchKey,
                                disabled: !match.occurrenceDisabled,
                              }
                            )
                          }
                          title={
                            match.ruleDisabled
                              ? `La regla global "${match.termLabel}" está desactivada`
                              : willKeep
                                ? `Clic para volver a filtrar "${match.matchedText}"`
                                : `Clic para mantener "${match.matchedText}" sin censurar`
                          }
                          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                            willKeep
                              ? 'border-emerald-400/45 bg-emerald-500/15 text-emerald-100 hover:bg-emerald-500/25'
                              : 'border-rose-400/50 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30'
                          }`}
                        >
                          <span>
                            {willKeep ? '✓ Mantenida:' : '🚫 Filtrando:'}
                          </span>
                          <span className="font-mono font-bold">
                            &ldquo;{match.matchedText}&rdquo;
                          </span>
                          <span className="text-[10px] opacity-80">
                            {willKeep ? '(Reactivar)' : '(Desactivar)'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Live Dec 31 Result Preview */}
                  <div className="mt-3 rounded-xl border border-amber-300/25 bg-[#121931] p-3.5">
                    <p className="text-[11px] font-semibold tracking-wider text-amber-200/80 uppercase">
                      ✦ Así se verá al abrir el 31 de diciembre:
                    </p>
                    <p className="font-display mt-1.5 text-sm leading-relaxed whitespace-pre-wrap break-words text-amber-50 sm:text-base">
                      <CardMessageText
                        message={item.filteredMessage}
                        segments={item.filteredSegments}
                        style="classic"
                      />
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Dictionary & Custom Venezuelan Words Section */}
      <div className="rounded-3xl border border-white/10 bg-[#0d1426]/85 p-5 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-amber-50 sm:text-xl">
              Diccionario de filtros ({moderation.rules.length} reglas)
            </h3>
            <p className="text-xs text-amber-100/70">
              Activa o desactiva palabras completas en todo el sistema o agrega
              nuevas expresiones venezolanas.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowAllRules((prev) => !prev)}
            className="cursor-pointer rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
          >
            {showAllRules ? 'Ocultar lista' : 'Mostrar lista'}
          </button>
        </div>

        {/* Add Custom Word + Filter Rules Input */}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <form
            onSubmit={handleAddCustomTerm}
            className="flex flex-1 gap-2"
            noValidate
          >
            <input
              type="text"
              name="custom-profanity-term"
              autoComplete="off"
              maxLength={48}
              value={customTermInput}
              onChange={(e) => setCustomTermInput(e.target.value)}
              placeholder="Agregar nueva ofensa o frase (ej. caretabla)..."
              aria-label="Agregar nueva ofensa o frase"
              className="flex-1 rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none sm:text-sm"
            />
            <button
              type="submit"
              disabled={busyKey !== null}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Agregar</span>
            </button>
          </form>

          <input
            type="text"
            name="filter-dictionary-search"
            autoComplete="off"
            value={ruleSearch}
            onChange={(e) => setRuleSearch(e.target.value)}
            placeholder="Filtrar diccionario..."
            aria-label="Filtrar diccionario"
            className="rounded-xl border border-white/15 bg-black/40 px-3.5 py-2 text-xs text-amber-50 placeholder:text-amber-100/40 focus:border-amber-300 focus:outline-none sm:w-56 sm:text-sm"
          />
        </div>

        {showAllRules ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {visibleRules.map((rule) => (
              <div
                key={rule.id}
                className={`inline-flex items-center gap-1 rounded-full border pl-3 pr-1.5 py-1 text-xs transition ${
                  rule.enabled
                    ? 'border-amber-300/35 bg-amber-400/10 text-amber-50'
                    : 'border-white/10 bg-black/35 text-amber-100/50 line-through'
                }`}
              >
                <button
                  type="button"
                  disabled={busyKey !== null || !moderation.globalEnabled}
                  onClick={() =>
                    void runModerationAction(`term:${rule.id}`, {
                      action: 'toggle_term',
                      termId: rule.id,
                      enabled: !rule.enabled,
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1.5 font-medium disabled:cursor-not-allowed"
                  title={`${CATEGORY_LABELS[rule.category]} · Clic para ${rule.enabled ? 'desactivar' : 'activar'}`}
                >
                  <span>{rule.label}</span>
                  {rule.detectedCount > 0 ? (
                    <span className="rounded-full bg-rose-500/80 px-1.5 py-0.2 font-mono text-[10px] font-bold text-white">
                      {rule.detectedCount}
                    </span>
                  ) : null}
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      rule.enabled
                        ? 'bg-emerald-500/20 text-emerald-200'
                        : 'bg-white/10 text-amber-100/60'
                    }`}
                  >
                    {rule.enabled ? 'ON' : 'OFF'}
                  </span>
                </button>

                {rule.isCustom ? (
                  <button
                    type="button"
                    disabled={busyKey !== null}
                    onClick={() =>
                      void runModerationAction(`rm-custom:${rule.id}`, {
                        action: 'remove_custom_term',
                        termId: rule.id,
                      })
                    }
                    aria-label={`Eliminar palabra personalizada ${rule.label}`}
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
