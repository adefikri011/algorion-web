import { useEffect, useState } from 'react'
import logoUrl from '../assets/logo.webp'
import hmtiUrl from '../assets/img/logo_hmti.png'
import hakrabUrl from '../assets/img/logo_hakrab.png'

export function BrandBadge() {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let frame = 0

    const update = () => {
      frame = 0
      const isScrolled = window.scrollY > 24
      setScrolled((current) => current === isScrolled ? current : isScrolled)
    }

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()

    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      className={`brand-badge${scrolled ? ' is-scrolled' : ''}`}
      role="group"
      aria-label="Logo HMTI, ALGORION IV, dan HAKRAB 2026"
    >
      <div className="brand-badge__logo-row">
        <span className="brand-badge__cell brand-badge__cell--algorion">
          <img src={logoUrl} alt="ALGORION IV" width="1024" height="1024" />
        </span>
        <span className="brand-badge__cell">
          <img src={hmtiUrl} alt="HMTI" width="1024" height="1024" />
        </span>
        <span className="brand-badge__cell brand-badge__cell--hakrab">
          <img src={hakrabUrl} alt="HAKRAB 2026" width="1024" height="1024" />
        </span>
      </div>
      <svg
        className="brand-badge__edge"
        viewBox="0 0 320 96"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M 1.5 65 L 160 94 L 318.5 65"
          fill="none"
          stroke="#F1AF03"
          strokeWidth="3"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </div>
  )
}
