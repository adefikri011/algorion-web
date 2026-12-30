import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import {
  motion,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from 'motion/react'
import {
  GALLERY_LIGHTBOX_EVENT,
  type GalleryLightboxPhoto,
  type GalleryLightboxRequest,
} from './galleryLightboxEvent'
import './ClotheslineGallery.css'

export type ClotheslineMedia = {
  id: string
  type: 'photo' | 'video'
  src: string
  poster?: string
  srcSet?: string
  alt: string
  width?: number
  height?: number
}

type ClotheslineGalleryProps = {
  id: string
  title: string
  ariaLabel: string
  media: ClotheslineMedia[]
  mode: 'rail' | 'scroll'
  reducedMotion: boolean
  onVideoSelect?: (index: number) => void
}

function ClotheslineFrame({
  media,
  index,
  progress,
  velocity,
  scrollMode,
  reducedMotion,
  style,
  onPhotoSelect,
  onVideoSelect,
  onFocus,
}: {
  media: ClotheslineMedia[]
  index: number
  progress: MotionValue<number>
  velocity: MotionValue<number>
  scrollMode: boolean
  reducedMotion: boolean
  style: CSSProperties
  onPhotoSelect: (item: ClotheslineMedia, opener: HTMLButtonElement) => void
  onVideoSelect?: (index: number) => void
  onFocus: (element: HTMLButtonElement) => void
}) {
  const item = media[index]
  const direction = index === 0 ? 0 : index % 2 === 0 ? 1 : -1
  const railRotation = useTransform(
    progress,
    [0, 0.5, 1],
    [direction * 2, direction * 3, direction * 2],
  )
  const swing = useTransform(
    velocity,
    (value) => Math.max(-3, Math.min(3, value * 8 * direction)),
  )
  const verticalOffset = useTransform(
    progress,
    [0, 1],
    [direction * 24, direction * -24],
  )

  if (!item) return null

  const transformStyle =
    scrollMode && !reducedMotion
      ? { rotate: swing, y: verticalOffset }
      : { rotate: reducedMotion ? `${direction * 2}deg` : railRotation }

  return (
    <motion.button
      className="clothesline__frame"
      type="button"
      aria-label={
        item.type === 'video' ? `Putar video: ${item.alt}` : item.alt
      }
      aria-haspopup="dialog"
      style={{ ...style, ...transformStyle }}
      onFocus={(event) => onFocus(event.currentTarget)}
      onClick={(event) => {
        if (item.type === 'video') {
          onVideoSelect?.(index)
        } else {
          onPhotoSelect(item, event.currentTarget)
        }
      }}
    >
      <span className="clothesline__clip" aria-hidden="true" />
      <span className="clothesline__print">
        <img
          src={item.type === 'video' ? item.poster : item.src}
          srcSet={item.type === 'photo' ? item.srcSet : undefined}
          alt=""
          width={item.width}
          height={item.height}
          loading={scrollMode && index === 0 ? 'eager' : 'lazy'}
          fetchPriority={
            scrollMode && index === 0 ? 'high' : undefined
          }
          decoding="async"
          draggable={false}
        />
        {item.type === 'video' && (
          <span className="clothesline__play" aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M8 5.5v13l10-6.5z" />
            </svg>
          </span>
        )}
      </span>
    </motion.button>
  )
}

export function ClotheslineGallery({
  id,
  title,
  ariaLabel,
  media,
  mode,
  reducedMotion,
  onVideoSelect,
}: ClotheslineGalleryProps) {
  const sectionRef = useRef<HTMLElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const printsRef = useRef<HTMLDivElement>(null)
  const pointerDragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    startScrollLeft: number
    moved: boolean
  } | null>(null)
  const scrollSwipeRef = useRef<{ x: number; y: number } | null>(null)
  const suppressClickRef = useRef(false)
  const [arrowState, setArrowState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
  })
  const [scrollDistance, setScrollDistance] = useState(0)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [railProgress, setRailProgress] = useState(0)
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset:
      mode === 'scroll'
        ? ['start start', 'end end']
        : ['start end', 'end start'],
  })
  const springProgress = useSpring(scrollYProgress, {
    stiffness: 190,
    damping: 32,
    mass: 0.32,
  })
  const scrollVelocity = useVelocity(springProgress)
  const progress = mode === 'scroll' ? springProgress : scrollYProgress
  const trackX = useTransform(springProgress, (value) => -scrollDistance * value)
  const ropeX = useTransform(
    springProgress,
    (value) => -scrollDistance * 0.85 * value,
  )
  const titleX = useTransform(
    springProgress,
    (value) => -Math.min(96, scrollDistance * 0.16) * value,
  )
  const progressIndex = useTransform(
    springProgress,
    [0, 1],
    [0, Math.max(0, media.length - 1)],
  )
  const isScrollMode = mode === 'scroll'
  const isPinned = isScrollMode && !reducedMotion

  const updateArrowState = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const maxScroll = viewport.scrollWidth - viewport.clientWidth
    const next = {
      canScrollLeft: viewport.scrollLeft > 1,
      canScrollRight: viewport.scrollLeft < maxScroll - 1,
    }

    setArrowState((current) =>
      current.canScrollLeft === next.canScrollLeft &&
      current.canScrollRight === next.canScrollRight
        ? current
        : next,
    )
  }, [])

  const updateRope = useCallback(() => {
    const prints = printsRef.current
    const rope = prints?.querySelector<SVGSVGElement>('.clothesline__rope')
    if (!prints || !rope) return

    const printsBounds = prints.getBoundingClientRect()
    const ropeHeight = rope.getBoundingClientRect().height
    if (!printsBounds.width || !ropeHeight) return

    for (const frame of prints.querySelectorAll<HTMLButtonElement>(
      '.clothesline__frame',
    )) {
      const bounds = frame.getBoundingClientRect()
      const center = bounds.left + bounds.width / 2 - printsBounds.left
      const frameProgress = Math.max(
        0,
        Math.min(1, center / printsBounds.width),
      )
      const ropeY =
        ((20 + 216 * frameProgress * (1 - frameProgress)) / 100) * ropeHeight
      frame.style.setProperty('--clothesline-rope-y', `${ropeY}px`)
    }
  }, [])

  const measureScrollDistance = useCallback(() => {
    if (!isScrollMode) return
    const viewport = viewportRef.current
    const prints = printsRef.current
    if (!viewport || !prints) return

    const nextDistance = Math.max(0, Math.ceil(prints.scrollWidth - viewport.clientWidth))
    setScrollDistance((current) =>
      current === nextDistance ? current : nextDistance,
    )
  }, [isScrollMode])

  const updateReducedProgress = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport || media.length === 0) return

    const maxScroll = Math.max(1, viewport.scrollWidth - viewport.clientWidth)
    const nextProgress = Math.min(1, Math.max(0, viewport.scrollLeft / maxScroll))
    const center = viewport.scrollLeft + viewport.clientWidth / 2
    let nearestIndex = 0
    let nearestDistance = Number.POSITIVE_INFINITY

    printsRef.current
      ?.querySelectorAll<HTMLButtonElement>('.clothesline__frame')
      .forEach((frame, index) => {
        const frameCenter = frame.offsetLeft + frame.offsetWidth / 2
        const distance = Math.abs(frameCenter - center)
        if (distance < nearestDistance) {
          nearestDistance = distance
          nearestIndex = index
        }
      })

    setRailProgress(nextProgress)
    setCurrentIndex(nearestIndex)
  }, [media.length])

  const updateLayout = useCallback(() => {
    updateArrowState()
    updateRope()
    measureScrollDistance()
    if (isScrollMode && reducedMotion) updateReducedProgress()
  }, [
    isScrollMode,
    measureScrollDistance,
    reducedMotion,
    updateArrowState,
    updateReducedProgress,
    updateRope,
  ])

  useEffect(() => {
    const viewport = viewportRef.current
    const prints = printsRef.current
    if (!viewport || !prints) return

    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(updateLayout)
    observer?.observe(viewport)
    observer?.observe(prints)

    const images = Array.from(prints.querySelectorAll('img'))
    images.forEach((image) => {
      image.addEventListener('load', updateLayout)
      observer?.observe(image)
    })

    viewport.addEventListener('scroll', updateLayout, { passive: true })
    window.addEventListener('resize', updateLayout)
    updateLayout()

    return () => {
      observer?.disconnect()
      images.forEach((image) => image.removeEventListener('load', updateLayout))
      viewport.removeEventListener('scroll', updateLayout)
      window.removeEventListener('resize', updateLayout)
    }
  }, [updateLayout, media])

  useMotionValueEvent(progressIndex, 'change', (value) => {
    if (!isPinned) return
    const nextIndex = Math.max(
      0,
      Math.min(media.length - 1, Math.round(value)),
    )
    setCurrentIndex((current) => (current === nextIndex ? current : nextIndex))
    setRailProgress(media.length > 1 ? nextIndex / (media.length - 1) : 0)
  })

  useEffect(() => {
    if (mode !== 'rail') return

    const onPointerMove = (event: PointerEvent) => {
      const drag = pointerDragRef.current
      const viewport = viewportRef.current
      if (!drag || !viewport || event.pointerId !== drag.pointerId) return

      const deltaX = event.clientX - drag.startX
      if (!drag.moved && Math.abs(deltaX) < 5) return

      drag.moved = true
      viewport.classList.add('is-dragging')
      viewport.scrollLeft = drag.startScrollLeft - deltaX
      event.preventDefault()
    }

    const onPointerEnd = (event: PointerEvent) => {
      const drag = pointerDragRef.current
      if (!drag || event.pointerId !== drag.pointerId) return

      pointerDragRef.current = null
      viewportRef.current?.classList.remove('is-dragging')
      if (drag.moved) {
        suppressClickRef.current = true
        window.setTimeout(() => {
          suppressClickRef.current = false
        }, 0)
      }
    }

    window.addEventListener('pointermove', onPointerMove, { passive: false })
    window.addEventListener('pointerup', onPointerEnd)
    window.addEventListener('pointercancel', onPointerEnd)

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerEnd)
      window.removeEventListener('pointercancel', onPointerEnd)
    }
  }, [mode])

  const scrollRail = (direction: -1 | 1) => {
    const viewport = viewportRef.current
    if (!viewport) return

    viewport.scrollBy({
      left: direction * Math.max(180, viewport.clientWidth * 0.72),
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  const handlePhotoSelect = (
    selectedMedia: ClotheslineMedia,
    opener: HTMLButtonElement,
  ) => {
    const photos = media.filter((item) => item.type === 'photo')
    const index = photos.findIndex((item) => item.id === selectedMedia.id)
    if (index < 0) {
      console.error('Foto tidak ditemukan di daftar lightbox dokumentasi.')
      return
    }

    const request: GalleryLightboxRequest = {
      photos: photos.map((photo): GalleryLightboxPhoto => ({
        src: photo.src,
        ...(photo.srcSet ? { srcSet: photo.srcSet } : {}),
        alt: photo.alt,
        ...(photo.width ? { width: photo.width } : {}),
        ...(photo.height ? { height: photo.height } : {}),
      })),
      index,
      opener,
    }
    document.dispatchEvent(
      new CustomEvent(GALLERY_LIGHTBOX_EVENT, { detail: request }),
    )
  }

  const handleFrameFocus = (frame: HTMLButtonElement) => {
    if (!isScrollMode) return
    const viewport = viewportRef.current
    const section = sectionRef.current
    if (!viewport || !section) return

    const desiredLeft = Math.max(
      0,
      Math.min(
        scrollDistance,
        frame.offsetLeft + frame.offsetWidth / 2 - viewport.clientWidth / 2,
      ),
    )

    if (reducedMotion) {
      viewport.scrollTo({
        left: desiredLeft,
        behavior: 'auto',
      })
      return
    }

    const sectionTop = section.getBoundingClientRect().top + window.scrollY
    window.scrollTo({
      top: sectionTop + desiredLeft,
      behavior: 'smooth',
    })
  }

  const handleScrollPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!isPinned || event.pointerType !== 'touch') return
    scrollSwipeRef.current = { x: event.clientX, y: event.clientY }
  }

  const handleScrollPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = scrollSwipeRef.current
    scrollSwipeRef.current = null
    if (!start || !isPinned) return

    const deltaX = event.clientX - start.x
    const deltaY = event.clientY - start.y
    if (Math.abs(deltaX) < 32 || Math.abs(deltaX) < Math.abs(deltaY)) return

    window.scrollBy({ top: -deltaX, behavior: 'smooth' })
    suppressClickRef.current = true
    window.setTimeout(() => {
      suppressClickRef.current = false
    }, 0)
  }

  const onRailPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    pointerDragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScrollLeft: viewportRef.current?.scrollLeft ?? 0,
      moved: false,
    }
  }

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return
    suppressClickRef.current = false
    event.preventDefault()
    event.stopPropagation()
  }

  const onRailKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      scrollRail(-1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      scrollRail(1)
    }
  }

  const onScrollKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const frames =
      printsRef.current?.querySelectorAll<HTMLButtonElement>(
        '.clothesline__frame',
      )
    if (!frames?.length) return

    const current = Array.from(frames).findIndex(
      (frame) => frame === document.activeElement,
    )
    const nextIndex = Math.max(
      0,
      Math.min(
        frames.length - 1,
        current + (event.key === 'ArrowRight' ? 1 : -1),
      ),
    )
    frames[nextIndex]?.focus()
  }

  const titleId = `${id}-title`
  const sectionClassName = [
    'clothesline',
    `clothesline--${mode}`,
    isScrollMode && reducedMotion ? 'is-reduced-motion' : '',
  ]
    .filter(Boolean)
    .join(' ')
  const sectionStyle =
    isPinned
      ? { height: `calc(100svh + ${scrollDistance}px)` }
      : undefined

  return (
    <section
      id={id}
      ref={sectionRef}
      className={sectionClassName}
      aria-labelledby={titleId}
      style={sectionStyle}
    >
      {mode === 'rail' ? (
        <>
          <div className="clothesline__heading">
            <h3 id={titleId}>{title}</h3>
            <div className="clothesline__arrows">
              <button
                className="clothesline__arrow"
                type="button"
                aria-label="Geser foto ke kiri"
                disabled={!arrowState.canScrollLeft}
                onClick={() => scrollRail(-1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
              <button
                className="clothesline__arrow"
                type="button"
                aria-label="Geser foto ke kanan"
                disabled={!arrowState.canScrollRight}
                onClick={() => scrollRail(1)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m9 18 6-6-6-6" />
                </svg>
              </button>
            </div>
          </div>
          <div
            ref={viewportRef}
            className="clothesline__view clothesline__view--rail"
            role="region"
            aria-label={ariaLabel}
            tabIndex={0}
            onPointerDown={onRailPointerDown}
            onClickCapture={onClickCapture}
            onKeyDown={onRailKeyDown}
          >
            <div className="clothesline__prints" ref={printsRef}>
              <svg
                className="clothesline__rope"
                viewBox="0 0 1000 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M0 20C250 92 750 92 1000 20" />
              </svg>
              {media.map((item, index) => (
                <ClotheslineFrame
                  key={item.id}
                  media={media}
                  index={index}
                  progress={progress}
                  velocity={scrollVelocity}
                  scrollMode={false}
                  reducedMotion={reducedMotion}
                  style={{
                    '--clothesline-rope-y': '0.8rem',
                  } as CSSProperties}
                  onPhotoSelect={handlePhotoSelect}
                  onVideoSelect={
                    onVideoSelect
                      ? (selectedIndex) => onVideoSelect(selectedIndex)
                      : undefined
                  }
                  onFocus={handleFrameFocus}
                />
              ))}
            </div>
          </div>
        </>
      ) : (
        <div className="clothesline__stage">
          <motion.header
            className="clothesline__scroll-heading"
            style={isPinned ? { x: titleX } : undefined}
          >
            <h3 id={titleId}>{title}</h3>
          </motion.header>
          <div
            ref={viewportRef}
            className="clothesline__view clothesline__view--scroll"
            role="region"
            aria-label={ariaLabel}
            tabIndex={0}
            onPointerDown={handleScrollPointerDown}
            onPointerUp={handleScrollPointerUp}
            onPointerCancel={() => {
              scrollSwipeRef.current = null
            }}
            onClickCapture={onClickCapture}
            onKeyDown={onScrollKeyDown}
          >
            <motion.div
              className="clothesline__prints clothesline__prints--scroll"
              ref={printsRef}
              style={isPinned ? { x: trackX } : undefined}
            >
              <motion.svg
                className="clothesline__rope"
                viewBox="0 0 1000 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={isPinned ? { x: ropeX } : undefined}
              >
                <path d="M0 20C250 92 750 92 1000 20" />
              </motion.svg>
              {media.map((item, index) => (
                <ClotheslineFrame
                  key={item.id}
                  media={media}
                  index={index}
                  progress={progress}
                  velocity={scrollVelocity}
                  scrollMode
                  reducedMotion={reducedMotion}
                  style={{
                    '--clothesline-rope-y': '0.8rem',
                  } as CSSProperties}
                  onPhotoSelect={handlePhotoSelect}
                  onVideoSelect={
                    onVideoSelect
                      ? (selectedIndex) => onVideoSelect(selectedIndex)
                      : undefined
                  }
                  onFocus={handleFrameFocus}
                />
              ))}
            </motion.div>
          </div>
          <div className="clothesline__progress">
            <span aria-live="polite">
              {media.length === 0 ? 0 : currentIndex + 1} / {media.length}
            </span>
            <div
              className="clothesline__progress-track"
              role="progressbar"
              aria-label="Progres dokumentasi Puncak"
              aria-valuemin={1}
              aria-valuemax={media.length}
              aria-valuenow={media.length === 0 ? 0 : currentIndex + 1}
            >
              <motion.span
                className="clothesline__progress-fill"
                style={{
                  scaleX: isPinned ? progress : railProgress,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
