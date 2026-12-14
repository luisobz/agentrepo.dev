import { expect, it } from 'vitest';
import { contentAvatarCast } from './avatar-cast';

it('assigns specialists by topic without spending a thematic slot on trending', () => {
  expect(
    contentAvatarCast('blog', 'optimizar-costes-google-cloud-gcp'),
  ).toEqual(['cloud']);
  expect(contentAvatarCast('agent', 'aws-infrastructure')).toEqual(['cloud']);
  expect(contentAvatarCast('blog', 'binance-eip-7702')).toEqual([
    'researcher',
    'guardian',
  ]);
  expect(
    contentAvatarCast(
      'blog',
      'embeddings-busqueda-semantica-resumenes-anonimizados-agentes',
    ),
  ).toEqual(['architect', 'guardian']);
  expect(
    contentAvatarCast('blog', 'modelos-extraccion-system-one-agentes-ia'),
  ).toEqual(['architect', 'developer']);
  expect(
    contentAvatarCast('blog', 'nginx2root-cve-2026-123007-nginx-que-hacer'),
  ).toEqual(['developer', 'guardian']);
  expect(
    contentAvatarCast('blog', 'amigo-invisible-sorteo-sin-registros'),
  ).toEqual(['publisher', 'developer']);
  expect(contentAvatarCast('skill', 'writer')).not.toContain('trending');
});

it('varies blog casts across index and untagged future slugs deterministically', () => {
  expect(contentAvatarCast('blog')).toEqual(['architect', 'publisher']);
  const samples = [
    'guia-nueva-a',
    'guia-nueva-b',
    'guia-nueva-c',
    'guia-nueva-d',
    'guia-nueva-e',
    'guia-nueva-f',
  ].map((slug) => contentAvatarCast('blog', slug).join('+'));
  expect(new Set(samples).size).toBeGreaterThan(2);
  expect(contentAvatarCast('blog', 'guia-nueva-a')).toEqual(
    contentAvatarCast('blog', 'guia-nueva-a'),
  );
  for (const cast of samples) {
    expect(cast).not.toContain('trending');
  }
});
