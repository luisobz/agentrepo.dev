export function PublishedBadge({
  isPublished,
  publishedAt,
}: {
  isPublished: boolean;
  publishedAt?: Date | null;
}) {
  const isScheduled =
    isPublished && publishedAt != null && publishedAt.getTime() > Date.now();

  const label =
    isScheduled && publishedAt
      ? `Scheduled (${publishedAt.toLocaleString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })})`
      : isPublished
        ? 'Published'
        : 'Draft';

  const tone = isScheduled
    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
    : isPublished
      ? 'bg-[var(--color-brand-garnet-ghost)] text-[var(--color-brand-garnet)]'
      : 'bg-[var(--color-bg-surface)] text-[var(--color-text-muted)]';

  return (
    <span
      title={isScheduled ? publishedAt?.toLocaleString() : undefined}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}
    >
      {label}
    </span>
  );
}
