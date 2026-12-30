import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, RotateCcw, X } from 'lucide-react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  buildRecapSlides,
  slideMedia,
  type RecapSlide,
} from '../data/recapStory'
import type { RecapMedia } from '../types/media'
import './RecapExperience.css'

type RecapExperienceProps = {
  praPhotos: RecapMedia[]
  puncakMedia: RecapMedia[]
  puncakLoading: boolean
  puncakError: boolean
  onRetryPuncak: () => void
  onClose: () => void
}

type CoverSlideType = Extract<RecapSlide, { kind: 'cover' }>
type ChapterSlideType = Extract<RecapSlide, { kind: 'chapter' }>
type PhotoSlideType = Extract<RecapSlide, { kind: 'photo' }>
type VideoSlideType = Extract<RecapSlide, { kind: 'video' }>
type ClosingSlideType = Extract<RecapSlide, { kind: 'closing' }>

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
const CLOSE_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1]

function riseProps(reducedMotion: boolean, delay = 0, distance = 36) {
  if (reducedMotion) return {}
  return {
    initial: { opacity: 0, y: distance },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.7, delay, ease: EASE },
  }
}

function isInteractiveTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.closest('button, a, video, [data-recap-interactive]') !== null
  )
}

function padNumber(value: number) {
  return String(value).padStart(2, '0')
}

function MediaImage({
  media,
  className,
  eager = false,
  sizes = '100vw',
}: {
  media: RecapMedia
  className: string
  eager?: boolean
  sizes?: string
}) {
  const src = media.type === 'video' ? media.poster : media.src
  if (!src) return null

  return (
    <img
      className={className}
      src={src}
      srcSet={media.type === 'photo' ? media.srcSet : undefined}
      sizes={sizes}
      alt={media.alt}
      width={media.width}
      height={media.height}
      loading={eager ? 'eager' : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      decoding="async"
      draggable={false}
    />
  )
}

function CoverSlide({
  slide,
  reducedMotion,
}: {
  slide: CoverSlideType
  reducedMotion: boolean
}) {
  const lines = ['EVERY', 'JOURNEY', 'HAS A', 'STORY.']

  return (
    <div className="recap-cover">
      <div className="recap-cover__bg" aria-hidden="true">
        <span className="recap-cover__orb" />
        <span className="recap-cover__rings" />
      </div>

      {slide.media && (
        <motion.div
          className="recap-cover__media"
          initial={
            reducedMotion ? false : { opacity: 0, scale: 1.14, y: 42 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.15, ease: EASE }}
        >
          <MediaImage
            media={slide.media}
            className="recap-cover__image"
            eager
            sizes="(max-width: 760px) 88vw, 40vw"
          />
        </motion.div>
      )}

      <div className="recap-cover__content">
        <motion.p
          className="recap-cover__brand"
          {...riseProps(reducedMotion, 0.05, 18)}
        >
          <span>ALGORION</span>
          <b>IV</b>
          <span className="recap-cover__dot" aria-hidden="true" />
          <span>RECAP 2026</span>
        </motion.p>

        <h2 className="recap-cover__title" aria-label="Every journey has a story.">
          {lines.map((line, index) => (
            <span
              key={line}
              className={`recap-cover__line${
                index === 2 ? ' recap-cover__line--outline' : ''
              }${index === 3 ? ' recap-cover__line--accent' : ''}`}
              aria-hidden="true"
            >
              <motion.span
                initial={reducedMotion ? false : { y: '112%' }}
                animate={{ y: '0%' }}
                transition={{
                  duration: 0.85,
                  delay: 0.14 + index * 0.09,
                  ease: EASE,
                }}
              >
                {line}
              </motion.span>
            </span>
          ))}
        </h2>

        <motion.div
          className="recap-cover__foot"
          {...riseProps(reducedMotion, 0.5, 22)}
        >
          <p>2026 was a year to remember.</p>
          <span className="recap-cover__hint">
            Ketuk atau geser untuk mulai
            <ArrowRight size={14} aria-hidden="true" />
          </span>
        </motion.div>
      </div>
    </div>
  )
}

function ChapterSlide({
  slide,
  reducedMotion,
}: {
  slide: ChapterSlideType
  reducedMotion: boolean
}) {
  return (
    <div className={`recap-chapter recap-chapter--${slide.tone}`}>
      {slide.tone === 'peak' && slide.media && (
        <motion.div
          className="recap-chapter__bg"
          initial={reducedMotion ? false : { scale: 1.16, opacity: 0.5 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 1.5, ease: EASE }}
        >
          <MediaImage
            media={slide.media}
            className="recap-chapter__bg-image"
            eager
            sizes="100vw"
          />
        </motion.div>
      )}

      {slide.tone === 'pra' && slide.extras.length > 0 && (
        <div className="recap-chapter__extras" aria-hidden="true">
          {slide.extras.map((media, index) => (
            <motion.figure
              key={media.id}
              className={`recap-chapter__extra recap-chapter__extra--${index + 1}`}
              initial={
                reducedMotion
                  ? false
                  : { opacity: 0, y: 60, rotate: index === 0 ? -10 : 8 }
              }
              animate={{
                opacity: 1,
                y: 0,
                rotate: index === 0 ? -6 : 5,
              }}
              transition={{ duration: 0.85, delay: 0.2 + index * 0.12, ease: EASE }}
            >
              <MediaImage
                media={media}
                className="recap-chapter__extra-image"
                eager
              />
            </motion.figure>
          ))}
        </div>
      )}

      <span className="recap-chapter__ghost" aria-hidden="true">
        {slide.chapter}
      </span>

      <div className="recap-chapter__content">
        <motion.p
          className="recap-chapter__kicker"
          {...riseProps(reducedMotion, 0.1, 20)}
        >
          <span>{slide.chapter}</span>
          {slide.label}
        </motion.p>
        <h2 className="recap-chapter__title">
          <span>
            <motion.span
              className="recap-chapter__title-inner"
              initial={reducedMotion ? false : { y: '110%' }}
              animate={{ y: '0%' }}
              transition={{ duration: 0.9, delay: 0.12, ease: EASE }}
            >
              {slide.title}
            </motion.span>
          </span>
        </h2>
        <motion.p
          className="recap-chapter__copy"
          {...riseProps(reducedMotion, 0.32, 22)}
        >
          {slide.tone === 'pra'
            ? 'Pra HAKRAB · 28 Desember 2026'
            : 'Puncak HAKRAB · 29 Desember 2026'}
        </motion.p>
      </div>
    </div>
  )
}

function PhotoSlide({
  slide,
  reducedMotion,
}: {
  slide: PhotoSlideType
  reducedMotion: boolean
}) {
  const { media, variant } = slide
  const count = `${padNumber(slide.position)} / ${padNumber(slide.total)}`

  if (variant === 'frame') {
    return (
      <div className="recap-photo recap-photo--frame">
        <span className="recap-photo__word" aria-hidden="true">
          HAKRAB
        </span>
        <motion.figure
          className="recap-photo__print"
          initial={
            reducedMotion
              ? false
              : { clipPath: 'inset(0 0 100% 0)', rotate: -7, y: 48 }
          }
          animate={{ clipPath: 'inset(0 0 0% 0)', rotate: -3, y: 0 }}
          transition={{ duration: 0.95, ease: EASE }}
        >
          <MediaImage
            media={media}
            className="recap-photo__img"
            eager
            sizes="(max-width: 760px) 78vw, 44vw"
          />
        </motion.figure>
        <div className="recap-photo__caption">
          <motion.p
            className="recap-photo__kicker"
            {...riseProps(reducedMotion, 0.2, 18)}
          >
            {slide.kicker}
          </motion.p>
          <motion.h2
            className="recap-photo__headline"
            {...riseProps(reducedMotion, 0.28, 44)}
          >
            {slide.headline}
          </motion.h2>
          <span className="recap-photo__count">{count}</span>
        </div>
      </div>
    )
  }

  if (variant === 'split') {
    return (
      <div
        className={`recap-photo recap-photo--split${
          slide.position % 2 === 0 ? ' is-flipped' : ''
        }`}
      >
        <motion.div
          className="recap-photo__split-media"
          initial={reducedMotion ? false : { clipPath: 'inset(0 0 0 100%)' }}
          animate={{ clipPath: 'inset(0 0 0 0%)' }}
          transition={{ duration: 0.9, ease: EASE }}
        >
          <motion.div
            className="recap-photo__split-inner"
            initial={reducedMotion ? false : { scale: 1.16 }}
            animate={{ scale: 1 }}
            transition={{ duration: 1.4, ease: EASE }}
          >
            <MediaImage
              media={media}
              className="recap-photo__img"
              eager
              sizes="(max-width: 760px) 100vw, 62vw"
            />
          </motion.div>
        </motion.div>
        <div className="recap-photo__split-panel">
          <span className="recap-photo__split-index" aria-hidden="true">
            {padNumber(slide.position)}
          </span>
          <motion.p
            className="recap-photo__kicker"
            {...riseProps(reducedMotion, 0.2, 18)}
          >
            {slide.kicker}
          </motion.p>
          <motion.h2
            className="recap-photo__headline"
            {...riseProps(reducedMotion, 0.28, 44)}
          >
            {slide.headline}
          </motion.h2>
          <span className="recap-photo__count">{count}</span>
        </div>
      </div>
    )
  }

  if (variant === 'poster') {
    const words = slide.headline.replace(/\.$/, '').split(' ')
    const mid = Math.ceil(words.length / 2)
    const topLine = words.slice(0, mid).join(' ').toUpperCase()
    const bottomLine =
      words.slice(mid).join(' ').toUpperCase() || slide.kicker.toUpperCase()

    return (
      <div className="recap-photo recap-photo--poster">
        <motion.h2
          className="recap-photo__poster-title recap-photo__poster-title--top"
          initial={reducedMotion ? false : { opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: EASE }}
        >
          {topLine}
        </motion.h2>
        <motion.figure
          className="recap-photo__poster-print"
          initial={
            reducedMotion
              ? false
              : { opacity: 0, scale: 0.88, rotate: 4 }
          }
          animate={{ opacity: 1, scale: 1, rotate: -2 }}
          transition={{ duration: 0.9, delay: 0.08, ease: EASE }}
        >
          <MediaImage
            media={media}
            className="recap-photo__img"
            eager
            sizes="(max-width: 760px) 86vw, 54vw"
          />
        </motion.figure>
        <motion.h2
          className="recap-photo__poster-title recap-photo__poster-title--bottom"
          initial={reducedMotion ? false : { opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.12, ease: EASE }}
        >
          {bottomLine}
        </motion.h2>
        <div className="recap-photo__poster-meta">
          <span>{slide.kicker}</span>
          <span>{count}</span>
        </div>
      </div>
    )
  }

  return (
    <div className="recap-photo recap-photo--hero">
      <motion.div
        className="recap-photo__bg"
        initial={reducedMotion ? false : { scale: 1.14, opacity: 0.55 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1.5, ease: EASE }}
      >
        <MediaImage
          media={media}
          className="recap-photo__img"
          eager
          sizes="100vw"
        />
      </motion.div>
      <div className="recap-photo__shade" aria-hidden="true" />
      <div className="recap-photo__top">
        <p className="recap-photo__kicker">{slide.kicker}</p>
        <span className="recap-photo__count">{count}</span>
      </div>
      <motion.h2
        className="recap-photo__headline recap-photo__headline--hero"
        {...riseProps(reducedMotion, 0.18, 56)}
      >
        {slide.headline}
      </motion.h2>
    </div>
  )
}

function VideoSlide({
  slide,
  reducedMotion,
  onSkip,
  onEnded,
}: {
  slide: VideoSlideType
  reducedMotion: boolean
  onSkip: () => void
  onEnded: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true
    const promise = video.play()
    if (promise) promise.catch(() => undefined)
    return () => {
      video.pause()
    }
  }, [slide.key])

  return (
    <div className="recap-video">
      <video
        ref={videoRef}
        className="recap-video__media"
        src={slide.media.src}
        poster={slide.media.poster}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={onEnded}
      />
      <div className="recap-video__shade" aria-hidden="true" />
      <div className="recap-video__top">
        <span className="recap-video__chip">
          <span className="recap-video__pulse" aria-hidden="true" />
          Video
        </span>
        <div className="recap-video__top-right">
          <span className="recap-photo__count">
            {padNumber(slide.position)} / {padNumber(slide.total)}
          </span>
          <button
            className="recap-video__skip"
            type="button"
            data-recap-interactive
            onClick={onSkip}
          >
            Lewati
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        </div>
      </div>
      <motion.div
        className="recap-video__copy"
        {...riseProps(reducedMotion, 0.15, 30)}
      >
        <p className="recap-photo__kicker">{slide.kicker}</p>
        <h2 className="recap-video__headline">{slide.headline}</h2>
      </motion.div>
    </div>
  )
}

function ClosingSlide({
  slide,
  reducedMotion,
  puncakLoading,
  puncakError,
  onRetryPuncak,
  onClose,
  onRestart,
}: {
  slide: ClosingSlideType
  reducedMotion: boolean
  puncakLoading: boolean
  puncakError: boolean
  onRetryPuncak: () => void
  onClose: () => void
  onRestart: () => void
}) {
  return (
    <div className="recap-closing">
      {slide.media && (
        <motion.figure
          className="recap-closing__media"
          initial={
            reducedMotion ? false : { opacity: 0, scale: 1.12, y: 36 }
          }
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.05, ease: EASE }}
        >
          <MediaImage
            media={slide.media}
            className="recap-closing__image"
            eager
            sizes="(max-width: 760px) 88vw, 40vw"
          />
        </motion.figure>
      )}

      <span className="recap-closing__year" aria-hidden="true">
        2026
      </span>

      <div className="recap-closing__content">
        <motion.p
          className="recap-closing__kicker"
          {...riseProps(reducedMotion, 0.1, 18)}
        >
          One generation · One journey
        </motion.p>
        <motion.h2
          className="recap-closing__title"
          {...riseProps(reducedMotion, 0.18, 44)}
        >
          <span>ALGORION</span>
          <span className="recap-closing__title-outline">IV</span>
        </motion.h2>
        <motion.p
          className="recap-closing__copy"
          {...riseProps(reducedMotion, 0.28, 22)}
        >
          And just like that, a chapter becomes a memory. Countless moments,
          one generation.
        </motion.p>
        <motion.div
          className="recap-closing__actions"
          data-recap-interactive
          {...riseProps(reducedMotion, 0.38, 22)}
        >
          <button
            className="recap-btn recap-btn--primary"
            type="button"
            onClick={onClose}
          >
            Kembali ke halaman utama
          </button>
          <button
            className="recap-btn recap-btn--ghost"
            type="button"
            onClick={onRestart}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Ulangi recap
          </button>
        </motion.div>
        {puncakLoading && (
          <p className="recap-closing__status" role="status">
            Memuat dokumentasi Puncak...
          </p>
        )}
        {puncakError && (
          <button
            className="recap-closing__retry"
            type="button"
            data-recap-interactive
            onClick={onRetryPuncak}
          >
            Muat ulang dokumentasi Puncak
          </button>
        )}
      </div>
    </div>
  )
}

function preloadMedia(media?: RecapMedia) {
  if (!media) return
  const src = media.type === 'video' ? media.poster : media.src
  if (!src) return
  const image = new Image()
  if (media.type === 'photo' && media.srcSet) image.srcset = media.srcSet
  image.src = src
}

export function RecapExperience({
  praPhotos,
  puncakMedia,
  puncakLoading,
  puncakError,
  onRetryPuncak,
  onClose,
}: RecapExperienceProps) {
  const reducedMotion = usePrefersReducedMotion()
  const [chapter, setChapter] = useState(0)
  const [direction, setDirection] = useState(1)
  const [closing, setClosing] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const touchStart = useRef<{
    x: number
    y: number
    pointerId: number
  } | null>(null)

  const slides = useMemo(
    () => buildRecapSlides({ praPhotos, puncakMedia }),
    [praPhotos, puncakMedia],
  )

  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement
    }
    const scrollY = window.scrollY
    const scrollbarWidth =
      window.innerWidth - document.documentElement.clientWidth
    const root = document.documentElement
    const body = document.body
    const previous = {
      htmlOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlOverscroll: root.style.overscrollBehavior,
      bodyPaddingRight: body.style.paddingRight,
      appInert: document.getElementById('root')?.inert ?? false,
      appAriaHidden:
        document.getElementById('root')?.getAttribute('aria-hidden') ?? null,
    }
    const appRoot = document.getElementById('root')

    root.style.overflow = 'hidden'
    root.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`
    if (appRoot) {
      appRoot.inert = true
      appRoot.setAttribute('aria-hidden', 'true')
    }
    closeRef.current?.focus()

    return () => {
      root.style.overflow = previous.htmlOverflow
      root.style.overscrollBehavior = previous.htmlOverscroll
      body.style.overflow = previous.bodyOverflow
      body.style.paddingRight = previous.bodyPaddingRight
      if (appRoot) {
        appRoot.inert = previous.appInert
        if (previous.appAriaHidden === null) {
          appRoot.removeAttribute('aria-hidden')
        } else {
          appRoot.setAttribute('aria-hidden', previous.appAriaHidden)
        }
      }
      if (window.scrollY !== scrollY) {
        window.scrollTo({ top: scrollY, left: 0, behavior: 'instant' })
      }
      openerRef.current?.focus()
    }
  }, [])

  const closeExperience = useCallback(() => {
    if (closing) return
    if (reducedMotion) {
      onClose()
      return
    }
    setClosing(true)
  }, [closing, onClose, reducedMotion])

  const activeChapter = Math.min(chapter, slides.length - 1)

  const moveChapter = useCallback(
    (delta: -1 | 1) => {
      setChapter((current) => {
        const base = Math.min(current, slides.length - 1)
        const next = Math.max(
          0,
          Math.min(slides.length - 1, base + delta),
        )
        if (next !== base) setDirection(delta)
        return next
      })
    },
    [slides.length],
  )

  const goToChapter = useCallback(
    (index: number) => {
      setChapter((current) => {
        if (index === current) return current
        setDirection(index > current ? 1 : -1)
        return Math.max(0, Math.min(slides.length - 1, index))
      })
    },
    [slides.length],
  )

  useEffect(() => {
    preloadMedia(slideMedia(slides[activeChapter + 1]))
    preloadMedia(slideMedia(slides[activeChapter - 1]))
  }, [activeChapter, slides])

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      closeExperience()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      moveChapter(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveChapter(-1)
    } else if (event.key === 'Tab') {
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], video[controls], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0)
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (isInteractiveTarget(event.target)) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    touchStart.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    }
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start || start.pointerId !== event.pointerId) return
    if (isInteractiveTarget(event.target)) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) >= 56 && Math.abs(deltaX) > Math.abs(deltaY)) {
      moveChapter(deltaX < 0 ? 1 : -1)
      return
    }
    if (Math.abs(deltaX) < 12 && Math.abs(deltaY) < 12) {
      const rect = event.currentTarget.getBoundingClientRect()
      if (event.clientX < rect.left + rect.width / 2) moveChapter(-1)
      else moveChapter(1)
    }
  }

  const slide = slides[activeChapter] ?? slides[0]
  if (!slide) return null

  const isLast = activeChapter === slides.length - 1
  const handleVideoEnded = () => {
    if (!isLast) moveChapter(1)
  }

  return createPortal(
    <motion.div
      ref={dialogRef}
      className={`recap-experience recap-experience--${slide.theme}${
        closing ? ' is-closing' : ''
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="ALGORION RECAP 2026"
      onKeyDown={handleKeyDown}
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              scale: 0.97,
              clipPath: 'inset(6% 6% 6% 6% round 30px)',
            }
      }
      animate={{
        opacity: closing ? 0 : 1,
        scale: closing ? 1.03 : 1,
        clipPath: closing
          ? 'inset(4% 4% 4% 4% round 24px)'
          : 'inset(0% 0% 0% 0% round 0px)',
      }}
      transition={{
        duration: reducedMotion ? 0 : closing ? 0.22 : 0.6,
        ease: closing ? CLOSE_EASE : EASE,
      }}
      onAnimationComplete={() => {
        if (closing) onClose()
      }}
    >
      <header className="recap__topbar">
        <span className="recap__brand">
          ALGORION <b>IV</b>
        </span>
        <nav className="recap__progress" aria-label="Posisi recap">
          {slides.map((item, index) => (
            <button
              key={item.key}
              className={`recap__progress-step${
                index <= activeChapter ? ' is-passed' : ''
              }${index === activeChapter ? ' is-current' : ''}`}
              type="button"
              aria-label={`Buka slide ${index + 1} dari ${slides.length}`}
              aria-current={index === activeChapter ? 'step' : undefined}
              onClick={() => goToChapter(index)}
            >
              <span className="recap__progress-bar" aria-hidden="true" />
            </button>
          ))}
        </nav>
        <button
          ref={closeRef}
          className="recap__close"
          type="button"
          aria-label="Tutup ALGORION RECAP"
          onClick={closeExperience}
        >
          <X size={18} aria-hidden="true" />
          <span>Tutup</span>
        </button>
      </header>

      <main
        className="recap__stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touchStart.current = null
        }}
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.article
            key={slide.key}
            className={`recap__slide recap__slide--${slide.kind}`}
            custom={direction}
            aria-label={`Slide ${activeChapter + 1} dari ${slides.length}`}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * 46, scale: 1.02 }
            }
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: direction * -32, scale: 0.985 }
            }
            transition={{ duration: reducedMotion ? 0 : 0.42, ease: EASE }}
          >
            {slide.kind === 'cover' && (
              <CoverSlide slide={slide} reducedMotion={reducedMotion} />
            )}
            {slide.kind === 'chapter' && (
              <ChapterSlide slide={slide} reducedMotion={reducedMotion} />
            )}
            {slide.kind === 'photo' && (
              <PhotoSlide slide={slide} reducedMotion={reducedMotion} />
            )}
            {slide.kind === 'video' && (
              <VideoSlide
                slide={slide}
                reducedMotion={reducedMotion}
                onSkip={() => moveChapter(1)}
                onEnded={handleVideoEnded}
              />
            )}
            {slide.kind === 'closing' && (
              <ClosingSlide
                slide={slide}
                reducedMotion={reducedMotion}
                puncakLoading={puncakLoading}
                puncakError={puncakError}
                onRetryPuncak={onRetryPuncak}
                onClose={closeExperience}
                onRestart={() => {
                  setDirection(-1)
                  setChapter(0)
                }}
              />
            )}
          </motion.article>
        </AnimatePresence>
      </main>

      <footer className="recap__controls">
        <button
          className="recap-btn recap-btn--ghost"
          type="button"
          disabled={activeChapter === 0}
          onClick={() => moveChapter(-1)}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Sebelumnya
        </button>
        {!isLast && (
          <button
            className="recap-btn recap-btn--primary"
            type="button"
            onClick={() => moveChapter(1)}
          >
            Selanjutnya
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </footer>
    </motion.div>,
    document.body,
  )
}
