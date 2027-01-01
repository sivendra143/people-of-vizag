import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { GoogleAnalytics } from '@next/third-parties/google'
import { ANALYTICS_ON, GA_ID, IS_PRODUCTION, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site'
import './globals.css'
// Phone-width fixes live in their own small file: globals.css is too big to edit in one pass.
import './phone.css'
import { InAppBrowser } from './InAppBrowser'

// Self-hosted and subset, for the same reason as the Telugu face below: next/font/google ships the
// whole latin subset of every weight and style, and this site uses 633 distinct characters. Measured:
// 140,836 bytes across the nine preloaded faces down to 93,352, with every weight and style kept
// exactly as it was. The glyphs the site uses are the union of every string in src, the data files and
// the CSS, plus a margin for punctuation; if a character is ever added that is not in that set it will
// fall back to the next family in the stack, so the subset has to be regenerated when new copy lands.
const display = localFont({
  src: [
    { path: '../../public/fonts/barlow-cond-600.woff2', weight: '600', style: 'normal' },
    { path: '../../public/fonts/barlow-cond-600-italic.woff2', weight: '600', style: 'italic' },
    { path: '../../public/fonts/barlow-cond-700.woff2', weight: '700', style: 'normal' },
    { path: '../../public/fonts/barlow-cond-700-italic.woff2', weight: '700', style: 'italic' },
    { path: '../../public/fonts/barlow-cond-800.woff2', weight: '800', style: 'normal' },
    { path: '../../public/fonts/barlow-cond-800-italic.woff2', weight: '800', style: 'italic' },
  ],
  variable: '--font-display',
  display: 'swap',
  // Not preloaded: three of these six faces are italics the first screen never paints, and a preload
  // puts all six in the critical path of every visit. The browser fetches a face when text uses it.
  preload: false,
})

const body = localFont({
  src: [
    { path: '../../public/fonts/barlow-500.woff2', weight: '500', style: 'normal' },
    { path: '../../public/fonts/barlow-600.woff2', weight: '600', style: 'normal' },
    { path: '../../public/fonts/barlow-700.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-body',
  display: 'swap',
})

// Self-hosted, because next/font/google for this family resolves through a Turbopack-internal module
// (@vercel/turbopack-next/internal/font/google/font) that a clean install does not always carry, and
// the whole build dies on it. The file is the telugu subset Noto Sans Telugu, variable 600-700, taken
// from fonts.gstatic.com and served from our own origin - no build-time fetch, no CDN dependency.
const telugu = localFont({
  src: [{ path: '../../public/fonts/noto-sans-telugu.woff2', weight: '600 700', style: 'normal' }],
  // named --font-kannada until 16 Dec 2026: a misnomer, the face is Telugu. Renamed so nobody hunts a Kannada font.
  variable: '--font-telugu',
  display: 'swap',
  // NOT preloaded. A preload puts this 124 KB face in the critical path of every visit, and it is
  // incompressible, so it was the single largest byte on the wire for a page whose first screen has no
  // Telugu on it. With preload off the browser fetches it when a Telugu glyph is actually painted.
  preload: false,
})

// The build that is actually running, baked into the page at build time. build-id.txt is a
// separate file and the CDN edge can serve the previous one, so it cannot be the authority:
// this meta tag ships inside the same HTML as the assets it describes.
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  other: { build: BUILD_ID },
  applicationName: SITE_NAME,
  // added to the iPhone home screen, the city opens full screen without Safari's bars (Phase 6B)
  appleWebApp: { capable: true, title: 'Vizag', statusBarStyle: 'black-translucent' },
  // every ?invite= / ?connections / preview link is the same page
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: 'en_IN',
  },
  twitter: { card: 'summary_large_image', title: SITE_TITLE, description: SITE_DESCRIPTION },
  // only production is indexed; dev, previews and *.vercel.app say noindex (next.config.ts sends the header too)
  robots: IS_PRODUCTION ? { index: true, follow: true } : { index: false, follow: false, nocache: true },
  formatDetection: { telephone: false, email: false, address: false },
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  inLanguage: 'en-IN',
}

export const viewport: Viewport = {
  themeColor: '#1C1F2B',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable} ${telugu.variable}`}>
      <body>
        {IS_PRODUCTION && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
        <InAppBrowser />
        {children}
        {/* The picture and the claim have to be the same object: a frame sent to someone carries the
            bundle hash it was actually built from, not the hash a message says it was. */}
        <div className="build-stamp" aria-hidden="true">BUILD {BUILD_ID}</div>
        <details className="osm-credit">
          <summary aria-label="Map and asset credits">© OpenStreetMap · Credits</summary>
          <div className="osm-credit-panel">
            {/* A plain button with no handler: Pause.tsx owns the credits sheet's behaviour and closes it
                on a click here, on a tap outside the panel, and on Escape. See CreditSheet in Pause.tsx. */}
            <button type="button" className="osm-credit-close" aria-label="Close credits">CLOSE ×</button>
            <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Map data © OpenStreetMap contributors</a>
            <a href="https://docs.overturemaps.org/attribution/" target="_blank" rel="noreferrer">Far-shore buildings: Overture Maps Foundation, ODbL 1.0 (OSM-derived)</a>
            <a href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/DATA-NOTICE.md`}>Data files: ODbL 1.0 notice</a>
            <span>Textures: Poly Haven (CC0)</span>
            <span>Landmark text: Wikipedia (CC BY-SA, summaries may change)</span>
            <span>Weather: Open-Meteo (CC BY 4.0)</span>
            <span>Building heights estimated where not mapped; every far-shore height is inferred from footprint size, not surveyed</span>
            <span>INS Kursura reference photographs: IM3847 (CC BY-SA 4.0) and Pulkit Sinha (CC BY-SA 2.0), Wikimedia Commons</span>
            <span>
              Jagadamba Junction signage from a 28 January 2024 photograph,{' '}
              <a href="https://commons.wikimedia.org/wiki/File:Jagadamba_Junction_Bus_Stop,_Vizag.jpg" target="_blank" rel="noreferrer">
                Jagadamba Junction Bus Stop, Vizag
              </a>{' '}
              (CC BY 4.0), Wikimedia Commons, photographer credited on the file page
            </span>
          </div>
        </details>
      </body>
      {ANALYTICS_ON && <GoogleAnalytics gaId={GA_ID} />}
    </html>
  )
}
