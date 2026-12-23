export const dynamic = 'force-static'
import type { MetadataRoute } from 'next'
import { IS_PRODUCTION, SITE_URL } from '@/lib/site'

// The city is one page, and /people/ is the daily story page beside it (a static file in public/).
export default function sitemap(): MetadataRoute.Sitemap {
  if (!IS_PRODUCTION) return []
  return [
    { url: SITE_URL, changeFrequency: 'daily', priority: 1 },
    { url: `${SITE_URL}/people/`, changeFrequency: 'daily', priority: 0.8 },
  ]
}
