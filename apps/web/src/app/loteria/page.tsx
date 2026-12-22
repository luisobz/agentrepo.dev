import type { Metadata } from 'next';
import Link from '../../components/localized-link';
import { LoteriaChecker } from '../../components/loteria/loteria-checker';
import { getServerLocale } from '../../lib/i18n/server';
import { loadLotterySnapshot } from '../../lib/loteria/engine';
import { localizedAlternates } from '../../lib/seo/localized-metadata';
import { localizedHref } from '../../lib/i18n/routing';
import { SHARE_IMAGE } from '../../lib/seo/public-site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const es = locale === 'es';
  const title = es
    ? 'Comprobador Lotería de Navidad 2026 | AgentRepo.dev'
    : 'Spanish Christmas Lottery 2026 Checker | AgentRepo.dev';
  const description = es
    ? 'Comprueba décimos y participaciones de la Lotería de Navidad 2026 con cálculo proporcional, donativos, retención fiscal estimada y servidor MCP.'
    : 'Check Spanish Christmas Lottery 2026 tickets and shares with proportional payouts, donation handling, estimated tax, and MCP server.';
  return {
    title,
    description,
    alternates: localizedAlternates('/loteria', locale),
    openGraph: {
      images: [SHARE_IMAGE],
      locale: es ? 'es_ES' : 'en_US',
      title,
      description,
      type: 'website',
      url: localizedHref('/loteria', locale),
    },
  };
}

export default async function LoteriaPage() {
  const [locale, snapshot] = await Promise.all([
    getServerLocale(),
    loadLotterySnapshot(),
  ]);
  const es = locale === 'es';

  const gordo = snapshot?.prizes.find((p) => p.kind === 'first')?.number;
  const second = snapshot?.prizes.find((p) => p.kind === 'second')?.number;
  const third = snapshot?.prizes.find((p) => p.kind === 'third')?.number;
  const fourths = snapshot?.prizes
    .filter((p) => p.kind === 'fourth')
    .map((p) => p.number);
  const fifths = snapshot?.prizes
    .filter((p) => p.kind === 'fifth')
    .map((p) => p.number);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 sm:px-6">
      <header className="mb-8">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-brand-garnet)]">
          {es ? 'Sorteo Extraordinario · 22 dic 2026' : 'Christmas Draw · Dec 22, 2026'}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {es ? 'Comprobador Lotería de Navidad 2026' : 'Christmas Lottery 2026 Checker'}
        </h1>
        <p className="mt-2 text-[var(--color-text-secondary)]">
          {es
            ? 'Introduce el importe realmente jugado (sin donativos). Comparte el mismo motor de cálculo que la skill y el servidor MCP de AgentRepo.'
            : 'Enter the amount actually played (excluding donations). Uses the same engine as the AgentRepo skill and MCP server.'}
        </p>
      </header>

      {snapshot && snapshot.prizes.length > 0 && (
        <section className="mb-8 rounded-[12px] border border-[var(--color-border-soft)] bg-[var(--color-bg-warm-white)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              {es ? 'Premios mayores confirmados' : 'Confirmed major prizes'}
            </h2>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              {snapshot.complete
                ? es
                  ? 'Listado completo'
                  : 'Complete list'
                : es
                  ? 'Provisional (sorteo en curso)'
                  : 'Provisional (draw in progress)'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            {gordo && (
              <div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {es ? 'El Gordo (1.º)' : '1st (El Gordo)'}
                </div>
                <div className="font-mono text-lg font-semibold text-[var(--color-brand-garnet)]">
                  {gordo}
                </div>
              </div>
            )}
            {second && (
              <div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {es ? '2.º premio' : '2nd prize'}
                </div>
                <div className="font-mono text-lg font-semibold">{second}</div>
              </div>
            )}
            {third && (
              <div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {es ? '3.er premio' : '3rd prize'}
                </div>
                <div className="font-mono text-lg font-semibold">{third}</div>
              </div>
            )}
            {fourths && fourths.length > 0 && (
              <div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {es ? '4.os premios' : '4th prizes'}
                </div>
                <div className="font-mono text-sm font-medium">
                  {fourths.join(' · ')}
                </div>
              </div>
            )}
          </div>
          {fifths && fifths.length > 0 && (
            <p className="mt-3 border-t border-[var(--color-border-soft)] pt-2.5 text-xs text-[var(--color-text-secondary)]">
              <strong className="font-medium">
                {es ? '5.os premios:' : '5th prizes:'}
              </strong>{' '}
              <span className="font-mono">{fifths.join(' · ')}</span>
            </p>
          )}
        </section>
      )}

      <LoteriaChecker locale={locale} />

      <footer className="mt-10 space-y-3 border-t border-[var(--color-border-soft)] pt-6 text-sm text-[var(--color-text-secondary)]">
        <p>
          {es
            ? 'Las retenciones fiscales son estimaciones (40.000 € exentos por décimo y 20 % sobre el exceso). Contrasta siempre tus décimos con la lista oficial de '
            : 'Tax withholdings are estimates (€40,000 exempt per full ticket and 20 % above). Always verify against official results from '}
          <a
            href="https://www.loteriasyapuestas.es/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-[var(--color-brand-garnet)]"
          >
            SELAE
          </a>
          .
        </p>
        <div className="flex flex-wrap gap-4 text-xs font-medium">
          <Link
            href="/skills/loteria-navidad/0.1.0"
            className="text-[var(--color-brand-garnet)] hover:underline"
          >
            {es ? 'Skill loteria-navidad →' : 'Skill loteria-navidad →'}
          </Link>
          <Link
            href="/agents/loteria-navidad-mcp"
            className="text-[var(--color-brand-garnet)] hover:underline"
          >
            {es ? 'Servidor MCP Python →' : 'Python MCP server →'}
          </Link>
        </div>
      </footer>
    </div>
  );
}
