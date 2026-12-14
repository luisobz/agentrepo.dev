import type { AvatarCharacterId } from '@agentrepo/avatar';

export type ContentCast =
  | readonly [AvatarCharacterId]
  | readonly [AvatarCharacterId, AvatarCharacterId];

const BLOG_FALLBACK_CASTS: readonly ContentCast[] = [
  ['architect'],
  ['developer'],
  ['publisher'],
  ['researcher'],
  ['architect', 'developer'],
  ['developer', 'publisher'],
];

function stableSlugIndex(slug: string, length: number): number {
  let hash = 0;
  for (let index = 0; index < slug.length; index += 1) {
    hash = (hash * 31 + slug.charCodeAt(index)) >>> 0;
  }
  return hash % length;
}

export function contentAvatarCast(
  kind: 'skill' | 'agent' | 'blog',
  slug = '',
): ContentCast {
  const normalized = slug.toLowerCase();

  if (/terraform|ansible/.test(normalized)) return ['cloud', 'developer'];
  if (
    /gcp|google-cloud|aws|azure|infraestructura|infrastructure|cloud|kubernetes|docker|devops/.test(
      normalized,
    )
  )
    return ['cloud'];
  if (/sprites/.test(normalized)) return ['developer', 'publisher'];
  if (/binance|eip-7702/.test(normalized)) return ['researcher', 'guardian'];
  if (/obliterated|red-team/.test(normalized)) return ['architect', 'guardian'];
  if (
    /embeddings|semantica|semantic|anonimiz|privacidad|privacy/.test(
      normalized,
    ) &&
    /hipotesis|hypothesis/.test(normalized)
  )
    return ['researcher', 'guardian'];
  if (
    /embeddings|semantica|semantic|anonimiz/.test(normalized) &&
    /anonimiz|privacidad|privacy/.test(normalized)
  )
    return ['architect', 'guardian'];
  if (
    /embeddings|semantica|semantic|extraccion|extraction|system-one|agentes|agents|llm|rag|prompt|modelos|models|vector/.test(
      normalized,
    )
  )
    return ['architect', 'developer'];
  if (
    /nodejs|brotli|php|nginx|cve-|server-status|linux-agent|deuda-tecnica|technical-debt|parchear|patching|security|seguridad/.test(
      normalized,
    )
  )
    return ['developer', 'guardian'];
  if (/hipotesis|hypothesis|research|investigacion|benchmark/.test(normalized))
    return ['researcher'];
  if (
    /amigo-invisible|secret-santa|sorteo|tool|herramienta/.test(normalized)
  )
    return ['publisher', 'developer'];
  if (/writer|linkedin|telegram-design/.test(normalized)) return ['publisher'];

  if (kind === 'agent') return ['developer', 'guardian'];
  if (kind === 'blog') {
    if (!normalized) return ['architect', 'publisher'];
    return BLOG_FALLBACK_CASTS[
      stableSlugIndex(normalized, BLOG_FALLBACK_CASTS.length)
    ];
  }
  return ['developer'];
}
