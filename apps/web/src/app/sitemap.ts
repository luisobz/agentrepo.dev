import {
  localizedAlternates,
  localizedBlogAlternates,
} from '../lib/seo/localized-metadata';
import { localizedHref, isLocalizedPage } from '../lib/i18n/routing';
import { LOCALES } from '@agentrepo/ui';
import type { MetadataRoute } from 'next';
import { getPublishedAgents } from '../lib/agents';
import { getPublishedPosts } from '../lib/blog';
import { getPublishedSkills } from '../lib/skills';

const SITE_URL = 'https://agentrepo.dev';

export const dynamic = 'force-dynamic';

function localizeEntries(
  entries: MetadataRoute.Sitemap,
): MetadataRoute.Sitemap {
  return entries.flatMap((entry) => {
    const path = new URL(entry.url).pathname;
    if (!isLocalizedPage(path)) return [entry];
    return LOCALES.map((locale) => ({
      ...entry,
      url: SITE_URL + localizedHref(path, locale),
      alternates: { languages: localizedAlternates(path, locale).languages },
    }));
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/skills`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/agents`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/cli`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${SITE_URL}/blog`, changeFrequency: 'weekly', priority: 0.8 },
    {
      url: `${SITE_URL}/playground`,
      changeFrequency: 'monthly',
      priority: 0.7,
    },
  ];

  try {
    const [skills, agents, posts] = await Promise.all([
      getPublishedSkills(),
      getPublishedAgents(),
      getPublishedPosts(),
    ]);
    const blogEntries: MetadataRoute.Sitemap = posts.flatMap((post) =>
      LOCALES.map((locale) => {
        const slugs = post.localizedSlugs ?? { es: post.slug, en: post.slug };
        const alternates = localizedBlogAlternates(slugs, locale);
        return {
          url: alternates.canonical,
          lastModified: post.updatedAt,
          alternates: { languages: alternates.languages },
        };
      }),
    );

    return [
      ...localizeEntries([
        ...staticEntries,
        ...skills.map((skill) => ({
          url: `${SITE_URL}/skills/${skill.slug}/${skill.version}`,
          lastModified: skill.updatedAt,
        })),
        ...agents.map((agent) => ({
          url: `${SITE_URL}/agents/${agent.slug}`,
          lastModified: agent.updatedAt,
        })),
      ]),
      ...blogEntries,
    ];
  } catch {
    // The API may be unreachable (e.g. build time); static routes still ship.
    return localizeEntries(staticEntries);
  }
}
