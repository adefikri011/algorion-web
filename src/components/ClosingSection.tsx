import { ArrowUpRight } from 'lucide-react'
import logoUrl from '../assets/logo.webp'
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
        <div className="footer__brand">
          <img src={logoUrl} alt="" width="36" height="36" loading="lazy" decoding="async" />
          <span>ALGORION IV</span>
        </div>
        <p className="footer__jargon">{jargonLine}</p>
      </footer>
    </section>
  )
}
