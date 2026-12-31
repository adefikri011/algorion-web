import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import type { PuncakMedia } from '../hooks/usePuncakMedia'
import {
  getWrappedSlides,
  WRAPPED_2026_CONFIG,
  type WrappedSlideConfig,
  type WrappedTransition,
} from '../data/wrapped2026'
import type { RecapMedia } from '../types/media'
import './RecapExperience.css'

type RecapExperienceProps = {
  praPhotos: RecapMedia[]
  puncakMedia: PuncakMedia[]
  puncakLoading: boolean
  puncakError: boolean
  onRetryPuncak: () => void
  onClose: () => void
}

const EASE = [0.16, 1, 0.3, 1] as const
const HOLD_DELAY = 320

function isInteractiveTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    target.closest('button, a, video, [data-wrapped-interactive]') !== null
  )
}

function entranceFor(transition: WrappedTransition) {
  switch (transition) {
    case 'circle':
      return { opacity: 1, clipPath: 'circle(0% at 50% 50%)' }
    case 'ribbon':
      return { opacity: 1, clipPath: 'inset(0 100% 0 0)' }
    case 'blocks':
      return {
        opacity: 1,
        clipPath:
          'polygon(0 0, 0 0, 0 32%, 0 32%, 0 68%, 0 68%, 0 100%, 0 100%)',
      }
    case 'zoom':
      return { opacity: 0.65, scale: 1.24, clipPath: 'inset(12%)' }
  }
}

function settledClipFor(transition: WrappedTransition) {
  switch (transition) {
    case 'circle':
      return 'circle(150% at 50% 50%)'
    case 'ribbon':
      return 'inset(0 0 0 0)'
    case 'blocks':
      return 'polygon(0 0, 100% 0, 100% 32%, 100% 32%, 100% 68%, 100% 68%, 100% 100%, 0 100%)'
    case 'zoom':
      return 'inset(0%)'
  }
}

function exitFor(transition: WrappedTransition) {
  switch (transition) {
    case 'circle':
      return { opacity: 0, clipPath: 'circle(0% at 50% 50%)' }
    case 'ribbon':
      return { opacity: 0, clipPath: 'inset(0 0 0 100%)' }
    case 'blocks':
      return {
        opacity: 0,
        clipPath:
          'polygon(100% 0, 100% 0, 100% 32%, 100% 32%, 100% 68%, 100% 68%, 100% 100%, 100% 100%)',
      }
    case 'zoom':
      return { opacity: 0, scale: 0.82, clipPath: 'inset(18%)' }
  }
}

function HeadlineLine({
  text,
  className,
}: {
  text: string
  className: string
}) {
  return (
    <span className={`wrapped-headline__line ${className}`} aria-hidden="true">
      {Array.from(text).map((character, index) => (
        <span
          className="wrapped-headline__char"
          key={`${character}-${index}`}
          style={{ '--char-index': index } as CSSProperties}
        >
          {character}
        </span>
      ))}
    </span>
  )
}

function Marquee({ text }: { text?: string }) {
  if (!text) return null

  return (
    <div className="wrapped-marquee" aria-hidden="true">
      <div className="wrapped-marquee__track">
        <span>{text}</span>
        <span>{text}</span>
      </div>
    </div>
  )
}

function WrappedPhotoCollage({
  slide,
  praPhotos,
}: {
  slide: WrappedSlideConfig
  praPhotos: RecapMedia[]
}) {
  const photos = praPhotos.slice(0, 5)
  const titleId = `wrapped-${slide.id}-title`

  return (
    <section
      className="wrapped-collage"
      aria-labelledby={titleId}
    >
      <div className="wrapped-collage__photos">
        {photos.map((photo, index) => (
          <figure
            className="wrapped-collage__photo"
            key={photo.id}
            style={{ '--photo-index': index } as CSSProperties}
          >
            <img
              src={photo.src}
              alt={photo.alt}
              width={photo.width}
              height={photo.height}
              loading={index === 0 ? 'eager' : 'lazy'}
              decoding="async"
            />
          </figure>
        ))}
      </div>
      {slide.eyebrow && (
        <p className="wrapped-collage__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      <h2
        className="wrapped-collage__title"
        id={titleId}
        aria-label={slide.lineParts?.join(' ') ?? slide.title}
      >
        {slide.lineParts?.map((part, index) => (
          <HeadlineLine
            className={`wrapped-word wrapped-word--${index === 0 ? 'one' : 'two'}`}
            key={part}
            text={part}
          />
        ))}
      </h2>
      {photos.length === 0 && slide.note && (
        <p className="wrapped-collage__empty wrapped-small" role="status">
          {slide.note}
        </p>
      )}
      <span className="wrapped-collage__sticker" aria-hidden="true" />
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedPuncakVideo({
  slide,
  media,
  loading,
  error,
  onRetry,
  paused,
  onSoundChange,
}: {
  slide: WrappedSlideConfig
  media: PuncakMedia[]
  loading: boolean
  error: boolean
  onRetry: () => void
  paused: boolean
  onSoundChange: (isAudible: boolean) => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const wasPlaying = useRef(false)
  const [videoFailed, setVideoFailed] = useState(false)
  const video = media.find((item) => item.type === 'video')
  const titleId = `wrapped-${slide.id}-title`

  useEffect(() => {
    setVideoFailed(false)
    onSoundChange(false)
    return () => onSoundChange(false)
  }, [onSoundChange, video?.id])

  useEffect(() => {
    const currentVideo = videoRef.current
    if (!currentVideo) return

    if (paused) {
      wasPlaying.current = !currentVideo.paused
      currentVideo.pause()
      return
    }

    if (wasPlaying.current) {
      wasPlaying.current = false
      void currentVideo.play().catch(() => setVideoFailed(true))
    }
  }, [paused, video?.id, loading, error, videoFailed])

  const reportSound = () => {
    const currentVideo = videoRef.current
    onSoundChange(
      Boolean(
        currentVideo &&
          !currentVideo.paused &&
          !currentVideo.muted &&
          currentVideo.volume > 0,
      ),
    )
  }

  const showError = error || videoFailed
  const videoToShow = loading || showError ? undefined : video

  return (
    <section className="wrapped-video" aria-labelledby={titleId}>
      {slide.eyebrow && (
        <p className="wrapped-video__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      <h2 className="wrapped-video__title" id={titleId}>
        {slide.title}
      </h2>
      {videoToShow ? (
        <div className="wrapped-video__mask">
          <video
            ref={videoRef}
            className="wrapped-video__player"
            src={videoToShow.src}
            poster={videoToShow.poster}
            width={videoToShow.width}
            height={videoToShow.height}
            controls
            playsInline
            preload="metadata"
            aria-label={videoToShow.alt}
            onPlay={reportSound}
            onPause={reportSound}
            onEnded={reportSound}
            onVolumeChange={reportSound}
            onError={() => setVideoFailed(true)}
          />
        </div>
      ) : (
        <div
          className="wrapped-media-state wrapped-small"
          role={showError ? 'alert' : 'status'}
        >
          {loading ? slide.loadingLabel : showError ? slide.errorLabel : slide.note}
          {showError && (
            <button
              className="wrapped-media-state__retry"
              type="button"
              data-wrapped-interactive
              onClick={() => {
                if (videoFailed) {
                  setVideoFailed(false)
                } else {
                  onRetry()
                }
              }}
            >
              {slide.retryLabel}
            </button>
          )}
        </div>
      )}
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedPolaroidStack({
  slide,
  media,
  loading,
  error,
  onRetry,
}: {
  slide: WrappedSlideConfig
  media: PuncakMedia[]
  loading: boolean
  error: boolean
  onRetry: () => void
}) {
  const photos = media.filter((item) => item.type === 'photo')
  const [activeIndex, setActiveIndex] = useState(0)
  const pointerStartX = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const titleId = `wrapped-${slide.id}-title`
  const actionLabel = WRAPPED_2026_CONFIG.copy.mediaActionLabel
    .replace('{index}', String(activeIndex + 1))
    .replace('{total}', String(photos.length))

  useEffect(() => {
    setActiveIndex(0)
  }, [photos.length])

  const movePhoto = (delta: -1 | 1) => {
    if (photos.length < 2) return
    setActiveIndex((current) => (current + delta + photos.length) % photos.length)
  }

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    event.stopPropagation()
    movePhoto(event.key === 'ArrowLeft' ? -1 : 1)
  }

  const showError = error
  const hasPhotos = photos.length > 0

  return (
    <section className="wrapped-polaroid" aria-labelledby={titleId}>
      {slide.eyebrow && (
        <p className="wrapped-polaroid__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      <h2 className="wrapped-polaroid__title" id={titleId}>
        {slide.title}
      </h2>
      {loading || showError || !hasPhotos ? (
        <div
          className="wrapped-media-state wrapped-small"
          role={showError ? 'alert' : 'status'}
        >
          {loading ? slide.loadingLabel : showError ? slide.errorLabel : slide.note}
          {showError && (
            <button
              className="wrapped-media-state__retry"
              type="button"
              data-wrapped-interactive
              onClick={onRetry}
            >
              {slide.retryLabel}
            </button>
          )}
        </div>
      ) : (
        <button
          className="wrapped-polaroid__deck"
          type="button"
          data-wrapped-interactive
          aria-label={actionLabel}
          onPointerDown={(event) => {
            pointerStartX.current = event.clientX
            suppressClick.current = false
            event.currentTarget.setPointerCapture(event.pointerId)
          }}
          onPointerUp={(event) => {
            if (pointerStartX.current === null) return
            const deltaX = event.clientX - pointerStartX.current
            pointerStartX.current = null
            if (Math.abs(deltaX) < 40) return
            suppressClick.current = true
            movePhoto(deltaX < 0 ? 1 : -1)
          }}
          onPointerCancel={() => {
            pointerStartX.current = null
          }}
          onClick={() => {
            if (suppressClick.current) {
              suppressClick.current = false
              return
            }
            movePhoto(1)
          }}
          onKeyDown={handleKeyDown}
        >
          {photos.map((photo, index) => {
            const depth = (index - activeIndex + photos.length) % photos.length
            if (depth > 2) return null

            return (
              <span
                className="wrapped-polaroid__card"
                key={photo.id}
                style={{ '--card-depth': depth } as CSSProperties}
                aria-hidden={depth !== 0}
              >
                <img
                  src={photo.src}
                  alt={depth === 0 ? photo.alt : ''}
                  width={photo.width}
                  height={photo.height}
                  loading={depth === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                />
              </span>
            )
          })}
        </button>
      )}
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function ControlIcon({
  name,
}: {
  name: 'pause' | 'play' | 'sound-on' | 'sound-off' | 'close'
}) {
  return (
    <svg
      className="wrapped-control-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'pause' && (
        <>
          <path d="M8 5v14" />
          <path d="M16 5v14" />
        </>
      )}
      {name === 'play' && <path d="m8 5 12 7-12 7z" />}
      {(name === 'sound-on' || name === 'sound-off') && (
        <>
          <path d="M11 5 6 9H3v6h3l5 4z" />
          {name === 'sound-on' ? (
            <>
              <path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <path d="M18.5 5.5a9 9 0 0 1 0 13" />
            </>
          ) : (
            <>
              <path d="m16 9 5 6" />
              <path d="m21 9-5 6" />
            </>
          )}
        </>
      )}
      {name === 'close' && (
        <>
          <path d="m6 6 12 12" />
          <path d="M18 6 6 18" />
        </>
      )}
    </svg>
  )
}

function WrappedSlideContent({
  slide,
  onStart,
  praPhotos,
  puncakMedia,
  puncakLoading,
  puncakError,
  onRetryPuncak,
  paused,
  onPuncakVideoSoundChange,
}: {
  slide: WrappedSlideConfig
  onStart: () => void
  praPhotos: RecapMedia[]
  puncakMedia: PuncakMedia[]
  puncakLoading: boolean
  puncakError: boolean
  onRetryPuncak: () => void
  paused: boolean
  onPuncakVideoSoundChange: (isAudible: boolean) => void
}) {
  if (slide.kind === 'intro') {
    return (
      <section className="wrapped-intro" aria-labelledby="wrapped-title">
        <div className="wrapped-intro__shape-field" aria-hidden="true">
          <span className="wrapped-intro__disc" />
          <span className="wrapped-intro__ribbon" />
          <span className="wrapped-intro__star" />
        </div>
        <div className="wrapped-intro__copy">
          <p className="wrapped-intro__brand wrapped-small">
            <span>{slide.eyebrow}</span>
            <span className="wrapped-intro__year">
              {WRAPPED_2026_CONFIG.copy.year}
            </span>
          </p>
          <h1
            className="wrapped-intro__title"
            id="wrapped-title"
            aria-label={slide.lineParts?.join(' ')}
          >
            {slide.lineParts?.map((part, index) => (
              <HeadlineLine
                className={`wrapped-word wrapped-word--${index === 0 ? 'one' : 'two'}`}
                key={part}
                text={part}
              />
            ))}
          </h1>
          <button
            className="wrapped-action wrapped-intro__start"
            type="button"
            data-wrapped-interactive
            data-wrapped-pause
            onClick={onStart}
          >
            {slide.actionLabel}
          </button>
        </div>
        <p className="wrapped-intro__prompt wrapped-small">
          {slide.prompt}
        </p>
        <Marquee text={slide.marqueeText} />
      </section>
    )
  }

  if (slide.kind === 'stats') {
    return (
      <section className="wrapped-stats" aria-labelledby="wrapped-stats-title">
        <div className="wrapped-stats__shape-field" aria-hidden="true">
          <span className="wrapped-stats__disc" />
          <span className="wrapped-stats__slash" />
          <span className="wrapped-stats__star" />
        </div>
        <p className="wrapped-stats__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
        <h2 className="wrapped-stats__title" id="wrapped-stats-title">
          {slide.title}
        </h2>
        <div
          className="wrapped-stats__slot"
          role="img"
          aria-label={WRAPPED_2026_CONFIG.copy.statsLabel}
        >
          {slide.slotGlyphs?.map((reel, index) => (
            <span className="wrapped-slot-wheel" key={index}>
              <span
                className="wrapped-slot-reel"
                style={{ '--reel-index': index } as CSSProperties}
              >
                {reel.map((glyph, glyphIndex) => (
                  <span key={`${glyph}-${glyphIndex}`}>{glyph}</span>
                ))}
              </span>
            </span>
          ))}
        </div>
        {import.meta.env.DEV && slide.placeholder && (
          <p className="wrapped-stats__placeholder" role="note">
            {slide.placeholder}
          </p>
        )}
        <Marquee text={slide.marqueeText} />
      </section>
    )
  }

  if (slide.kind === 'collage') {
    return <WrappedPhotoCollage slide={slide} praPhotos={praPhotos} />
  }

  if (slide.kind === 'video') {
    return (
      <WrappedPuncakVideo
        slide={slide}
        media={puncakMedia}
        loading={puncakLoading}
        error={puncakError}
        onRetry={onRetryPuncak}
        paused={paused}
        onSoundChange={onPuncakVideoSoundChange}
      />
    )
  }

  if (slide.kind === 'polaroid') {
    return (
      <WrappedPolaroidStack
        slide={slide}
        media={puncakMedia}
        loading={puncakLoading}
        error={puncakError}
        onRetry={onRetryPuncak}
      />
    )
  }

  return (
    <section
      className="wrapped-chapter"
      aria-labelledby="wrapped-chapter-title"
    >
      <div className="wrapped-chapter__shape-field" aria-hidden="true">
        <span className="wrapped-chapter__disc" />
        <span className="wrapped-chapter__ribbon" />
        <span className="wrapped-chapter__star" />
      </div>
      <p className="wrapped-chapter__eyebrow wrapped-small">{slide.eyebrow}</p>
      <h2
        className="wrapped-chapter__title"
        id="wrapped-chapter-title"
        aria-label={slide.lineParts?.join(' ')}
      >
        {slide.lineParts?.map((part, index) => (
          <HeadlineLine
            className={`wrapped-word wrapped-word--${index === 0 ? 'one' : 'two'}`}
            key={part}
            text={part}
          />
        ))}
      </h2>
      <p className="wrapped-chapter__note wrapped-small">
        {slide.note}
      </p>
      <Marquee text={slide.marqueeText} />
    </section>
  )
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
  const slides = useMemo(() => getWrappedSlides(import.meta.env.DEV), [])
  const [activeIndex, setActiveIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const [musicAvailable, setMusicAvailable] = useState(
    Boolean(WRAPPED_2026_CONFIG.musicPath),
  )
  const [muted, setMuted] = useState(true)
  const [puncakVideoSound, setPuncakVideoSound] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const pointerStart = useRef<{
    x: number
    y: number
    pointerId: number
    startedAt: number
    wasPaused: boolean
  } | null>(null)
  const holdTimer = useRef<number | null>(null)
  const holdTriggered = useRef(false)
  const musicStarted = useRef(false)
  const musicPlaying = useRef(false)

  const slide = slides[activeIndex] ?? slides[0]
  useEffect(() => {
    if (document.activeElement instanceof HTMLElement) {
      openerRef.current = document.activeElement
    }

    const root = document.documentElement
    const body = document.body
    const appRoot = document.getElementById('root')
    const previous = {
      htmlOverflow: root.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlOverscroll: root.style.overscrollBehavior,
      appInert: appRoot?.inert ?? false,
      appAriaHidden: appRoot?.getAttribute('aria-hidden') ?? null,
    }
    root.style.overflow = 'hidden'
    root.style.overscrollBehavior = 'none'
    body.style.overflow = 'hidden'
    if (appRoot) {
      appRoot.inert = true
      appRoot.setAttribute('aria-hidden', 'true')
    }
    closeRef.current?.focus()

    return () => {
      root.style.overflow = previous.htmlOverflow
      root.style.overscrollBehavior = previous.htmlOverscroll
      body.style.overflow = previous.bodyOverflow
      if (appRoot) {
        appRoot.inert = previous.appInert
        if (previous.appAriaHidden === null) {
          appRoot.removeAttribute('aria-hidden')
        } else {
          appRoot.setAttribute('aria-hidden', previous.appAriaHidden)
        }
      }
      openerRef.current?.focus()
    }
  }, [])

  const moveSlide = useCallback(
    (delta: -1 | 1) => {
      setActiveIndex((current) =>
        Math.max(0, Math.min(slides.length - 1, current + delta)),
      )
    },
    [slides.length],
  )

  const goToSlide = useCallback(
    (index: number) => {
      setActiveIndex(Math.max(0, Math.min(slides.length - 1, index)))
    },
    [slides.length],
  )

  const startMusic = useCallback(() => {
    musicStarted.current = true
    if (!WRAPPED_2026_CONFIG.musicPath) return
    let audio = audioRef.current
    if (!audio) {
      audio = new Audio(WRAPPED_2026_CONFIG.musicPath)
      audio.loop = true
      audio.volume = puncakVideoSound ? 0.08 : 0.32
      audio.addEventListener(
        'error',
        () => {
          musicPlaying.current = false
          setMusicAvailable(false)
          setMuted(true)
        },
        { once: true },
      )
      audioRef.current = audio
    }
    audio.muted = false
    setMuted(false)
    musicPlaying.current = true
    void audio.play().catch(() => {
      musicPlaying.current = false
      setMusicAvailable(false)
      setMuted(true)
    })
  }, [puncakVideoSound])
  const startFirstSlide = useCallback(() => {
    startMusic()
    moveSlide(1)
  }, [moveSlide, startMusic])

  useEffect(() => {
    if (reducedMotion || paused || interacting || !slide?.durationMs) return
    if (activeIndex === slides.length - 1) return
    const timer = window.setTimeout(
      () => moveSlide(1),
      slide.durationMs,
    )
    return () => window.clearTimeout(timer)
  }, [
    activeIndex,
    interacting,
    moveSlide,
    paused,
    reducedMotion,
    slide,
    slides.length,
  ])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = puncakVideoSound ? 0.08 : 0.32
  }, [puncakVideoSound])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (paused || muted || !musicStarted.current) {
      audio.pause()
      musicPlaying.current = false
      return
    }
    if (!musicPlaying.current) {
      musicPlaying.current = true
      void audio.play().catch(() => {
        musicPlaying.current = false
        setMusicAvailable(false)
        setMuted(true)
      })
    }
  }, [muted, paused])

  useEffect(
    () => () => {
      if (holdTimer.current !== null) {
        window.clearTimeout(holdTimer.current)
      }
      audioRef.current?.pause()
    },
    [],
  )

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      startMusic()
      moveSlide(1)
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveSlide(-1)
      return
    }
    if (event.key === ' ') {
      if (event.target instanceof HTMLButtonElement) return
      event.preventDefault()
      setPaused((value) => !value)
      return
    }
    if (event.key === 'Tab') {
      const focusable = Array.from(
        dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], video[controls], [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0)
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isInteractiveTarget(event.target)) {
      if (
        event.target instanceof Element &&
        event.target.closest('[data-wrapped-pause]')
      ) {
        setInteracting(true)
      }
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) return
    holdTriggered.current = false
    pointerStart.current = {
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
      startedAt: performance.now(),
      wasPaused: paused,
    }
    holdTimer.current = window.setTimeout(() => {
      holdTriggered.current = true
      setPaused(true)
    }, HOLD_DELAY)
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
    setInteracting(false)
    const start = pointerStart.current
    pointerStart.current = null
    if (!start || start.pointerId !== event.pointerId) return
    if (holdTriggered.current) {
      setPaused(start.wasPaused)
      holdTriggered.current = false
      return
    }

    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) > 48 && Math.abs(deltaX) > Math.abs(deltaY)) {
      startMusic()
      moveSlide(deltaX < 0 ? 1 : -1)
      return
    }
    if (
      Math.abs(deltaX) < 12 &&
      Math.abs(deltaY) < 12 &&
      performance.now() - start.startedAt < HOLD_DELAY
    ) {
      startMusic()
      const bounds = event.currentTarget.getBoundingClientRect()
      moveSlide(event.clientX < bounds.left + bounds.width / 2 ? -1 : 1)
    }
  }

  const handlePointerCancel = () => {
    if (holdTimer.current !== null) {
      window.clearTimeout(holdTimer.current)
      holdTimer.current = null
    }
    pointerStart.current = null
    setInteracting(false)
    if (holdTriggered.current) setPaused(false)
    holdTriggered.current = false
  }

  if (!slide) return null

  return createPortal(
    <div
      ref={dialogRef}
      className="wrapped-experience"
      role="dialog"
      aria-modal="true"
      aria-label={WRAPPED_2026_CONFIG.title}
      tabIndex={-1}
      data-paused={paused || interacting}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
    >
      <div
        className={`wrapped-backdrop wrapped-backdrop--${slide.id}`}
        aria-hidden="true"
      >
        <span />
        <span />
        <span />
      </div>
      <div
        className={`wrapped-frame wrapped-frame--${slide.id}`}
        data-reduced-motion={reducedMotion}
      >
        <header className="wrapped-chrome">
          <nav
            className="wrapped-progress"
            aria-label={WRAPPED_2026_CONFIG.copy.progressLabel}
          >
            {slides.map((item, index) => (
              <button
                className="wrapped-progress__segment"
                key={item.id}
                type="button"
                aria-label={WRAPPED_2026_CONFIG.copy.progressSlideLabel
                  .replace('{index}', String(index + 1))
                  .replace('{title}', item.title)}
                aria-current={index === activeIndex ? 'step' : undefined}
                onClick={() => goToSlide(index)}
              >
                <span
                  className="wrapped-progress__fill"
                  data-state={
                    index < activeIndex
                      ? 'passed'
                      : index === activeIndex
                        ? 'current'
                        : 'upcoming'
                  }
                  style={
                    slide.durationMs
                      ? { animationDuration: `${slide.durationMs}ms` }
                      : { animation: 'none', transform: 'scaleX(1)' }
                  }
                />
              </button>
            ))}
          </nav>
          <div className="wrapped-chrome__row">
            <p className="wrapped-chrome__brand">
              {WRAPPED_2026_CONFIG.copy.brand}{' '}
              <span>{WRAPPED_2026_CONFIG.copy.year}</span>
            </p>
            <div className="wrapped-chrome__actions">
              <button
                className="wrapped-chrome__button"
                type="button"
                aria-label={
                  paused
                    ? WRAPPED_2026_CONFIG.copy.resumeAriaLabel
                    : WRAPPED_2026_CONFIG.copy.pauseAriaLabel
                }
                aria-pressed={paused}
                onClick={() => setPaused((value) => !value)}
              >
                <ControlIcon name={paused ? 'play' : 'pause'} />
              </button>
              {musicAvailable && (
                <button
                  className="wrapped-chrome__button"
                  type="button"
                  aria-label={
                    muted
                      ? WRAPPED_2026_CONFIG.copy.unmuteAriaLabel
                      : WRAPPED_2026_CONFIG.copy.muteAriaLabel
                  }
                  aria-pressed={!muted}
                  onClick={() => {
                    if (muted) startMusic()
                    else setMuted(true)
                  }}
                >
                  <ControlIcon name={muted ? 'sound-off' : 'sound-on'} />
                </button>
              )}
              <button
                ref={closeRef}
                className="wrapped-chrome__close"
                type="button"
                aria-label={WRAPPED_2026_CONFIG.copy.closeAriaLabel}
                onClick={onClose}
              >
                <ControlIcon name="close" />
              </button>
            </div>
          </div>
        </header>

        <div className="wrapped-stage" aria-live="polite">
          <AnimatePresence mode="sync" initial={false}>
            <motion.article
              key={slide.id}
              className={`wrapped-slide wrapped-slide--${slide.kind}`}
              initial={reducedMotion ? false : entranceFor(slide.transition)}
              animate={{
                opacity: 1,
                scale: 1,
                clipPath: settledClipFor(slide.transition),
              }}
              exit={
                reducedMotion
                  ? { opacity: 0 }
                  : exitFor(slide.transition)
              }
              transition={{
                duration: reducedMotion ? 0 : 0.62,
                ease: EASE,
              }}
            >
              <WrappedSlideContent
                slide={slide}
                onStart={startFirstSlide}
                praPhotos={praPhotos}
                puncakMedia={puncakMedia}
                puncakLoading={puncakLoading}
                puncakError={puncakError}
                onRetryPuncak={onRetryPuncak}
                paused={paused || interacting}
                onPuncakVideoSoundChange={setPuncakVideoSound}
              />
            </motion.article>
          </AnimatePresence>
        </div>
        <svg
          className="wrapped-grain"
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <filter id="wrapped-noise">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#wrapped-noise)" />
        </svg>
      </div>
    </div>,
    document.body,
  )
}
