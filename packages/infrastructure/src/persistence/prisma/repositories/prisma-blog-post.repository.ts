import {
  BlogPost,
  SlugAlreadyInUseError,
  contentLocaleFromStorage,
  contentTranslationsFromJson,
  readingSummaryFromJson,
  relatedLinksFromJson,
} from '@agentrepo/domain';
import {
  BlogPostRepository,
  CreateBlogPostInput,
  ListContentParams,
  Paginated,
  UpdateBlogPostInput,
} from '@agentrepo/application';
import { Prisma, PrismaClient } from '@prisma/client';

export class PrismaBlogPostRepository implements BlogPostRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(params: ListContentParams): Promise<Paginated<BlogPost>> {
    const andFilters: Prisma.BlogPostWhereInput[] = [];
    if (params.publishedOnly) {
      andFilters.push({
        isPublished: true,
        OR: [{ publishedAt: null }, { publishedAt: { lte: new Date() } }],
      });
    }
    if (params.search) {
      andFilters.push({
        OR: [
          { title: { contains: params.search, mode: 'insensitive' } },
          { slug: { contains: params.search, mode: 'insensitive' } },
          { excerpt: { contains: params.search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.BlogPostWhereInput = {
      ...(params.unpublishedOnly ? { isPublished: false } : {}),
      ...(params.pendingReviewOnly ? { isPublished: false } : {}),
      ...(params.authorId
        ? { authorId: params.authorId }
        : params.pendingReviewOnly
          ? { authorId: { not: null } }
          : {}),
      ...(andFilters.length > 0 ? { AND: andFilters } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.blogPost.findMany({
        where,
        include: { author: { select: { name: true } } },
        orderBy:
          params.orderBy === 'createdAt'
            ? { createdAt: 'desc' }
            : { updatedAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
      }),
      this.prisma.blogPost.count({ where }),
    ]);

    return {
      items: items.map((row) => ({
        ...row,
        lazyRead: readingSummaryFromJson(row.lazyRead),
        sourceLocale: contentLocaleFromStorage(row.sourceLocale),
        translations: contentTranslationsFromJson(row.translations),
        relatedLinks: relatedLinksFromJson(row.relatedLinks),
        authorName: row.author?.name ?? null,
      })),
      total,
      page: params.page,
      pageSize: params.pageSize,
    };
  }

  async findById(id: string): Promise<BlogPost | null> {
    const row = await this.prisma.blogPost.findUnique({
      where: { id },
      include: { author: { select: { name: true } } },
    });
    return row
      ? {
          ...row,
          lazyRead: readingSummaryFromJson(row.lazyRead),
          sourceLocale: contentLocaleFromStorage(row.sourceLocale),
          translations: contentTranslationsFromJson(row.translations),
          relatedLinks: relatedLinksFromJson(row.relatedLinks),
          authorName: row.author?.name ?? null,
        }
      : null;
  }

  async findBySlug(slug: string): Promise<BlogPost | null> {
    const direct = await this.prisma.blogPost.findUnique({
      where: { slug },
      include: { author: { select: { name: true } } },
    });
    const row =
      direct ??
      (this.prisma.blogPostSlug
        ? (
            await this.prisma.blogPostSlug.findUnique({
              where: { slug },
              include: {
                post: { include: { author: { select: { name: true } } } },
              },
            })
          )?.post ?? null
        : null);
    return row
      ? {
          ...row,
          lazyRead: readingSummaryFromJson(row.lazyRead),
          sourceLocale: contentLocaleFromStorage(row.sourceLocale),
          translations: contentTranslationsFromJson(row.translations),
          relatedLinks: relatedLinksFromJson(row.relatedLinks),
          authorName: row.author?.name ?? null,
        }
      : null;
  }

  async existsSlug(slug: string, excludeId?: string): Promise<boolean> {
    const baseCount = await this.prisma.blogPost.count({
      where: { slug, ...(excludeId ? { id: { not: excludeId } } : {}) },
    });
    if (baseCount > 0) return true;
    if (!this.prisma.blogPostSlug) return false;
    const aliasCount = await this.prisma.blogPostSlug.count({
      where: { slug, ...(excludeId ? { postId: { not: excludeId } } : {}) },
    });
    return aliasCount > 0;
  }

  private async syncSlugAliases(
    postId: string,
    baseSlug: string,
    sourceLocale: string,
    translations: ReturnType<typeof contentTranslationsFromJson>,
  ): Promise<void> {
    if (!this.prisma.blogPostSlug) return;
    const desired: Array<{ slug: string; locale: string }> = [
      { slug: baseSlug, locale: sourceLocale },
    ];
    for (const [locale, entry] of Object.entries(translations)) {
      const translatedSlug = entry?.slug?.trim();
      if (translatedSlug && translatedSlug !== baseSlug) {
        desired.push({ slug: translatedSlug, locale });
      }
    }

    for (const { slug } of desired) {
      const [otherPost, otherAlias] = await Promise.all([
        this.prisma.blogPost.count({
          where: { slug, id: { not: postId } },
        }),
        this.prisma.blogPostSlug.count({
          where: { slug, postId: { not: postId } },
        }),
      ]);
      if (otherPost > 0 || otherAlias > 0) {
        throw new SlugAlreadyInUseError('BlogPost', slug);
      }
    }

    await this.prisma.blogPostSlug.updateMany({
      where: { postId },
      data: { isCanonical: false },
    });

    for (const { slug, locale } of desired) {
      await this.prisma.blogPostSlug.upsert({
        where: { slug },
        create: { slug, postId, locale, isCanonical: true },
        update: { postId, locale, isCanonical: true },
      });
    }
  }

  async create(data: CreateBlogPostInput): Promise<BlogPost> {
    const { lazyRead, ...fields } = data;
    const row = await this.prisma.blogPost.create({
      data: {
        ...fields,
        ...(lazyRead !== undefined
          ? { lazyRead: lazyRead ?? Prisma.DbNull }
          : {}),
      },
    });
    const parsedTranslations = contentTranslationsFromJson(row.translations);
    const parsedSourceLocale = contentLocaleFromStorage(row.sourceLocale);
    await this.syncSlugAliases(
      row.id,
      row.slug,
      parsedSourceLocale,
      parsedTranslations,
    );
    return {
      ...row,
      lazyRead: readingSummaryFromJson(row.lazyRead),
      sourceLocale: parsedSourceLocale,
      translations: parsedTranslations,
      relatedLinks: relatedLinksFromJson(row.relatedLinks),
    };
  }

  async update(id: string, data: UpdateBlogPostInput): Promise<BlogPost> {
    const { lazyRead, ...fields } = data;
    const row = await this.prisma.blogPost.update({
      where: { id },
      data: {
        ...fields,
        ...(lazyRead !== undefined
          ? { lazyRead: lazyRead ?? Prisma.DbNull }
          : {}),
      },
    });
    const parsedTranslations = contentTranslationsFromJson(row.translations);
    const parsedSourceLocale = contentLocaleFromStorage(row.sourceLocale);
    await this.syncSlugAliases(
      row.id,
      row.slug,
      parsedSourceLocale,
      parsedTranslations,
    );
    return {
      ...row,
      lazyRead: readingSummaryFromJson(row.lazyRead),
      sourceLocale: parsedSourceLocale,
      translations: parsedTranslations,
      relatedLinks: relatedLinksFromJson(row.relatedLinks),
    };
  }

  async delete(id: string): Promise<void> {
    await this.prisma.blogPost.delete({ where: { id } });
  }
}
