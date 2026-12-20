'use client';
import { LazyReadFields } from '../form/lazy-read-fields';

import {
  ContentLanguages,
  useContentLanguages,
} from '../form/content-languages';

import {
  createBlogPostSchema,
  type RouterOutputs,
} from '@agentrepo/trpc/schemas';
import { Button, Input } from '@agentrepo/ui';
import { RelatedLinksEditor, type ContentRelatedLink } from '@agentrepo/ui';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { slugify } from '../../../lib/slugify';
import { trpc } from '../../utils/trpc';
import { FormError } from '../form/form-error';
import { FormField } from '../form/form-field';
import { ImageUploadButton } from '../form/image-upload-button';
import { MonacoField } from '../form/monaco-field';
import {
  BlogDetailPreview,
  BlogSummaryPreview,
} from '../preview/content-previews';
import { ViewSwitch, type FormView } from '../preview/view-switch';

type BlogPost = RouterOutputs['blogPosts']['admin']['byId'];

function toDateTimeLocal(value?: Date | string | null): string {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDateTimeLocal(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function BlogPostForm({ post }: { post?: BlogPost }) {
  const [relatedLinks, setRelatedLinks] = useState<ContentRelatedLink[]>(
    post?.relatedLinks ?? [],
  );
  const languages = useContentLanguages(post);
  const router = useRouter();
  const utils = trpc.useUtils();
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<FormView>('edit');
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [values, setValues] = useState({
    lazyReadSummary: post?.lazyRead?.summary ?? '',
    lazyReadPoints: post?.lazyRead?.points.join('\n') ?? '',
    title: post?.title ?? '',
    slug: post?.slug ?? '',
    excerpt: post?.excerpt ?? '',
    headerImageUrl: post?.headerImageUrl ?? '',
    isPublished: post?.isPublished ?? false,
    publishedAt: toDateTimeLocal(post?.publishedAt),
    content: post?.content ?? '',
  });

  const finishSaving = async () => {
    await utils.blogPosts.invalidate();
    router.push('/admin/blog');
  };
  const onError = (mutationError: { message: string }) =>
    setError(mutationError.message);
  const create = trpc.blogPosts.admin.create.useMutation({
    onSuccess: finishSaving,
    onError,
  });
  const update = trpc.blogPosts.admin.update.useMutation({
    onSuccess: finishSaving,
    onError,
  });
  const isSaving = create.isPending || update.isPending;

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    const { lazyReadSummary, lazyReadPoints, ...fields } = values;
    const parsed = createBlogPostSchema.safeParse({
      ...fields,
      lazyRead:
        lazyReadSummary.trim() || lazyReadPoints.trim()
          ? {
              summary: lazyReadSummary,
              points: lazyReadPoints
                .split('\n')
                .map((line) => line.trim())
                .filter(Boolean),
            }
          : null,
      sourceLocale: languages.sourceLocale,
      translations: languages.translations,
      relatedLinks,
      excerpt: values.excerpt.trim() ? values.excerpt.trim() : null,
      publishedAt: fromDateTimeLocal(values.publishedAt),
      headerImageUrl: values.headerImageUrl.trim() || null,
    });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issue.path.join('.')}: ${issue.message}`);
      return;
    }

    if (post) {
      update.mutate({ id: post.id, data: parsed.data });
    } else {
      create.mutate(parsed.data);
    }
  };

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      <ViewSwitch view={view} onChange={setView} />

      {view === 'summary' && (
        <BlogSummaryPreview
          title={values.title}
          excerpt={values.excerpt}
          headerImageUrl={values.headerImageUrl}
        />
      )}
      {view === 'page' && (
        <BlogDetailPreview
          title={values.title}
          excerpt={values.excerpt}
          content={values.content}
          lazyReadSummary={values.lazyReadSummary}
          lazyReadPoints={values.lazyReadPoints}
          locale={languages.sourceLocale}
          headerImageUrl={values.headerImageUrl}
        />
      )}

      <form
        onSubmit={handleSubmit}
        className={view === 'edit' ? 'flex flex-col gap-5' : 'hidden'}
      >
        <RelatedLinksEditor
          value={relatedLinks}
          onChange={setRelatedLinks}
          disabled={isSaving}
        />
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField label="Title" htmlFor="title">
            <Input
              id="title"
              value={values.title}
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  title: event.target.value,
                  slug: slugTouched ? prev.slug : slugify(event.target.value),
                }))
              }
              required
            />
          </FormField>
          <FormField
            label="Slug"
            htmlFor="slug"
            hint="Lowercase letters, numbers and hyphens"
          >
            <Input
              id="slug"
              value={values.slug}
              onChange={(event) => {
                setSlugTouched(true);
                setValues((prev) => ({ ...prev, slug: event.target.value }));
              }}
              required
            />
          </FormField>
        </div>
        <FormField label="Excerpt" htmlFor="excerpt">
          <Input
            id="excerpt"
            value={values.excerpt}
            onChange={(event) =>
              setValues((prev) => ({ ...prev, excerpt: event.target.value }))
            }
          />
        </FormField>
        <FormField
          label="Header image URL (optional)"
          htmlFor="headerImageUrl"
          hint="Leave empty to use the generated cover template"
        >
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
            <Input
              id="headerImageUrl"
              type="url"
              placeholder="https://…"
              value={values.headerImageUrl}
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  headerImageUrl: event.target.value,
                }))
              }
            />
            <ImageUploadButton
              folder="blog"
              onUploaded={(url) =>
                setValues((prev) => ({ ...prev, headerImageUrl: url }))
              }
            />
          </div>
        </FormField>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <FormField label="Status" htmlFor="isPublished">
            <label className="flex items-center gap-2 py-[10px] text-sm text-[var(--color-text-secondary)]">
              <input
                id="isPublished"
                type="checkbox"
                checked={values.isPublished}
                onChange={(event) =>
                  setValues((prev) => ({
                    ...prev,
                    isPublished: event.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[var(--color-brand-garnet)]"
              />
              Published
            </label>
          </FormField>
          <FormField
            label="Schedule publish date (optional)"
            htmlFor="publishedAt"
            hint="Leave empty to publish immediately when Published is checked, or pick a future date/time."
          >
            <Input
              id="publishedAt"
              type="datetime-local"
              value={values.publishedAt}
              onChange={(event) =>
                setValues((prev) => ({
                  ...prev,
                  publishedAt: event.target.value,
                }))
              }
            />
          </FormField>
        </div>
        <LazyReadFields
          summary={values.lazyReadSummary}
          points={values.lazyReadPoints}
          onSummary={(lazyReadSummary) =>
            setValues((previous) => ({ ...previous, lazyReadSummary }))
          }
          onPoints={(lazyReadPoints) =>
            setValues((previous) => ({ ...previous, lazyReadPoints }))
          }
          disabled={isSaving}
        />
        <MonacoField
          label="Content (Markdown)"
          language="markdown"
          value={values.content}
          onChange={(content) => setValues((prev) => ({ ...prev, content }))}
        />
        <ContentLanguages kind="blog" value={languages} disabled={isSaving} />
        <FormError message={error} />
        <div className="flex gap-3">
          <Button type="submit" disabled={isSaving}>
            {isSaving ? 'Saving…' : post ? 'Save changes' : 'Create post'}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push('/admin/blog')}
          >
            Cancel
          </Button>
        </div>
      </form>

      {view !== 'edit' && <FormError message={error} />}
    </div>
  );
}
