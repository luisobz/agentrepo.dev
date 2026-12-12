import { describe, expect, it } from 'vitest';
import {
  blogPostDisplayDate,
  isBlogPostPublic,
  isBlogPostScheduled,
} from './blog-post';

describe('blog post scheduling helpers', () => {
  const now = new Date('2026-12-12T22:00:00Z');
  const past = new Date('2026-12-12T10:00:00Z');
  const future = new Date('2026-12-14T08:00:00Z');
  const created = new Date('2026-12-10T10:00:00Z');

  it('treats drafts as neither public nor scheduled', () => {
    expect(
      isBlogPostPublic({ isPublished: false, publishedAt: null }, now),
    ).toBe(false);
    expect(
      isBlogPostPublic({ isPublished: false, publishedAt: past }, now),
    ).toBe(false);
    expect(
      isBlogPostScheduled({ isPublished: false, publishedAt: future }, now),
    ).toBe(false);
  });

  it('treats published posts with null or past publishedAt as public', () => {
    expect(
      isBlogPostPublic({ isPublished: true, publishedAt: null }, now),
    ).toBe(true);
    expect(
      isBlogPostPublic({ isPublished: true, publishedAt: past }, now),
    ).toBe(true);
    expect(isBlogPostPublic({ isPublished: true, publishedAt: now }, now)).toBe(
      true,
    );
    expect(
      isBlogPostScheduled({ isPublished: true, publishedAt: past }, now),
    ).toBe(false);
  });

  it('treats published posts with future publishedAt as scheduled and not public', () => {
    expect(
      isBlogPostPublic({ isPublished: true, publishedAt: future }, now),
    ).toBe(false);
    expect(
      isBlogPostScheduled({ isPublished: true, publishedAt: future }, now),
    ).toBe(true);
  });

  it('prefers publishedAt over createdAt for display date', () => {
    expect(
      blogPostDisplayDate({ publishedAt: future, createdAt: created }),
    ).toEqual(future);
    expect(
      blogPostDisplayDate({ publishedAt: null, createdAt: created }),
    ).toEqual(created);
  });
});
