import type { NextConfig } from 'next'

// STATIC_EXPORT=1 builds a static bundle (out/). Where it is served decides the base path: GitHub
// Pages serves this site from /people-of-vizag, a host on its own domain serves it from the root.
// So the subpath is only the default, and NEXT_PUBLIC_BASE_PATH overrides it — set it to an empty
// string for a root-domain host. Keeping the default means today's host builds exactly as before.
const STATIC = process.env.STATIC_EXPORT === '1'
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? (STATIC ? '/people-of-vizag' : '')

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // The type check runs in scripts/build.sh, where it can be given the heap the city's data needs.
  // Next's own check spawns its own process with a fixed heap and ran out of memory at twenty-odd
  // districts; that failure looked like a type error and hid the real one.
  typescript: { ignoreBuildErrors: true },
  devIndicators: false,
  ...(STATIC ? { output: 'export' as const, basePath: BASE, images: { unoptimized: true } } : {}),
  // Only these two are sent to the browser. The publishable key is safe to ship (row-level
  // security guards the data). SUPABASE_SECRET_KEY is deliberately NOT listed — it must
  // never reach client code.
  env: {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_BASE_PATH: BASE,
  },
  ...(STATIC
    ? {}
    : {
        // Search engines only index production. Every other deployment — dev, previews,
        // local — answers noindex on every response; production keeps the API and /admin out too.
        async headers() {
          const noindex = [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }]
          if (process.env.VERCEL_ENV !== 'production') return [{ source: '/:path*', headers: noindex }]
          return [
            { source: '/api/:path*', headers: noindex },
            { source: '/admin', headers: noindex },
          ]
        },
      }),
}

export default nextConfig
