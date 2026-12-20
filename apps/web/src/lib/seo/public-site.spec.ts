import { expect, it } from 'vitest';
import { isPublicPage, resolveShareImage, SHARE_IMAGE } from './public-site';
it.each([
  '/skills/private',
  '/skills/private/',
  '/skills/private/new',
  '/skills/private/id',
  '/skills/private/id/edit',
])('excludes private skills from public analytics: %s', (path) =>
  expect(isPublicPage(path)).toBe(false),
);
it.each(['/skills', '/skills/public-example'])(
  'retains public skill analytics: %s',
  (path) => expect(isPublicPage(path)).toBe(true),
);

it('measures versioned public releases while excluding private skills', () =>
  expect(isPublicPage('/skills/writer/1.0.0')).toBe(true));

it('uses valid HTTPS headerImageUrl for share metadata and falls back otherwise', () => {
  expect(
    resolveShareImage(
      'https://agentrepo.dev/images/skills/anti-ai-slop.png',
      'Anti AI Slop',
    ),
  ).toEqual({
    url: 'https://agentrepo.dev/images/skills/anti-ai-slop.png',
    width: 1200,
    height: 675,
    alt: 'Anti AI Slop',
  });
  expect(resolveShareImage('http://insecure.example/a.png')).toEqual(
    SHARE_IMAGE,
  );
  expect(resolveShareImage('https://user:pass@agentrepo.dev/a.png')).toEqual(
    SHARE_IMAGE,
  );
  expect(resolveShareImage(null)).toEqual(SHARE_IMAGE);
});
