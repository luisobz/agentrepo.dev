import type { PrismaClient, Prisma } from '@prisma/client';
import { expect, it, vi } from 'vitest';
import { PrismaBlogPostRepository } from './prisma-blog-post.repository';

it('includes administrator-authored drafts without exposing published posts in the review list', async () => {
  const findMany = vi.fn(async () => []);
  const count = vi.fn(async () => 0);
  const repository = new PrismaBlogPostRepository({
    blogPost: { findMany, count },
  } as unknown as PrismaClient);
  await repository.list({ page: 1, pageSize: 20, unpublishedOnly: true });
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({ where: { isPublished: false } }),
  );
  expect(count).toHaveBeenCalledWith({ where: { isPublished: false } });
});

it('preserves a stored summary on unrelated updates and clears it only explicitly', async () => {
  const summary = { summary: 'Stored', points: ['Point'] };
  const update = vi.fn(async (_args: Prisma.BlogPostUpdateArgs) => ({
    lazyRead: summary,
    translations: null,
    relatedLinks: [],
  }));
  const repository = new PrismaBlogPostRepository({
    blogPost: { update },
  } as unknown as PrismaClient);
  expect(
    (await repository.update('post', { title: 'New title' })).lazyRead,
  ).toEqual(summary);
  expect(update.mock.calls[0][0].data).not.toHaveProperty('lazyRead');
  await repository.update('post', { lazyRead: null });
  expect(update.mock.calls[1][0].data).toHaveProperty('lazyRead');
});

it('filters out future-scheduled posts when listing published posts only', async () => {
  const findMany = vi.fn(async () => []);
  const count = vi.fn(async () => 0);
  const repository = new PrismaBlogPostRepository({
    blogPost: { findMany, count },
  } as unknown as PrismaClient);

  await repository.list({ page: 1, pageSize: 20, publishedOnly: true });

  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        AND: [
          {
            isPublished: true,
            OR: [
              { publishedAt: null },
              { publishedAt: { lte: expect.any(Date) } },
            ],
          },
        ],
      },
    }),
  );
});

it('resolves blog posts via localized slug aliases in findBySlug', async () => {
  const findUniquePost = vi.fn(async () => null);
  const findUniqueAlias = vi.fn(async () => ({
    slug: 'extraction-models',
    post: {
      id: 'post-1',
      slug: 'modelos-extraccion',
      title: 'Modelos',
      excerpt: null,
      content: 'Body',
      isPublished: true,
      publishedAt: null,
      headerImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      sourceLocale: 'es',
      translations: { en: { slug: 'extraction-models', title: 'Models', content: 'Body' } },
      relatedLinks: [],
      lazyRead: null,
      author: { name: 'Luis' },
    },
  }));
  const repository = new PrismaBlogPostRepository({
    blogPost: { findUnique: findUniquePost },
    blogPostSlug: { findUnique: findUniqueAlias },
  } as unknown as PrismaClient);

  const found = await repository.findBySlug('extraction-models');

  expect(findUniquePost).toHaveBeenCalledWith(
    expect.objectContaining({ where: { slug: 'extraction-models' } }),
  );
  expect(findUniqueAlias).toHaveBeenCalledWith(
    expect.objectContaining({ where: { slug: 'extraction-models' } }),
  );
  expect(found?.id).toBe('post-1');
  expect(found?.translations?.en?.slug).toBe('extraction-models');
});
