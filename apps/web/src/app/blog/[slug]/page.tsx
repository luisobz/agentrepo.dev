import { ContentPopularity } from '../../../components/content-popularity';
import { localizedBlogAlternates } from '../../../lib/seo/localized-metadata';
import { localizedHref } from '../../../lib/i18n/routing';
import { BlogArticle } from '../../../components/blog/blog-article';
import { getServerLocale } from '../../../lib/i18n/server';
import { resolveShareImage } from '../../../lib/seo/public-site';
import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getPublishedPostBySlug } from '../../../lib/blog';

interface BlogPostPageProps {
  params: Promise<{ slug: string }>;
}

function buildDescription(excerpt: string | null, content: string): string {
  if (excerpt) {
    return excerpt;
  }
  const plain = content
    .replace(/[#*_`>[\]()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > 160 ? `${plain.slice(0, 157)}…` : plain;
}

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getServerLocale();
  const post = await getPublishedPostBySlug(slug);
  if (!post) {
    return { title: 'Post not found | AgentRepo.dev' };
  }

  const description = buildDescription(post.excerpt, post.content);
  const localizedSlugs = post.localizedSlugs ?? {
    es: post.slug,
    en: post.slug,
  };
  const shareImage = resolveShareImage(post.headerImageUrl, post.title);
  return {
    title: `${post.title} | AgentRepo.dev Blog`,
    description,
    alternates: localizedBlogAlternates(localizedSlugs, locale),
    openGraph: {
      images: [shareImage],
      locale: locale === 'es' ? 'es_ES' : 'en_US',
      title: post.title,
      description,
      type: 'article',
      publishedTime: (post.publishedAt ?? post.createdAt).toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      url: localizedHref(`/blog/${post.slug}`, locale),
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
      images: [shareImage.url],
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const locale = await getServerLocale();
  const { slug } = await params;
  const post = await getPublishedPostBySlug(slug);
  if (!post) {
    notFound();
  }
  if (post.slug !== slug) {
    permanentRedirect(localizedHref(`/blog/${post.slug}`, locale));
  }

  return (
    <BlogArticle
      post={post}
      locale={locale}
      trending={
        <ContentPopularity
          kind="blog"
          slug={post.baseSlug ?? post.slug}
          locale={locale}
        />
      }
    />
  );
}
