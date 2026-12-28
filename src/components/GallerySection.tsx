import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
  type MotionStyle,
} from 'motion/react'
import { createPortal } from 'react-dom'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import {
  GALLERY_LIGHTBOX_EVENT,
  type GalleryLightboxPhoto,
  type GalleryLightboxRequest,
} from './galleryLightboxEvent'

type GalleryPhoto = GalleryLightboxPhoto

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function parsePublicGallery(payload: unknown, origin: string): GalleryPhoto[] {
  if (!isRecord(payload) || !Array.isArray(payload.photos)) {
    throw new Error('Daftar foto publik memiliki format yang tidak valid.')
  }

  return payload.photos.flatMap((entry): GalleryPhoto[] => {
    if (!isRecord(entry)) return []

    const { key, alt, width, height } = entry
    if (
      typeof key !== 'string' ||
      !/^gallery\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(key) ||
      typeof alt !== 'string' ||
      alt.trim().length === 0 ||
      typeof width !== 'number' ||
      !Number.isInteger(width) ||
      typeof height !== 'number' ||
      !Number.isInteger(height)
    ) {
      return []
    }

    return [
      {
        src: new URL(`/images/${key}`, origin).toString(),
        alt,
        width,
        height,
      },
    ]
  })
}

const photoDescriptions = [
  'Sekelompok peserta berdiri berfoto di dalam aula.',
  'Peserta berkumpul di aula, beberapa mengangkat tangan.',
  'Sekelompok peserta berfoto di dalam ruangan dekat meja.',
  'Peserta berbaris untuk berfoto di dalam aula.',
  'Sekelompok peserta duduk dan berdiri di dalam aula.',
  'Sekelompok peserta berfoto bersama di luar ruangan.',
  'Peserta berfoto bersama di area luar ruangan beratap.',
  'Sekelompok peserta berfoto di area luar ruangan.',
  'Peserta berdiri berfoto bersama di lapangan.',
  'Sekelompok peserta duduk mengelilingi meja di dalam ruangan.',
  'Peserta berkumpul di sekitar meja panjang.',
  'Sekelompok peserta berpose di meja dalam ruangan.',
  'Peserta berkumpul di sekitar meja dalam ruangan.',
]

const photoDimensions = [
  [3120, 4160],
  [3120, 4160],
  [3120, 4160],
  [3024, 4032],
  [3024, 4032],
  [2340, 4160],
  [2340, 4160],
  [2340, 4160],
  [2340, 4160],
  [1296, 864],
  [1296, 864],
  [1296, 864],
  [960, 1280],
]

const photos: GalleryPhoto[] = photoDescriptions.map((alt, index) => {
  const imageNumber = index + 1
  const small = new URL(`../assets/img/image${imageNumber}-800.webp`, import.meta.url).href
  const large = new URL(`../assets/img/image${imageNumber}-1400.webp`, import.meta.url).href
  const [width, height] = photoDimensions[index]

  return {
    src: small,
    srcSet: `${small} 800w, ${large} 1400w`,
    alt,
    width,
    height,
  }
})

const publicGalleryDefaultUrl = 'https://photos.algorion.me/gallery.json'
const recapAudioSource = '/everything_u_are.mp3'
const indoorPhotos = photos.slice(0, 5)
const outdoorPhotos = photos.slice(5, 9)
const tablePhotos = photos.slice(9)
const indoorPhotoPassCount = 3

function PhotoImage({
  photo,
  className,
  style,
}: {
  photo: GalleryPhoto
  className?: string
  style?: MotionStyle
}) {
  return (
    <motion.img
      className={className}
      src={photo.src}
      srcSet={photo.srcSet}
      sizes="(max-width: 767px) 100vw, 1400px"
      alt={photo.alt}
      width={photo.width}
      height={photo.height}
      loading="eager"
      decoding="async"
      style={{
        ...style,
        aspectRatio:
          photo.width && photo.height
            ? `${photo.width} / ${photo.height}`
            : '3 / 4',
      }}
    />
  )
}

function useImagePreload() {
  const [isReady, setIsReady] = useState(false)
  const [failedCount, setFailedCount] = useState(0)

  useEffect(() => {
    let cancelled = false

    const imagePromises = photos.map(async (photo) => {
      const image = new Image()
      image.sizes = '(max-width: 767px) 100vw, 1400px'
      image.srcset = photo.srcSet ?? ''
      image.src = photo.src

      try {
        await image.decode()
        return null
      } catch (error) {
        console.error(`Gagal memuat foto galeri: ${photo.alt}`, error)
        return error
      }
    })

    void Promise.all(imagePromises).then((results) => {
      if (cancelled) return
      setFailedCount(results.filter((result) => result !== null).length)
      setIsReady(true)
    })

    return () => {
      cancelled = true
    }
  }, [])

  return { isReady, failedCount }
}

function usePublicGalleryPhotos() {
  const [publicPhotos, setPublicPhotos] = useState<GalleryPhoto[]>([])
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    const galleryUrl =
      import.meta.env.VITE_PUBLIC_GALLERY_URL || publicGalleryDefaultUrl
    const controller = new AbortController()
    let isLoading = false
    const loadPhotos = async () => {
      if (isLoading) return
      isLoading = true

      try {
        const endpoint = new URL(galleryUrl)
        if (endpoint.protocol !== 'https:') {
          throw new Error('URL galeri publik harus menggunakan HTTPS.')
        }

        endpoint.searchParams.set('_', String(Date.now()))
        const response = await fetch(endpoint, {
          signal: controller.signal,
          cache: 'no-store',
        })
        if (!response.ok) {
          throw new Error(`Daftar foto publik gagal dimuat: ${response.status}`)
        }

        const payload: unknown = await response.json()
        setPublicPhotos(parsePublicGallery(payload, endpoint.origin))
        setLoadFailed(false)
      } catch (error) {
        if (controller.signal.aborted) return
        console.error('Foto tambahan dari R2 gagal dimuat.', error)
        setLoadFailed(true)
      } finally {
        isLoading = false
      }
    }

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') void loadPhotos()
    }

    void loadPhotos()
    const refreshInterval = window.setInterval(refreshIfVisible, 30_000)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      controller.abort()
      window.clearInterval(refreshInterval)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [])

  return { publicPhotos, loadFailed }
}

function IndoorChapter() {
  const chapterRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: chapterRef,
    offset: ['start start', 'end end'],
  })
  const zoom = useTransform(scrollYProgress, [0, 1], [1, 1.12])
  const [activePhoto, setActivePhoto] = useState(0)

  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    const sequenceIndex = Math.min(
      indoorPhotos.length * indoorPhotoPassCount - 1,
      Math.floor(progress * indoorPhotos.length * indoorPhotoPassCount),
    )
    const nextPhoto = sequenceIndex % indoorPhotos.length
    setActivePhoto((current) => (current === nextPhoto ? current : nextPhoto))
  })

  return (
    <section
      ref={chapterRef}
      className="gallery__chapter gallery__chapter--indoor"
      aria-labelledby="gallery-chapter-indoor"
    >
      <div className="gallery__chapter-sticky">
        <h3 id="gallery-chapter-indoor" className="gallery__chapter-title">
          Satu Ruangan
        </h3>
        <div className="gallery__indoor-frames">
          {indoorPhotos.map((photo, index) => (
            <motion.figure
              key={photo.src}
              className="gallery__indoor-frame"
              aria-hidden={activePhoto !== index}
              style={{ opacity: activePhoto === index ? 1 : 0 }}
            >
              <PhotoImage
                photo={photo}
                className="gallery__indoor-image"
                style={{ scale: zoom, transformOrigin: '50% 70%' }}
              />
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  )
}

function OutdoorStackPhoto({
  progress,
  photo,
  index,
}: {
  progress: MotionValue<number>
  photo: GalleryPhoto
  index: number
}) {
  const start = 0.3 + (index - 1) * 0.22
  const landing = start + 0.15
  const y = useTransform(
    progress,
    [0, start, landing, 1],
    ['82svh', '82svh', '0svh', '0svh'],
  )
  const tilt = index % 2 === 0 ? -4 : 4
  const rotate = useTransform(
    progress,
    [0, start, landing, 1],
    [`${tilt}deg`, `${tilt}deg`, `${-tilt}deg`, `${-tilt}deg`],
  )

  return (
    <motion.figure
      className="gallery__outdoor-card gallery__outdoor-card--stack"
      style={{ y, rotate, zIndex: index + 1 }}
    >
      <PhotoImage photo={photo} className="gallery__outdoor-image" />
    </motion.figure>
  )
}

function OutdoorChapter() {
  const chapterRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: chapterRef,
    offset: ['start start', 'end end'],
  })
  const leadScale = useTransform(scrollYProgress, [0, 0.27], [0.36, 1])
  const leadRotate = useTransform(scrollYProgress, [0, 0.27], [-6, 0])
  const titleY = useTransform(scrollYProgress, [0, 1], [0, -48])

  return (
    <section
      ref={chapterRef}
      className="gallery__chapter gallery__chapter--outdoor"
      aria-labelledby="gallery-chapter-outdoor"
    >
      <div className="gallery__chapter-sticky">
        <motion.h3
          id="gallery-chapter-outdoor"
          className="gallery__chapter-title"
          style={{ y: titleY }}
        >
          Di Luar Ruangan
        </motion.h3>
        <div className="gallery__outdoor-stage">
          <motion.figure
            className="gallery__outdoor-card gallery__outdoor-card--lead"
            style={{ scale: leadScale, rotate: leadRotate, zIndex: 0 }}
          >
            <PhotoImage
              photo={outdoorPhotos[0]}
              className="gallery__outdoor-image"
            />
          </motion.figure>
          {outdoorPhotos.slice(1).map((photo, index) => (
            <OutdoorStackPhoto
              key={photo.src}
              progress={scrollYProgress}
              photo={photo}
              index={index + 1}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function FallingTablePhoto({
  progress,
  photo,
  index,
}: {
  progress: MotionValue<number>
  photo: GalleryPhoto
  index: number
}) {
  const start = index * 0.17
  const landing = start + 0.16
  const tilt = [-6, 5, -3, 7][index]
  const offset = [-7, 6, -3, 8][index]
  const y = useTransform(
    progress,
    [0, start, landing, 1],
    ['-30svh', '-30svh', '0svh', '0svh'],
  )
  const rotate = useTransform(
    progress,
    [0, start, landing, 1],
    [`${tilt + 1}deg`, `${tilt + 1}deg`, `${tilt}deg`, `${tilt}deg`],
  )
  const rotateX = useTransform(
    progress,
    [0, start, landing, 1],
    ['32deg', '32deg', '0deg', '0deg'],
  )

  return (
    <motion.figure
      className={`gallery__table-card gallery__table-card--${index + 1}${index === 3 ? ' gallery__table-card--portrait' : ''}`}
      style={{ x: `${offset}vw`, y, rotate, rotateX, zIndex: index + 1 }}
    >
      <PhotoImage photo={photo} className="gallery__table-image" />
    </motion.figure>
  )
}

function TableChapter() {
  const chapterRef = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({
    target: chapterRef,
    offset: ['start start', 'end end'],
  })

  return (
    <section
      ref={chapterRef}
      className="gallery__chapter gallery__chapter--table"
      aria-labelledby="gallery-chapter-table"
    >
      <div className="gallery__chapter-sticky gallery__table-stage">
        <h3 id="gallery-chapter-table" className="gallery__chapter-title">
          Satu Meja
        </h3>
        {tablePhotos.map((photo, index) => (
          <FallingTablePhoto
            key={photo.src}
            progress={scrollYProgress}
            photo={photo}
            index={index}
          />
        ))}
      </div>
    </section>
  )
}

function StaticChapter({
  title,
  chapterClass,
  chapterId,
  chapterPhotos,
}: {
  title: string
  chapterClass: string
  chapterId: string
  chapterPhotos: GalleryPhoto[]
}) {
  return (
    <section
      className={`gallery__static-chapter ${chapterClass}`}
      aria-labelledby={chapterId}
    >
      <h3 id={chapterId} className="gallery__static-title">
        {title}
      </h3>
      <div className="gallery__static-photos">
        {chapterPhotos.map((photo) => (
          <figure className="gallery__static-photo" key={photo.src}>
            <PhotoImage photo={photo} />
          </figure>
        ))}
      </div>
    </section>
  )
}

function StaticStory() {
  return (
    <div className="gallery__static-story">
      <StaticChapter
        title="Satu Ruangan"
        chapterClass="gallery__static-chapter--indoor"
        chapterId="gallery-static-indoor"
        chapterPhotos={indoorPhotos}
      />
      <StaticChapter
        title="Di Luar Ruangan"
        chapterClass="gallery__static-chapter--outdoor"
        chapterId="gallery-static-outdoor"
        chapterPhotos={outdoorPhotos}
      />
      <StaticChapter
        title="Satu Meja"
        chapterClass="gallery__static-chapter--table"
        chapterId="gallery-static-table"
        chapterPhotos={tablePhotos}
      />
    </div>
  )
}

function AnimatedStory() {
  return (
    <div className="gallery__animated-story">
      <IndoorChapter />
      <OutdoorChapter />
      <TableChapter />
    </div>
  )
}

function GalleryStory() {
  const prefersReducedMotion = usePrefersReducedMotion()
  return prefersReducedMotion ? <StaticStory /> : <AnimatedStory />
}

export function GallerySection() {
  const { isReady, failedCount } = useImagePreload()
  const { publicPhotos, loadFailed: publicPhotosLoadFailed } =
    usePublicGalleryPhotos()
  const allPhotos = [...photos, ...publicPhotos]
  const galleryRef = useRef<HTMLElement>(null)
  const [requestedPhotos, setRequestedPhotos] =
    useState<GalleryPhoto[] | null>(null)
  const activePhotos = requestedPhotos ?? allPhotos
  const allPhotosRef = useRef(activePhotos)
  const audioRef = useRef<HTMLAudioElement>(null)
  const autoPlayAttemptedRef = useRef(false)
  const autoPlayBlockedRef = useRef(false)
  const [musicMessage, setMusicMessage] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const previousRef = useRef<HTMLButtonElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const isOpen = selected !== null

  const closeLightbox = useCallback(() => setSelected(null), [])

  useEffect(() => {
    allPhotosRef.current = activePhotos
  }, [activePhotos])

  const playRecapAudio = useCallback(async () => {
    const audio = audioRef.current
    if (!audio) return

    try {
      await audio.play()
      autoPlayBlockedRef.current = false
      setMusicMessage('')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        autoPlayBlockedRef.current = true
        setMusicMessage('Pemutaran otomatis diblokir. Sentuh bagian foto untuk mulai.')
        return
      }
      if (error instanceof DOMException && error.name === 'AbortError') return

      console.error('Audio rekap tidak dapat diputar.', error)
      setMusicMessage('Lagu tidak dapat diputar. Coba lagi.')
    }
  }, [])

  useEffect(() => {
    const section = galleryRef.current
    if (!section) return

    const onUserGesture = () => {
      const audio = audioRef.current
      const bounds = section.getBoundingClientRect()
      if (
        !audio ||
        !autoPlayBlockedRef.current ||
        !audio.paused ||
        bounds.bottom <= 0 ||
        bounds.top >= window.innerHeight
      ) {
        return
      }

      autoPlayBlockedRef.current = false
      autoPlayAttemptedRef.current = true
      void playRecapAudio()
    }

    const removeUserGestureListeners = () => {
      document.removeEventListener('pointerup', onUserGesture, true)
      document.removeEventListener('touchend', onUserGesture, true)
      document.removeEventListener('keydown', onUserGesture, true)
    }

    document.addEventListener('pointerup', onUserGesture, true)
    document.addEventListener('touchend', onUserGesture, true)
    document.addEventListener('keydown', onUserGesture, true)

    if (typeof IntersectionObserver === 'undefined') {
      autoPlayBlockedRef.current = true
      setMusicMessage('Pemutaran otomatis tidak tersedia. Sentuh bagian foto untuk mulai.')
      return removeUserGestureListeners
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const audio = audioRef.current
        if (!entry || !audio) return

        if (entry.isIntersecting) {
          if (!autoPlayAttemptedRef.current) {
            autoPlayAttemptedRef.current = true
            void playRecapAudio()
          } else if (
            !autoPlayBlockedRef.current &&
            audio.paused &&
            !audio.ended
          ) {
            void playRecapAudio()
          }
        } else {
          if (!audio.paused) audio.pause()
          if (audio.currentTime !== 0) audio.currentTime = 0
        }
      },
      { threshold: 0.01 },
    )

    observer.observe(section)
    return () => {
      observer.disconnect()
      removeUserGestureListeners()
      audioRef.current?.pause()
    }
  }, [playRecapAudio])

  useEffect(() => {
    const openRequestedPhoto = (event: Event) => {
      const request = (event as CustomEvent<GalleryLightboxRequest>).detail
      if (
        !request ||
        !Array.isArray(request.photos) ||
        request.photos.length === 0 ||
        !Number.isInteger(request.index) ||
        request.index < 0 ||
        request.index >= request.photos.length ||
        !(request.opener instanceof HTMLButtonElement)
      ) {
        console.error('Permintaan untuk membuka foto galeri tidak valid.')
        return
      }

      triggerRef.current = request.opener
      setRequestedPhotos(request.photos)
      setSelected(request.index)
    }

    document.addEventListener(GALLERY_LIGHTBOX_EVENT, openRequestedPhoto)
    return () =>
      document.removeEventListener(GALLERY_LIGHTBOX_EVENT, openRequestedPhoto)
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const previousOverflow = document.body.style.overflow
    const opener = triggerRef.current
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeLightbox()
        return
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        setSelected((current) => {
          const photoCount = allPhotosRef.current.length
          return current === null ? null : (current + 1) % photoCount
        })
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        setSelected((current) => {
          const photoCount = allPhotosRef.current.length
          return current === null
            ? null
            : (current - 1 + photoCount) % photoCount
        })
        return
      }
      if (event.key !== 'Tab') return

      const first = closeRef.current
      const last = nextRef.current
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [closeLightbox, isOpen])

  const changePhoto = (direction: -1 | 1) => {
    setSelected((current) =>
      current === null
        ? null
        : (current + direction + activePhotos.length) % activePhotos.length,
    )
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current
    pointerStart.current = null
    if (!start) return

    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY)) return
    changePhoto(deltaX < 0 ? 1 : -1)
  }

  return (
    <section
      ref={galleryRef}
      id="galeri"
      className="gallery"
      aria-labelledby="galeri-title"
    >
      <header className="gallery__head">
        <h2 id="galeri-title" className="section-title">
          Rekap Kami
        </h2>
        {musicMessage && (
          <p className="gallery__audio-status" role="status" aria-live="polite">
            {musicMessage}
          </p>
        )}
      </header>

      <audio
        ref={audioRef}
        src={recapAudioSource}
        preload="none"
        aria-hidden="true"
        tabIndex={-1}
        onPlay={() => setMusicMessage('')}
        onError={() => {
          console.error('Audio rekap gagal dimuat.', audioRef.current?.error)
          setMusicMessage('Lagu rekap gagal dimuat.')
        }}
      />

      <div className="gallery__story-shell" aria-busy={!isReady}>
        <div
          className={`gallery__story-content${isReady ? ' is-ready' : ''}`}
          aria-hidden={!isReady}
        >
          <GalleryStory />
        </div>
        {!isReady && (
          <p className="gallery__loading" role="status">
            Memuat foto rekap...
          </p>
        )}
      </div>

      {failedCount > 0 && (
        <p className="gallery__load-error" role="alert">
          {failedCount} foto tidak berhasil dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      )}

      {publicPhotosLoadFailed && (
        <p className="gallery__load-error" role="alert">
          Foto tambahan dari penyimpanan belum bisa dimuat. Foto galeri yang sudah ada tetap tersedia.
        </p>
      )}

      <div className="gallery__all-photos">
        <button
          ref={triggerRef}
          className="gallery__all-button"
          type="button"
          disabled={!isReady}
          onClick={() => {
            setRequestedPhotos(null)
            setSelected(0)
          }}
          aria-haspopup="dialog"
        >
          Lihat semua foto
        </button>
      </div>

      {selected !== null && (
        createPortal(
          <div
            className="gallery__lightbox"
            role="dialog"
            aria-modal="true"
            aria-labelledby="gallery-lightbox-title"
            onClick={(event) => {
              if (event.target === event.currentTarget) closeLightbox()
            }}
          >
            <h2 id="gallery-lightbox-title" className="gallery__visually-hidden">
              Galeri foto
            </h2>
            <button
              ref={closeRef}
              type="button"
              className="gallery__lightbox-control gallery__close"
              onClick={closeLightbox}
            >
              Tutup
            </button>
            <div
              className="gallery__lightbox-media"
              onPointerDown={(event) => {
                pointerStart.current = { x: event.clientX, y: event.clientY }
              }}
              onPointerUp={onPointerUp}
              onPointerCancel={() => {
                pointerStart.current = null
              }}
            >
              <PhotoImage photo={activePhotos[selected]} />
            </div>
            <div className="gallery__lightbox-controls">
              <button
                ref={previousRef}
                type="button"
                className="gallery__lightbox-control"
                onClick={() => changePhoto(-1)}
              >
                Sebelumnya
              </button>
              <p className="gallery__lightbox-count" aria-live="polite">
                {selected + 1} / {activePhotos.length}
              </p>
              <button
                ref={nextRef}
                type="button"
                className="gallery__lightbox-control"
                onClick={() => changePhoto(1)}
              >
                Berikutnya
              </button>
            </div>
          </div>,
          document.body,
        )
      )}
    </section>
  )
}
