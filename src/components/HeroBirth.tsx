import logoUrl from '../assets/logo.webp'
import { jargonLine, jargonParts } from '../config/site'
import { HeroOrbitFallback } from './StaticFallback'

interface HeroBirthProps {
  /** True saat canvas 3D sudah berjalan dan menggantikan ornamen statis. */
  live: boolean
  /** True selama skrip 3D dimuat atau saat fallback statis dipakai. */
  showFallback: boolean
}

export function HeroBirth({ live, showFallback }: HeroBirthProps) {
  return (
    <section id="hero" className="hero" aria-labelledby="hero-title">
      <div className="hero__inner">
        <div className="hero__head">
          <h1 id="hero-title" className="hero__title" aria-label="ALGORION IV">
            <span aria-hidden="true">ALGORION</span>
            <span className="hero__iv" aria-hidden="true">
              IV
            </span>
          </h1>
        </div>

        <div className="hero__stage">
          <div
            className="hero__anchor"
            data-scene-anchor="hero"
            data-scene-radius="0.68"
          >
            {showFallback && <HeroOrbitFallback />}
            <div className={`hero__logo${live ? ' is-live' : ''}`}>
              <img
                src={logoUrl}
                alt="Logo ALGORION IV: segi enam biru dengan lingkaran emas, globe berjaringan, laptop berisi kode, dan laurel"
                width="1024"
                height="1024"
                fetchPriority="high"
                decoding="async"
                draggable="false"
              />
            </div>
          </div>
        </div>

        <div className="hero__copy">
          <p className="hero__desc">
            Kelompok yang berpikir logis, terstruktur, inovatif, dan berorientasi solusi.
            Namanya lahir dari algoritma.
          </p>
        </div>

        <div className="hero__jargon" aria-label={jargonLine}>
          {jargonParts.map((part) => (
            <span key={part} className="hero__jargon-part" aria-hidden="true">
              {part}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}
