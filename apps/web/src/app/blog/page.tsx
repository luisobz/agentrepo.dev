import { TrendingCatalog } from '../../components/trending-catalog';
import { AvatarContentScene } from '../../components/avatar-content-scene';
import { ContributeLink } from '../../components/creator/contribute-link';
import Link from '../../components/localized-link';
import type { Metadata } from 'next';
import { CharacterFigure } from '@agentrepo/avatar';
import { ContentCover } from '@agentrepo/ui';
import { contentAvatarCast } from '../../lib/avatar-cast';
import { getPublishedPosts } from '../../lib/blog';
import { getServerT } from '../../lib/i18n/server';
import { formatDate } from '../../lib/public-content';
import { BlogReviewLink } from '../../components/blog/review-link';

export const metadata: Metadata = {
  title: 'Blog | AgentRepo.dev',
  description:
    'Articles on AI agents, clean coding and development workflows from AgentRepo.dev.',
};

export default async function BlogPage() {
  const [posts, t] = await Promise.all([getPublishedPosts(), getServerT()]);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-24 sm:px-6">
      <header className="mb-12">
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {t('blog.title')}
          </h1>
          <ContributeLink kind="blog" />
        </div>
        <p className="mt-2 text-[var(--color-text-secondary)]">
          {t('blog.subtitle')}
        </p>
        <BlogReviewLink />
        <AvatarContentScene kind="blog" />
      </header>
      <TrendingCatalog kind="blog" />

      {posts.length === 0 ? (
        <p className="text-[var(--color-text-muted)]">{t('common.empty')}</p>
      ) : (
        <div className="flex flex-col gap-6">
          {posts.map((post) => {
            const [leadCharacter] = contentAvatarCast('blog', post.slug);
            return (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group block overflow-hidden rounded-[12px] border border-[var(--color-border-soft)] bg-[var(--color-bg-warm-white)] shadow-[var(--shadow-xs)] transition-all hover:-translate-y-[2px] hover:border-[var(--color-border-medium)] hover:shadow-[var(--shadow-sm)]"
              >
                {post.headerImageUrl && (
                  <ContentCover
                    title={post.title}
                    kind="blog"
                    imageUrl={post.headerImageUrl}
                    className="h-36 w-full"
                  />
                )}
                <article className="p-6 sm:p-8">
                  <div className="flex items-center justify-between gap-3">
                    <time
                      dateTime={(post.publishedAt ?? post.createdAt).toISOString()}
                      className="font-mono text-xs uppercase tracking-[0.08em] text-[var(--color-text-muted)]"
                    >
                      {formatDate(post.publishedAt ?? post.createdAt)}
                    </time>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border-soft)] bg-[var(--color-bg-paper)] px-2.5 py-0.5 text-xs text-[var(--color-text-secondary)]">
                      <CharacterFigure
                        character={leadCharacter}
                        clip="idle"
                        playing={false}
                        size={20}
                      />
                      <span>{t(`characters.${leadCharacter}.label`)}</span>
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl font-semibold leading-snug text-[var(--color-text-primary)] transition-colors group-hover:text-[var(--color-brand-garnet)] sm:text-2xl">
                    {post.title}
                  </h2>
                  {post.excerpt && (
                    <p className="mt-3 leading-relaxed text-[var(--color-text-secondary)]">
                      {post.excerpt}
                    </p>
                  )}
                  <span className="mt-4 inline-block text-sm font-medium text-[var(--color-brand-garnet)]">
                    {t('blog.readPost')}
                  </span>
                </article>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
