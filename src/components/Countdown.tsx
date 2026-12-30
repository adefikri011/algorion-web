import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent as ReactAnimationEvent,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import {
  motion,
  useScroll,
  useTransform,
  type MotionValue,
} from 'motion/react'
import type { GalleryLightboxPhoto } from './galleryLightboxEvent'
import {
  ClotheslineGallery,
  type ClotheslineMedia,
} from './ClotheslineGallery'
import { FinishedSection } from './FinishedSection'
import './Countdown.css'

const PUNCAK = new Date('2026-12-29T06:00:00+07:00').getTime()
const AWAL_HARI_PUNCAK = new Date('2026-12-29T00:00:00+07:00').getTime()
const AKHIR_HARI_PUNCAK = new Date('2026-12-30T00:00:00+07:00').getTime()
const AWAL_TERBIT = PUNCAK - 12 * 60 * 60 * 1000
const AWAL_PRA = PUNCAK - 24 * 60 * 60 * 1000
const SATU_HARI = 24 * 60 * 60 * 1000
const praPhotoFiles = import.meta.glob<string>(
  '../assets/img/pra/pra*.{jpg,jpeg,png}',
  { eager: true, query: '?url', import: 'default' },
)
const praPhotoDimensions: Record<string, { width: number; height: number }> = {
  'pra1.jpg': { width: 4032, height: 3024 },
  'pra2.jpeg': { width: 2340, height: 4160 },
  'pra3.jpeg': { width: 2340, height: 4160 },
  'pra4.jpeg': { width: 2340, height: 4160 },
  'pra5.jpeg': { width: 2340, height: 4160 },
}
const formatTanggalPuncak = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  timeZone: 'Asia/Jakarta',
})
const REEL_DIGITS = Array.from({ length: 20 }, (_, index) => index % 10)
const JUMLAH_PARTIKEL = 12

function nomorFotoPra(path: string) {
  const match = path.match(/pra\D*(\d+)/i)
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER
}

const sortedPraPhotos: GalleryLightboxPhoto[] = Object.entries(praPhotoFiles)
  .sort(
    ([pathA], [pathB]) =>
      nomorFotoPra(pathA) - nomorFotoPra(pathB) ||
      pathA.localeCompare(pathB),
  )
  .map(([path, src], index) => {
    const filename = path.split('/').pop() ?? ''
    return {
      src,
      alt: `Foto Pra HAKRAB ${index + 1}`,
      ...(praPhotoDimensions[filename] ?? {}),
    }
  })

function interleavePraPhotos(photos: GalleryLightboxPhoto[]) {
  const midpoint = Math.ceil(photos.length / 2)
  const firstHalf = photos.slice(0, midpoint)
  const secondHalf = photos.slice(midpoint)

  return firstHalf.flatMap((photo, index) => {
    const alternate = secondHalf[index]
    return alternate ? [photo, alternate] : [photo]
  })
}

const praPhotos: ClotheslineMedia[] = interleavePraPhotos(sortedPraPhotos).map(
  (photo, index) => ({
    ...photo,
    id: photo.src,
    type: 'photo',
    alt: `Foto Pra HAKRAB ${index + 1}`,
  }),
)

type FlipDigitProps = {
  value: string
  order: number
  intro: boolean
  animate: boolean
  reducedMotion: boolean
  isSeconds: boolean
}

function FlipDigit({
  value,
  order,
  intro,
  animate,
  reducedMotion,
  isSeconds,
}: FlipDigitProps) {
  const [current, setCurrent] = useState(value)
  const [incoming, setIncoming] = useState(value)
  const [introTarget, setIntroTarget] = useState(value)
  const [introStarted, setIntroStarted] = useState(false)
  const [introFinished, setIntroFinished] = useState(false)
  const [isFlipping, setIsFlipping] = useState(false)
  const currentRef = useRef(value)
  const latestValueRef = useRef(value)
  const introStartedRef = useRef(false)
  const flipTimeoutRef = useRef<number | null>(null)

  const updateImmediately = useCallback((nextValue: string) => {
    if (flipTimeoutRef.current !== null) {
      window.clearTimeout(flipTimeoutRef.current)
      flipTimeoutRef.current = null
    }
    currentRef.current = nextValue
    setCurrent(nextValue)
    setIncoming(nextValue)
    setIsFlipping(false)
  }, [])

  useEffect(
    () => () => {
      if (flipTimeoutRef.current !== null) {
        window.clearTimeout(flipTimeoutRef.current)
      }
    },
    [],
  )

  useEffect(() => {
    latestValueRef.current = value
  }, [value])

  useEffect(() => {
    if (!intro || !animate || reducedMotion || introStartedRef.current) return

    const frame = window.requestAnimationFrame(() => {
      introStartedRef.current = true
      setIntroTarget(latestValueRef.current)
      setIntroStarted(true)
    })

    return () => window.cancelAnimationFrame(frame)
  }, [animate, intro, reducedMotion])

  useEffect(() => {
    if (reducedMotion) {
      const frame = window.requestAnimationFrame(() => {
        updateImmediately(value)
        setIntroFinished(true)
      })
      return () => window.cancelAnimationFrame(frame)
    }

    if (!introStartedRef.current) {
      if (!intro) {
        const frame = window.requestAnimationFrame(() =>
          updateImmediately(value),
        )
        return () => window.cancelAnimationFrame(frame)
      }
      return
    }

    if (!introFinished) {
      return
    }

    if (currentRef.current === value) return

    if (!animate) {
      const frame = window.requestAnimationFrame(() =>
        updateImmediately(value),
      )
      return () => window.cancelAnimationFrame(frame)
    }

    let timeout: number | null = null
    const frame = window.requestAnimationFrame(() => {
      setIncoming(value)
      setIsFlipping(true)
      timeout = window.setTimeout(() => updateImmediately(value), 450)
      flipTimeoutRef.current = timeout
    })

    return () => {
      window.cancelAnimationFrame(frame)
      if (timeout !== null) {
        window.clearTimeout(timeout)
      }
    }
  }, [animate, intro, introFinished, reducedMotion, updateImmediately, value])

  const handleIntroEnd = (event: ReactAnimationEvent<HTMLSpanElement>) => {
    if (event.animationName !== 'countdown-reel-spin') return
    updateImmediately(latestValueRef.current)
    setIntroFinished(true)
  }

  const style: CSSProperties & {
    '--countdown-intro-order': string
    '--countdown-intro-offset': string
  } = {
    '--countdown-intro-order': String(order),
    '--countdown-intro-offset': `-${(10 + Number(introTarget)) * 5}%`,
  }
  const className = [
    'countdown__digit',
    isSeconds && 'countdown__digit--seconds',
    introStarted && !introFinished && 'is-intro',
    !animate && 'is-paused',
    isFlipping && 'is-flipping',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <span className={className} style={style}>
      <span className="countdown__digit-half countdown__digit-half--top">
        <span>{current}</span>
      </span>
      <span className="countdown__digit-half countdown__digit-half--bottom">
        <span>{current}</span>
      </span>
      {introStarted && !introFinished && (
        <span
          className="countdown__reel"
          aria-hidden="true"
        >
          <span
            className="countdown__reel-stack"
            onAnimationEnd={handleIntroEnd}
          >
            {REEL_DIGITS.map((digit, index) => (
              <span className="countdown__reel-value" key={index}>
                {digit}
              </span>
            ))}
          </span>
        </span>
      )}
      {isFlipping && (
        <>
          <span className="countdown__digit-flap countdown__digit-flap--top">
            <span>{current}</span>
          </span>
          <span className="countdown__digit-flap countdown__digit-flap--bottom">
            <span>{incoming}</span>
          </span>
          <span className="countdown__fold-shadow" aria-hidden="true" />
        </>
      )}
      <span className="countdown__digit-fold" aria-hidden="true" />
      <span
        className="countdown__digit-pin countdown__digit-pin--left"
        aria-hidden="true"
      />
      <span
        className="countdown__digit-pin countdown__digit-pin--right"
        aria-hidden="true"
      />
    </span>
  )
}

function ScrollCardUnit({
  progress,
  order,
  reducedMotion,
  children,
}: {
  progress: MotionValue<number>
  order: number
  reducedMotion: boolean
  children: ReactNode
}) {
  const start = 0.18 + order * 0.075
  const rotateX = useTransform(progress, [start, start + 0.22], [78, 0])
  const opacity = useTransform(progress, [start, start + 0.14], [0, 1])

  return (
    <motion.div
      className="countdown__unit-scroll"
      style={reducedMotion ? undefined : { rotateX, opacity }}
    >
      {children}
    </motion.div>
  )
}

type ParallaxLayer = 'stars' | 'horizon' | 'cards'

function setParallaxOffset(
  scene: HTMLDivElement,
  layer: ParallaxLayer,
  x: number,
  y: number,
) {
  scene.style.setProperty(`--${layer}-pointer-x`, `${x}px`)
  scene.style.setProperty(`--${layer}-pointer-y`, `${y}px`)
}

export function Countdown() {
  const [now, setNow] = useState(() => Date.now())
  const [isInView, setIsInView] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )
  const [hasEntered, setHasEntered] = useState(false)
  const [pageVisible, setPageVisible] = useState(
    () =>
      typeof document !== 'undefined' && document.visibilityState === 'visible',
  )
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [particlesVisible, setParticlesVisible] = useState(false)
  const [testZero] = useState(
    () =>
      import.meta.env.DEV &&
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).has('tes-nol'),
  )
  const sectionRef = useRef<HTMLElement>(null)
  const sceneRef = useRef<HTMLDivElement>(null)
  const isInViewRef = useRef(typeof IntersectionObserver === 'undefined')
  const hasCelebratedRef = useRef(false)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'start start'],
  })
  const starsOpacity = useTransform(scrollYProgress, [0, 0.18], [0, 1])
  const starsY = useTransform(scrollYProgress, [0, 1], [12, -8])
  const horizonOpacity = useTransform(scrollYProgress, [0.08, 0.35], [0, 1])
  const horizonY = useTransform(scrollYProgress, [0, 1], [18, -12])
  const sunRiseY = useTransform(scrollYProgress, [0.12, 0.42], [64, 0])
  const cardsY = useTransform(scrollYProgress, [0, 1], [18, -10])

  useEffect(() => {
    if (!isInView || !pageVisible) return

    const update = () => setNow(Date.now())
    update()
    const interval = window.setInterval(update, 1000)
    return () => window.clearInterval(interval)
  }, [isInView, pageVisible])

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    if (typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return
        isInViewRef.current = entry.isIntersecting
        setIsInView(entry.isIntersecting)
        if (entry.isIntersecting && document.visibilityState === 'visible') {
          setHasEntered(true)
          setNow(Date.now())
        }
      },
      { threshold: 0.1 },
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const updatePreference = () => {
      setReducedMotion(mediaQuery.matches)
      if (mediaQuery.matches) setParticlesVisible(false)
    }
    mediaQuery.addEventListener('change', updatePreference)
    return () => mediaQuery.removeEventListener('change', updatePreference)
  }, [])

  useEffect(() => {
    const updateVisibility = () => {
      const visible = document.visibilityState === 'visible'
      setPageVisible(visible)
      if (visible && isInViewRef.current) {
        setHasEntered(true)
        setNow(Date.now())
      }
    }
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  const puncakHariIni = now >= PUNCAK && now < AKHIR_HARI_PUNCAK
  const selesai = now >= AKHIR_HARI_PUNCAK
  const sisa = Math.max(0, PUNCAK - now)
  const displayPeak = (puncakHariIni && !selesai) || testZero
  const displayFinished = selesai && !testZero
  const sunProgress = testZero
    ? 1
    : Math.max(0, Math.min(1, (now - AWAL_TERBIT) / (PUNCAK - AWAL_TERBIT)))
  const animationActive = isInView && pageVisible && !reducedMotion

  const nilai = [
    { label: 'Hari', value: Math.floor(sisa / SATU_HARI), pad: false },
    { label: 'Jam', value: Math.floor((sisa % SATU_HARI) / 3_600_000), pad: true },
    { label: 'Menit', value: Math.floor((sisa % 3_600_000) / 60_000), pad: true },
    { label: 'Detik', value: Math.floor((sisa % 60_000) / 1000), pad: true },
  ].filter(({ label, value }) => label !== 'Hari' || value > 0)

  const angkaWaktu = `${Math.floor(sisa / SATU_HARI)} hari, ${String(Math.floor((sisa % SATU_HARI) / 3_600_000)).padStart(2, '0')} jam, ${String(Math.floor((sisa % 3_600_000) / 60_000)).padStart(2, '0')} menit, ${String(Math.floor((sisa % 60_000) / 1000)).padStart(2, '0')} detik`
  const tanggalPuncak = formatTanggalPuncak.format(PUNCAK)

  useEffect(() => {
    if (!displayPeak || !animationActive || hasCelebratedRef.current) return

    const frame = window.requestAnimationFrame(() => {
      if (hasCelebratedRef.current) return
      hasCelebratedRef.current = true
      setParticlesVisible(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [animationActive, displayPeak])

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!animationActive || reducedMotion || !sceneRef.current) return

    const bounds = event.currentTarget.getBoundingClientRect()
    if (bounds.width === 0 || bounds.height === 0) return

    const x =
      Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)) * 2 -
      1
    const y =
      Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height)) * 2 -
      1
    const scene = sceneRef.current
    setParallaxOffset(scene, 'stars', x * -4, y * -3)
    setParallaxOffset(scene, 'horizon', x * 8, y * 5)
    setParallaxOffset(scene, 'cards', x * 12, y * 8)
  }

  const resetParallax = () => {
    const scene = sceneRef.current
    if (!scene) return

    for (const layer of ['stars', 'horizon', 'cards'] as const) {
      setParallaxOffset(scene, layer, 0, 0)
    }
  }

  const milestonePraComplete = testZero || now >= AWAL_PRA
  const milestonePeakComplete = displayPeak || displayFinished

  return (
    <section
      className={`countdown${animationActive ? '' : ' is-paused'}${displayFinished ? ' countdown--finished' : ''}`}
      aria-labelledby={displayFinished ? 'finished-title' : 'countdown-title'}
      ref={sectionRef}
    >
      {displayFinished ? (
        <FinishedSection />
      ) : (
        <>
      <div
        className={`countdown__peak-wash${displayPeak ? ' is-visible' : ''}`}
        aria-hidden="true"
      />
      <div className="countdown__inner">
        <h2
          id="countdown-title"
          className="countdown__title"
          aria-live="polite"
          aria-atomic="true"
        >
          {displayPeak ? 'Puncak HAKRAB dimulai' : 'Puncak HAKRAB'}
        </h2>

        {!displayPeak && !displayFinished && (
          <p className="countdown__description">
            {now >= AWAL_HARI_PUNCAK
              ? `Hari ini, ${tanggalPuncak} pukul 06.00 WIB`
              : `Besok, ${tanggalPuncak} pukul 06.00 WIB`}
          </p>
        )}

        <div
          className="countdown__scene"
          ref={sceneRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={resetParallax}
          onPointerUp={resetParallax}
          onPointerCancel={resetParallax}
        >
          <div className="countdown__sky">
            <motion.div
              className="countdown__stars-scroll"
              style={
                reducedMotion
                  ? undefined
                  : { opacity: starsOpacity, y: starsY }
              }
            >
              <div className="countdown__stars" aria-hidden="true">
                <svg viewBox="0 0 430 170" preserveAspectRatio="xMidYMid meet">
                  <path
                    className="countdown__orion-lines"
                    d="M92 44L148 69L196 81L244 94L306 62M92 44L112 128L314 126L306 62"
                  />
                  <g className="countdown__orion-stars">
                    <circle cx="92" cy="44" r="2.1" />
                    <circle cx="148" cy="69" r="1.7" />
                    <circle cx="196" cy="81" r="2" />
                    <circle cx="220" cy="87" r="1.8" />
                    <circle cx="244" cy="94" r="1.7" />
                    <circle cx="306" cy="62" r="2.2" />
                    <circle cx="112" cy="128" r="1.9" />
                    <circle cx="314" cy="126" r="2.1" />
                  </g>
                  <g className="countdown__distant-stars">
                    <circle cx="42" cy="88" r="1" />
                    <circle cx="66" cy="134" r="1.2" />
                    <circle cx="126" cy="29" r="0.9" />
                    <circle cx="188" cy="36" r="1" />
                    <circle cx="272" cy="28" r="1.1" />
                    <circle cx="356" cy="52" r="1" />
                    <circle cx="378" cy="104" r="1.1" />
                    <circle cx="350" cy="146" r="0.9" />
                  </g>
                </svg>
              </div>
            </motion.div>
            <motion.div
              className="countdown__horizon-scroll"
              style={
                reducedMotion
                  ? undefined
                  : { opacity: horizonOpacity, y: horizonY }
              }
            >
              <div className="countdown__horizon">
                <motion.div
                  className="countdown__sun-rise"
                  style={reducedMotion ? undefined : { y: sunRiseY }}
                >
                  <div
                    className="countdown__sun"
                    style={{
                      transform: `translate3d(-50%, ${95 * (1 - sunProgress)}%, 0)`,
                    }}
                    aria-hidden="true"
                  />
                </motion.div>
                <svg viewBox="0 0 1440 34" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0 25L120 18L228 24L340 13L462 20L590 11L714 19L832 8L950 20L1082 12L1190 22L1318 14L1440 19V34H0Z" />
                  <path d="M0 14H1440" />
                </svg>
              </div>
            </motion.div>
          </div>

          {!displayFinished && (
            <motion.div
              className="countdown__card-scroll"
              style={reducedMotion ? undefined : { y: cardsY }}
            >
              <div className="countdown__card-layer">
                <div
                  className={`countdown__board${displayPeak ? ' is-complete' : ''}`}
                  aria-hidden="true"
                >
                  <div className="countdown__board-flip">
                    <div className="countdown__board-front">
                    <div className={`countdown__numbers countdown__numbers--${nilai.length}`}>
                    {nilai.map(({ label, value, pad }, unitIndex) => {
                        const displayValue = pad
                          ? String(value).padStart(2, '0')
                          : String(value)

                        return (
                        <ScrollCardUnit
                          key={label}
                          progress={scrollYProgress}
                          order={unitIndex}
                          reducedMotion={reducedMotion}
                        >
                          <div className="countdown__unit">
                            <div className="countdown__digits">
                              {[...displayValue].map((digit, digitIndex) => (
                                <FlipDigit
                                  key={`${label}-${digitIndex}`}
                                  value={digit}
                                  order={unitIndex * 3 + digitIndex}
                                  intro={hasEntered}
                                  animate={animationActive}
                                  reducedMotion={reducedMotion}
                                  isSeconds={label === 'Detik'}
                                />
                              ))}
                            </div>
                            <span className="countdown__label">{label}</span>
                            </div>
                        </ScrollCardUnit>
                        )
                      })}
                    </div>
                    </div>
                    <div className="countdown__board-back">
                    <span>Puncak HAKRAB dimulai</span>
                    </div>
                  </div>
                </div>
                {particlesVisible && (
                  <div
                    className="countdown__particles"
                    onAnimationEnd={(event) => {
                    if (event.target === event.currentTarget) {
                      setParticlesVisible(false)
                    }
                    }}
                  >
                    {Array.from({ length: JUMLAH_PARTIKEL }, (_, index) => (
                    <span className="countdown__particle" key={index} />
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </div>

        {!displayPeak && !displayFinished && (
          <p
            className="sr-only"
            role="timer"
            aria-live="off"
            aria-atomic="true"
          >
            Waktu tersisa: {angkaWaktu}
          </p>
        )}

        <ol className="countdown__timeline" aria-label="Tahapan HAKRAB">
          <li
            className={`countdown__milestone${milestonePraComplete ? ' is-complete' : ''}`}
          >
            {praPhotos.length > 0 ? (
              <a className="countdown__milestone-link" href="#pra-hakrab">
                <span className="countdown__marker" aria-hidden="true">
                  {milestonePraComplete ? '✓' : ''}
                </span>
                <span className="countdown__milestone-label">
                  <time dateTime="2026-12-28">28 Pra HAKRAB, selesai</time>
                </span>
              </a>
            ) : (
              <>
                <span className="countdown__marker" aria-hidden="true">
                  {milestonePraComplete ? '✓' : ''}
                </span>
                <span className="countdown__milestone-label">
                  <time dateTime="2026-12-28">28 Pra HAKRAB, selesai</time>
                </span>
              </>
            )}
          </li>
          <li
            className={`countdown__milestone countdown__milestone--peak${displayPeak ? ' is-current' : ''}${milestonePeakComplete ? ' is-complete' : ''}`}
            aria-current={displayPeak ? 'step' : undefined}
          >
            <span
              className="countdown__marker countdown__marker--peak"
              aria-hidden="true"
            />
            <span className="countdown__milestone-label">
              <time dateTime={new Date(PUNCAK).toISOString()}>
                29 Puncak
              </time>
            </span>
          </li>
        </ol>
      </div>
        </>
      )}
      {praPhotos.length > 0 && (
        <ClotheslineGallery
          id="pra-hakrab"
          title="Pra HAKRAB, 28 Desember"
          ariaLabel="Foto Pra HAKRAB"
          media={praPhotos}
          mode="rail"
          reducedMotion={reducedMotion}
        />
      )}
    </section>
  )
}
