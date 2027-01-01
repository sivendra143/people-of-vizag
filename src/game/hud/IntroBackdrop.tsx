const base = process.env.NEXT_PUBLIC_BASE_PATH || ''

/**
 * The still is the first thing painted and it stays only until the city itself has drawn: after that
 * the real scene shows through, so the title sits over the city rather than over a photograph of it.
 * The reference does exactly this, and the difference is the first thing a visitor sees.
 */
export function IntroBackdrop({ live = false }: { live?: boolean }) {
  return (
    <div className="intro-backdrop" aria-hidden="true">
      {!live && (
        <picture>
          <source media="(orientation: portrait)" srcSet={`${base}/hero-port.webp`} />
          {/* Decorative still, first paint only: one crop chosen before the fetch. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`${base}/hero-land.webp`} alt="" fetchPriority="high" />
        </picture>
      )}
      <div className="intro-shade" />
    </div>
  )
}
