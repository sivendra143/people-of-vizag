const base = process.env.NEXT_PUBLIC_BASE_PATH || ''

export function IntroBackdrop() {
  return (
    <div className="intro-backdrop" aria-hidden="true">
      <picture>
        <source media="(orientation: portrait)" srcSet={`${base}/hero-port.webp`} />
        {/* This decorative still is the first thing painted; choose one crop before fetching. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${base}/hero-land.webp`} alt="" fetchPriority="high" />
      </picture>
      <div className="intro-shade" />
    </div>
  )
}
