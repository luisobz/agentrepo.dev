import { formatPrice } from '../../lib/format-price';
import { getServerLocale } from '../../lib/i18n/server';
import { getTrendingContent } from '../../lib/trending';
import { serverTrpc } from '../../lib/trpc-server';
import { TrendingIndicator } from '../trending-indicator';
import { ContentFeedCard, type LatestEntry } from './latest-section';

export async function TrendingSection({
  kind,
}: {
  kind?: 'skill' | 'agent' | 'blog';
}) {
  const locale = await getServerLocale();
  const signals = (await getTrendingContent()).filter(
    (row) => !kind || row.kind === kind,
  );
  const entries = await Promise.all(
    signals.map(async (row): Promise<LatestEntry | null> => {
      try {
        const args = { slug: row.slug, locale };
        if (row.kind === 'skill') {
          const item = await serverTrpc.skills.bySlug.query(args);
          return {
            ...item,
            kind: 'skill',
            premiumPrice:
              item.isPremium && item.priceCents != null
                ? formatPrice(item.priceCents, item.currency, locale)
                : undefined,
            href: `/skills/${item.slug}/${item.version}`,
            imageUrl: item.headerImageUrl,
            skillType: item.type,
          };
        }
        if (row.kind === 'agent') {
          const item = await serverTrpc.agents.bySlug.query(args);
          return {
            ...item,
            description: item.shortDescription,
            kind: 'agent',
            premiumPrice:
              item.isPremium && item.priceCents != null
                ? formatPrice(item.priceCents, item.currency, locale)
                : undefined,
            href: `/agents/${item.slug}`,
            imageUrl: item.headerImageUrl,
          };
        }
        const item = await serverTrpc.blog.getPostBySlug.query(args);
        return {
          ...item,
          description: item.excerpt,
          kind: 'blog',
          href: `/blog/${item.slug}`,
          imageUrl: item.headerImageUrl,
        };
      } catch {
        return null;
      } // A removed entry must not break the catalogue.
    }),
  );
  const visibleEntries = entries.filter(
    (entry): entry is LatestEntry => entry !== null,
  );
  if (visibleEntries.length === 0) {
    return null;
  }

  return (
    <section
      id={kind ? `${kind}-trending` : 'trending'}
      aria-labelledby={kind ? `${kind}-trending-heading` : 'trending-heading'}
      className="my-8 border-t border-[var(--color-border-soft)] pt-6"
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <h2
          id={kind ? `${kind}-trending-heading` : 'trending-heading'}
          className="text-2xl font-semibold tracking-tight"
        >
          {locale === 'es' ? 'Tendencias' : 'Trending'}
        </h2>
        <TrendingIndicator locale={locale} />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visibleEntries.map((entry) => (
          <ContentFeedCard
            key={`${entry.kind}:${entry.id}`}
            entry={entry}
            premiumLabel="Premium"
          />
        ))}
      </div>
    </section>
  );
}
