import { ArrowUpRight } from 'lucide-react'
import logoUrl from '../assets/logo.webp'
import hmtiUrl from '../assets/img/logo_hmti.png'
import hakrabUrl from '../assets/img/logo_hakrab.png'
import { instagramUrl, jargonLine, siteConfig } from '../config/site'
import { InstagramIcon } from './icons'

export function ClosingSection() {
  return (
    <section id="penutup" className="closing" aria-labelledby="penutup-title">
      <div className="closing__inner">
        <h2 id="penutup-title" className="closing__title">
          Sampai jumpa di Instagram
        </h2>

        <div className="closing__action">
          <div className="closing__copy">
            <p>
              Ikuti kegiatan ALGORION IV selengkapnya di Instagram.
              <span className="closing__handle">{siteConfig.instagram.handle}</span>
            </p>
          </div>

          <a
            className="closing__ig"
            href={instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Buka Instagram ALGORION ${siteConfig.instagram.handle} di tab baru`}
          >
            <InstagramIcon size={22} strokeWidth={2} />
            <span>Instagram</span>
            <ArrowUpRight size={20} strokeWidth={2.2} aria-hidden="true" />
          </a>
        </div>
      </div>

      <footer className="footer">
        <div
          className="footer__logo-badge"
          role="group"
          aria-label="Logo ALGORION, HMTI, dan HAKRAB 2026"
        >
          <div className="brand-badge__logo-row">
            <span className="brand-badge__cell brand-badge__cell--algorion">
              <img
                src={logoUrl}
                alt="ALGORION IV"
                width="1024"
                height="1024"
                loading="lazy"
                decoding="async"
              />
            </span>
            <span className="brand-badge__cell">
              <img
                src={hmtiUrl}
                alt="HMTI"
                width="1024"
                height="1024"
                loading="lazy"
                decoding="async"
              />
            </span>
            <span className="brand-badge__cell brand-badge__cell--hakrab">
              <img
                src={hakrabUrl}
                alt="HAKRAB 2026"
                width="1024"
                height="1024"
                loading="lazy"
                decoding="async"
              />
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
        <p className="footer__jargon">{jargonLine}</p>
      </footer>
    </section>
  )
}
