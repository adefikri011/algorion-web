import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { motion, useScroll, useTransform } from 'motion/react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import './FinishedSection.css'

type PuncakMedia = {
  id: string
  type: 'photo' | 'video'
  src: string
  poster?: string
  srcSet?: string
  alt: string
  width: number
  height: number
}

const publicPuncakUrl = 'https://photos.algorion.me/puncak.json'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parsePuncakGallery(payload: unknown, origin: string): PuncakMedia[] {
  if (!isRecord(payload) || !Array.isArray(payload.media)) {
    throw new Error('Daftar dokumentasi Puncak memiliki format yang tidak valid.')
  }

  return payload.media.flatMap((entry): PuncakMedia[] => {
    if (!isRecord(entry)) return []
    const { id, type, src, poster, srcSet, alt, width, height } = entry
    if (
      typeof id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(id) ||
      (type !== 'photo' && type !== 'video') ||
      typeof src !== 'string' ||
      typeof alt !== 'string' ||
      typeof width !== 'number' ||
      !Number.isInteger(width) ||
      typeof height !== 'number' ||
      !Number.isInteger(height) ||
      (type === 'video' && typeof poster !== 'string') ||
      (srcSet !== undefined && typeof srcSet !== 'string')
    ) {
      return []
    }

    return [{
      id,
      type,
      src: new URL(src, origin).toString(),
      ...(typeof poster === 'string'
        ? { poster: new URL(poster, origin).toString() }
        : {}),
      ...(typeof srcSet === 'string' ? { srcSet } : {}),
      alt,
      width: Number(width),
      height: Number(height),
    }]
  })
}

function usePuncakMedia() {
  const [media, setMedia] = useState<PuncakMedia[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const requestId = useRef(0)

  const loadMedia = useCallback(async () => {
    const id = requestId.current + 1
    requestId.current = id
    setLoading(true)
    setError(false)

    try {
      const endpoint = new URL(publicPuncakUrl)
      endpoint.searchParams.set('_', String(Date.now()))
      const response = await fetch(endpoint, { cache: 'no-store' })
      if (!response.ok) {
        throw new Error(`Daftar dokumentasi gagal dimuat: ${response.status}`)
      }

      const payload: unknown = await response.json()
      const nextMedia = parsePuncakGallery(payload, endpoint.origin)
      if (requestId.current === id) setMedia(nextMedia)
    } catch (reason) {
      console.error('Dokumentasi Puncak dari R2 gagal dimuat.', reason)
      if (requestId.current === id) setError(true)
    } finally {
      if (requestId.current === id) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => void loadMedia())
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadMedia()
    }, 30_000)
    return () => {
      window.cancelAnimationFrame(frame)
      requestId.current += 1
      window.clearInterval(interval)
    }
  }, [loadMedia])

  return { media, loading, error, retry: loadMedia }
}

function useWideWall() {
  const [wide, setWide] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  )

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)')
    const update = () => setWide(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return wide
}

function RevealPhoto({
  media,
  column,
  onOpen,
}: {
  media: PuncakMedia
  column: number
  onOpen: (media: PuncakMedia, opener: HTMLButtonElement) => void
}) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [visible, setVisible] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    const button = buttonRef.current
    if (!button) return
    if (!('IntersectionObserver' in window) || visible) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        setVisible(true)
        observer.disconnect()
      },
      { threshold: 0.15 },
    )
    observer.observe(button)
    return () => observer.disconnect()
  }, [visible])

  return (
    <figure
      className={`finished__wall-item${visible ? ' is-visible' : ''}`}
      style={{ '--column-delay': `${column * 90}ms` } as CSSProperties}
    >
      <button
        ref={buttonRef}
        className="finished__wall-trigger"
        type="button"
        aria-label={media.type === 'video' ? 'Putar video dokumentasi Puncak HAKRAB' : media.alt}
        aria-haspopup="dialog"
        onClick={(event) => onOpen(media, event.currentTarget)}
      >
        {media.type === 'video' ? (
          <>
            <img
              src={media.poster}
              alt=""
              width={media.width}
              height={media.height}
              loading="lazy"
              decoding="async"
            />
            <span className="finished__play" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M8 5.5v13l10-6.5z" />
              </svg>
            </span>
          </>
        ) : (
          <img
            src={media.src}
            srcSet={media.srcSet}
            sizes="(max-width: 767px) 50vw, (max-width: 1023px) 50vw, 33vw"
            alt={media.alt}
            width={media.width}
            height={media.height}
            loading="lazy"
            decoding="async"
          />
        )}
      </button>
    </figure>
  )
}

function buildWall(media: PuncakMedia[], firstPhoto: PuncakMedia | undefined) {
  const remainingPhotos = media.filter(
    (item) => item.type === 'photo' && item.id !== firstPhoto?.id,
  )
  const videos = media.filter((item) => item.type === 'video')
  const wall: PuncakMedia[] = []
  let videoIndex = 0

  remainingPhotos.forEach((photo, index) => {
    wall.push(photo)
    const totalPhotosShown = index + (firstPhoto ? 2 : 1)
    if (totalPhotosShown % 3 === 0 && videos[videoIndex]) {
      wall.push(videos[videoIndex])
      videoIndex += 1
    }
  })
  wall.push(...videos.slice(videoIndex))
  return wall
}

function PuncakLightbox({
  media,
  initialIndex,
  onClose,
}: {
  media: PuncakMedia[]
  initialIndex: number
  onClose: () => void
}) {
  const [selected, setSelected] = useState(initialIndex)
  const [closing, setClosing] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const previousButton = useRef<HTMLButtonElement>(null)
  const nextButton = useRef<HTMLButtonElement>(null)
  const closeStarted = useRef(false)
  const openingElement = useRef(document.activeElement)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  const current = media[selected]
  const finishClose = useCallback(() => {
    if (closeStarted.current) return
    closeStarted.current = true
    setClosing(true)
    window.setTimeout(onClose, 180)
  }, [onClose])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const opener = openingElement.current
    closeButton.current?.focus()
    document.body.style.overflow = 'hidden'

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        finishClose()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        setSelected((value) => (value + 1) % media.length)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setSelected((value) => (value - 1 + media.length) % media.length)
      } else if (event.key === 'Tab') {
        const first = closeButton.current
        const last = nextButton.current
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      if (opener instanceof HTMLElement) {
        opener.focus()
      }
    }
  }, [finishClose, media.length])

  const step = (direction: -1 | 1) => {
    setSelected((value) => (value + direction + media.length) % media.length)
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = touchStart.current
    touchStart.current = null
    if (!start) return
    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return
    step(deltaX < 0 ? 1 : -1)
  }

  if (!current) return null

  return createPortal(
    <div
      className={`finished__lightbox${closing ? ' is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Dokumentasi Puncak HAKRAB"
      onClick={(event) => {
        if (event.target === event.currentTarget) finishClose()
      }}
    >
      <button
        ref={closeButton}
        className="finished__lightbox-close"
        type="button"
        onClick={finishClose}
      >
        Tutup
      </button>
      <div
        className="finished__lightbox-content"
        onPointerDown={(event) => {
          if (current.type === 'photo') {
            touchStart.current = { x: event.clientX, y: event.clientY }
          }
        }}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          touchStart.current = null
        }}
      >
        {current.type === 'video' ? (
          <video
            key={current.src}
            className="finished__lightbox-video"
            src={current.src}
            poster={current.poster}
            controls
            playsInline
            preload="none"
            width={current.width}
            height={current.height}
            onPlay={() => document.dispatchEvent(new Event('hakrab:pause-yell'))}
          />
        ) : (
          <img
            key={current.src}
            className="finished__lightbox-image"
            src={current.src}
            srcSet={current.srcSet}
            alt={current.alt}
            width={current.width}
            height={current.height}
            decoding="async"
          />
        )}
      </div>
      <div className="finished__lightbox-controls">
        <button
          ref={previousButton}
          className="finished__lightbox-control"
          type="button"
          aria-label="Dokumentasi sebelumnya"
          onClick={() => step(-1)}
        >
          Sebelumnya
        </button>
        <p aria-live="polite">
          {selected + 1} / {media.length}
        </p>
        <button
          ref={nextButton}
          className="finished__lightbox-control"
          type="button"
          aria-label="Dokumentasi berikutnya"
          onClick={() => step(1)}
        >
          Berikutnya
        </button>
      </div>
    </div>,
    document.body,
  )
}

export function FinishedSection() {
  const reducedMotion = usePrefersReducedMotion()
  const wideWall = useWideWall()
  const introRef = useRef<HTMLElement>(null)
  const heroRef = useRef<HTMLElement>(null)
  const [lightbox, setLightbox] = useState<{
    media: PuncakMedia[]
    index: number
  } | null>(null)
  const { media, loading, error, retry } = usePuncakMedia()
  const { scrollYProgress: introProgress } = useScroll({
    target: introRef,
    offset: ['start start', 'end start'],
  })
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start 90%', 'start 35%'],
  })
  const titleY = useTransform(introProgress, [0, 1], [0, -72])
  const titleOpacity = useTransform(introProgress, [0, 1], [1, 0.3])
  const imageScale = useTransform(heroProgress, [0, 1], [1.12, 1])
  const imageClip = useTransform(heroProgress, [0, 1], ['inset(12%)', 'inset(0%)'])
  const firstPhoto = media.find((item) => item.type === 'photo')
  const wall = buildWall(media, firstPhoto)
  const columns = Array.from({ length: wideWall ? 3 : 2 }, () => [] as PuncakMedia[])
  wall.forEach((item, index) => columns[index % columns.length]?.push(item))

  const openMedia = (item: PuncakMedia, opener: HTMLButtonElement) => {
    const inSetIndex = wall.indexOf(item)
    setLightbox({
      media: [firstPhoto, ...wall].filter(
        (photo): photo is PuncakMedia => photo !== undefined,
      ),
      index: inSetIndex + (firstPhoto ? 1 : 0),
    })
    opener.blur()
    opener.focus()
  }

  return (
    <section className="finished" aria-label="Penutup HAKRAB 2026">
      <header className="finished__intro" ref={introRef}>
        <motion.div
          className="finished__title-group"
          style={reducedMotion ? undefined : { y: titleY, opacity: titleOpacity }}
        >
          <h2 id="finished-title" className="finished__title">
            <span className="finished__title-mask">
              <span className="finished__title-line finished__title-line--first">
                HAKRAB 2026
              </span>
            </span>
            <span className="finished__title-mask">
              <span className="finished__title-line finished__title-line--second">
                telah selesai
              </span>
            </span>
          </h2>
          <span className="finished__rule" aria-hidden="true" />
          <p className="finished__date">
            Dokumentasi Puncak HAKRAB, 29 Desember 2026
          </p>
        </motion.div>
      </header>

      {loading && (
        <p className="finished__state" role="status" aria-live="polite">
          Memuat dokumentasi Puncak HAKRAB...
        </p>
      )}
      {error && (
        <div className="finished__state finished__state--error" role="alert">
          <p>Dokumentasi Puncak belum dapat dimuat.</p>
          <button type="button" onClick={() => void retry()}>
            Coba lagi
          </button>
        </div>
      )}
      {!loading && !error && media.length === 0 && (
        <p className="finished__state">Dokumentasi menyusul.</p>
      )}

      {!loading && !error && firstPhoto && (
        <figure className="finished__hero" ref={heroRef}>
          <motion.button
            className="finished__hero-trigger"
            type="button"
            aria-label={firstPhoto.alt}
            aria-haspopup="dialog"
            style={
              reducedMotion
                ? undefined
                : { clipPath: imageClip, scale: imageScale }
            }
            onClick={(event) => openMedia(firstPhoto, event.currentTarget)}
          >
            <img
              src={firstPhoto.src}
              srcSet={firstPhoto.srcSet}
              sizes="(max-width: 1120px) 100vw, 1120px"
              alt={firstPhoto.alt}
              width={firstPhoto.width}
              height={firstPhoto.height}
              fetchPriority="high"
              decoding="async"
            />
          </motion.button>
        </figure>
      )}

      {!loading && !error && wall.length > 0 && (
        <section className="finished__wall" aria-label="Dinding dokumentasi">
          {columns.map((column, columnIndex) => (
            <div className="finished__wall-column" key={columnIndex}>
              {column.map((item) => (
                <RevealPhoto
                  key={item.id}
                  media={item}
                  column={columnIndex}
                  onOpen={(selectedMedia, opener) =>
                    openMedia(selectedMedia, opener)
                  }
                />
              ))}
              </div>
          ))}
        </section>
      )}

      {lightbox && (
        <PuncakLightbox
          media={lightbox.media}
          initialIndex={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </section>
  )
}
