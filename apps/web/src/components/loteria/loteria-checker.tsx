'use client';

import { useState, type FormEvent } from 'react';
import type { LotteryBatchResult } from '../../lib/loteria/engine';
import { MuseConnectorPanel } from './muse-connector-panel';

interface RowState {
  id: number;
  number: string;
  played: string;
  paid: string;
}

const KIND_LABELS: Record<'es' | 'en', Record<string, string>> = {
  es: {
    first: 'Primer premio (El Gordo)',
    second: 'Segundo premio',
    third: 'Tercer premio',
    fourth: 'Cuarto premio',
    fifth: 'Quinto premio',
    pedrea: 'Pedrea',
    approx_first: 'Aproximación al 1.er premio',
    approx_second: 'Aproximación al 2.º premio',
    approx_third: 'Aproximación al 3.er premio',
    hundred_first: 'Centena del 1.er premio',
    hundred_second: 'Centena del 2.º premio',
    hundred_third: 'Centena del 3.er premio',
    hundred_fourth: 'Centena del 4.º premio',
    ending_first: 'Dos últimas cifras del 1.er premio',
    ending_second: 'Dos últimas cifras del 2.º premio',
    ending_third: 'Dos últimas cifras del 3.er premio',
    refund: 'Reintegro',
  },
  en: {
    first: 'First prize (El Gordo)',
    second: 'Second prize',
    third: 'Third prize',
    fourth: 'Fourth prize',
    fifth: 'Fifth prize',
    pedrea: 'Pedrea',
    approx_first: 'Adjacent to 1st prize',
    approx_second: 'Adjacent to 2nd prize',
    approx_third: 'Adjacent to 3rd prize',
    hundred_first: '1st prize hundred',
    hundred_second: '2nd prize hundred',
    hundred_third: '3rd prize hundred',
    hundred_fourth: '4th prize hundred',
    ending_first: 'Last two digits of 1st prize',
    ending_second: 'Last two digits of 2nd prize',
    ending_third: 'Last two digits of 3rd prize',
    refund: 'Refund (last digit)',
  },
};

const STATUS_LABELS: Record<'es' | 'en', Record<string, string>> = {
  es: {
    prize_confirmed: 'Premio confirmado',
    no_prize: 'Sin premio',
    pending: 'Pendiente de cierre',
    source_unavailable: 'Fuente no disponible',
  },
  en: {
    prize_confirmed: 'Prize confirmed',
    no_prize: 'No prize',
    pending: 'Pending final draw',
    source_unavailable: 'Source unavailable',
  },
};

export function LoteriaChecker({ locale }: { locale: 'es' | 'en' }) {
  const [rows, setRows] = useState<RowState[]>([
    { id: 1, number: '', played: '20', paid: '' },
  ]);
  const [nextId, setNextId] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LotteryBatchResult | null>(null);

  const es = locale === 'es';

  function addRow() {
    if (rows.length >= 100) return;
    setRows((prev) => [
      ...prev,
      { id: nextId, number: '', played: '20', paid: '' },
    ]);
    setNextId((id) => id + 1);
  }

  function removeRow(id: number) {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  function updateRow(id: number, field: keyof Omit<RowState, 'id'>, value: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)),
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = rows.map((r) => ({
        number: r.number.trim(),
        played: r.played.trim() || '20',
        paid: r.paid.trim() || undefined,
      }));
      const res = await fetch('/api/loteria/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data?.error === 'string'
            ? data.error
            : es
              ? 'Revisa los números (5 cifras) y los importes.'
              : 'Check the 5-digit numbers and amounts.',
        );
        setResult(null);
      } else {
        setResult(data as LotteryBatchResult);
      }
    } catch {
      setError(
        es
          ? 'No se pudo consultar en este momento.'
          : 'Could not check numbers right now.',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-[12px] border border-[var(--color-border-soft)] bg-[var(--color-bg-warm-white)] p-5 sm:p-6"
      >
        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div
              key={row.id}
              className="grid grid-cols-1 gap-3 rounded-[10px] border border-[var(--color-border-soft)] bg-[var(--color-bg-paper)] p-3.5 sm:grid-cols-[1.2fr_1fr_1fr_auto] sm:items-end"
            >
              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-text-secondary)]">
                <span>
                  {es ? `Número #${idx + 1} (5 cifras)` : `Number #${idx + 1} (5 digits)`}
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{5}"
                  maxLength={5}
                  required
                  placeholder="03842"
                  value={row.number}
                  onChange={(e) =>
                    updateRow(
                      row.id,
                      'number',
                      e.target.value.replace(/[^0-9]/g, '').slice(0, 5),
                    )
                  }
                  className="rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-warm-white)] px-3 py-2 font-mono text-base text-[var(--color-text-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-text-secondary)]">
                <span>{es ? 'Jugado (€)' : 'Played (€)'}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={row.played}
                  onChange={(e) => updateRow(row.id, 'played', e.target.value)}
                  className="rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-warm-white)] px-3 py-2 font-mono text-base text-[var(--color-text-primary)]"
                />
              </label>

              <label className="flex flex-col gap-1 text-xs font-medium text-[var(--color-text-secondary)]">
                <span>
                  {es ? 'Pagado (€, opcional)' : 'Paid (€, optional)'}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder={row.played || '20'}
                  value={row.paid}
                  onChange={(e) => updateRow(row.id, 'paid', e.target.value)}
                  className="rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-warm-white)] px-3 py-2 font-mono text-base text-[var(--color-text-primary)]"
                />
              </label>

              {rows.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeRow(row.id)}
                  className="rounded-md border border-[var(--color-border-soft)] px-3 py-2 text-xs text-[var(--color-text-muted)] hover:border-[var(--color-brand-garnet)] hover:text-[var(--color-brand-garnet)]"
                >
                  {es ? 'Quitar' : 'Remove'}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={addRow}
            disabled={rows.length >= 100}
            className="rounded-md border border-[var(--color-border-medium)] bg-[var(--color-bg-paper)] px-4 py-2 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:border-[var(--color-brand-garnet)]"
          >
            {es ? '+ Añadir participación' : '+ Add ticket'}
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-[var(--color-brand-garnet)] px-5 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {loading
              ? es
                ? 'Comprobando…'
                : 'Checking…'
              : es
                ? 'Comprobar números'
                : 'Check numbers'}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-md border border-[var(--color-brand-garnet)]/30 bg-[var(--color-brand-garnet)]/5 px-3 py-2 text-sm text-[var(--color-brand-garnet)]"
          >
            {error}
          </p>
        )}
      </form>

      {result && (
        <section
          aria-live="polite"
          className="space-y-4 rounded-[12px] border border-[var(--color-border-soft)] bg-[var(--color-bg-warm-white)] p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--color-border-soft)] pb-3">
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">
              {es ? 'Resultado' : 'Result'}
            </h2>
            <p className="font-mono text-sm font-semibold text-[var(--color-brand-garnet)]">
              {es ? 'Neto conocido:' : 'Known net:'} {result.knownNet} €
              {!result.final && (es ? ' (provisional)' : ' (provisional)')}
            </p>
          </div>

          <div className="space-y-3">
            {result.results.map((item, idx) => (
              <div
                key={`${item.number}-${idx}`}
                className="rounded-[10px] border border-[var(--color-border-soft)] bg-[var(--color-bg-paper)] p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-lg font-semibold tracking-wider text-[var(--color-text-primary)]">
                    {item.number}
                  </span>
                  <span className="font-mono text-xs uppercase tracking-[0.06em] text-[var(--color-text-secondary)]">
                    {STATUS_LABELS[locale][item.status] ?? item.status}
                  </span>
                </div>

                <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                  {es ? 'Jugado:' : 'Played:'} {item.played} € ·{' '}
                  {es ? 'Pagado:' : 'Paid:'} {item.paid} €
                  {item.donationOrFee !== '0.00' &&
                    ` · ${es ? 'Donativo/recargo:' : 'Donation/fee:'} ${item.donationOrFee} €`}
                </p>

                {item.prizes.length > 0 && (
                  <ul className="mt-3 space-y-1 text-sm text-[var(--color-text-primary)]">
                    {item.prizes.map((hit) => (
                      <li
                        key={hit.kind}
                        className="flex items-center justify-between gap-2"
                      >
                        <span>{KIND_LABELS[locale][hit.kind] ?? hit.kind}</span>
                        <span className="font-mono font-medium">
                          {hit.gross} €
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {item.gross !== null && (
                  <div className="mt-3 flex flex-wrap gap-4 border-t border-[var(--color-border-soft)] pt-2 font-mono text-xs text-[var(--color-text-secondary)]">
                    <span>
                      {es ? 'Bruto:' : 'Gross:'} {item.gross} €
                    </span>
                    <span>
                      {es ? 'Retención est.:' : 'Est. tax:'} {item.estimatedTax} €
                    </span>
                    <span className="font-semibold text-[var(--color-text-primary)]">
                      {es ? 'Neto est.:' : 'Est. net:'} {item.net} €
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      <MuseConnectorPanel locale={locale} rows={rows} />
    </div>
  );
}
