import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { createPortal } from 'react-dom'
import { motion, useScroll, useTransform } from 'motion/react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  ClotheslineGallery,
  type ClotheslineMedia,
} from './ClotheslineGallery'
import './FinishedSection.css'

type PuncakMedia = ClotheslineMedia & { width: number; height: number }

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

function buildRailMedia(media: PuncakMedia[]) {
  const photos = media.filter((item) => item.type === 'photo')
  const videos = media.filter((item) => item.type === 'video')
  const railMedia: PuncakMedia[] = []
  let videoIndex = 0

  photos.forEach((photo, index) => {
    railMedia.push(photo)
    const totalPhotosShown = index + 1
    if (totalPhotosShown % 3 === 0 && videos[videoIndex]) {
      railMedia.push(videos[videoIndex])
      videoIndex += 1
    }
  })
  railMedia.push(...videos.slice(videoIndex))
  return railMedia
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
  const introRef = useRef<HTMLElement>(null)
  const [lightbox, setLightbox] = useState<{
    media: PuncakMedia[]
    index: number
  } | null>(null)
  const { media, loading, error, retry } = usePuncakMedia()
  const railMedia = useMemo(() => buildRailMedia(media), [media])
  const { scrollYProgress: introProgress } = useScroll({
    target: introRef,
    offset: ['start start', 'end start'],
  })
  const titleY = useTransform(introProgress, [0, 1], [0, -72])
  const titleOpacity = useTransform(introProgress, [0, 1], [1, 0.3])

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

      {!loading && !error && railMedia.length > 0 && (
        <ClotheslineGallery
          id="puncak-hakrab"
          title="Puncak HAKRAB, 29 Desember"
          ariaLabel="Dokumentasi Puncak HAKRAB"
          media={railMedia}
          mode="scroll"
          reducedMotion={reducedMotion}
          onVideoSelect={(index) => setLightbox({ media: railMedia, index })}
        />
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
