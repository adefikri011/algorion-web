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
  type WrappedQuizData,
  type WrappedSlideConfig,
  type WrappedSuperlative,
  type WrappedTopMoment,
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
    target.closest(
      'button, a, [data-wrapped-interactive], .wrapped-closing__preview',
    ) !== null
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

async function createWrappedImage(photo: RecapMedia): Promise<File> {
  const response = await fetch(photo.src)
  if (!response.ok) {
    throw new Error(`Foto Wrapped gagal dimuat: ${response.status}`)
  }
  const bitmap = await createImageBitmap(await response.blob())
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1920
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    throw new Error('Canvas untuk gambar Wrapped tidak tersedia.')
  }

  context.fillStyle = '#013f5c'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#fff6e0'
  context.font = '700 48px "Space Grotesk Variable", sans-serif'
  context.fillText(WRAPPED_2026_CONFIG.copy.brand, 72, 120)
  context.textAlign = 'right'
  context.fillStyle = '#c8f542'
  context.fillText(WRAPPED_2026_CONFIG.copy.year, 1008, 120)
  context.textAlign = 'left'
  context.fillStyle = '#fff6e0'
  context.font = '700 150px "Space Grotesk Variable", sans-serif'
  context.fillText(WRAPPED_2026_CONFIG.copy.shareCardHeading, 64, 300)

  const photoBox = { x: 64, y: 380, width: 952, height: 1050 }
  const scale = Math.max(
    photoBox.width / bitmap.width,
    photoBox.height / bitmap.height,
  )
  const imageWidth = bitmap.width * scale
  const imageHeight = bitmap.height * scale
  context.save()
  context.beginPath()
  context.rect(photoBox.x, photoBox.y, photoBox.width, photoBox.height)
  context.clip()
  context.drawImage(
    bitmap,
    photoBox.x + (photoBox.width - imageWidth) / 2,
    photoBox.y + (photoBox.height - imageHeight) / 2,
    imageWidth,
    imageHeight,
  )
  context.restore()
  bitmap.close()

  context.fillStyle = '#f0ad00'
  context.fillRect(64, 1490, 240, 14)
  context.fillStyle = '#fff6e0'
  context.font = '700 56px "Space Grotesk Variable", sans-serif'
  context.fillText(WRAPPED_2026_CONFIG.copy.shareCardPraLabel, 64, 1610)
  context.fillText(WRAPPED_2026_CONFIG.copy.shareCardPeakLabel, 64, 1690)
  context.fillStyle = '#c8f542'
  context.font = '500 34px "Manrope Variable", sans-serif'
  context.fillText(WRAPPED_2026_CONFIG.copy.shareCardCaption, 64, 1810)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error('Browser gagal membuat PNG Wrapped.'))
    }, 'image/png')
  })
  return new File([blob], 'algorion-hakrab-wrapped-2026.png', {
    type: 'image/png',
  })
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
  const photos = media
  const [activeIndex, setActiveIndex] = useState(0)
  const pointerStartX = useRef<number | null>(null)
  const suppressClick = useRef(false)
  const titleId = `wrapped-${slide.id}-title`
  const actionLabel = WRAPPED_2026_CONFIG.copy.mediaActionLabel
    .replace('{index}', String(activeIndex + 1))
    .replace('{total}', String(photos.length))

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

function WrappedDataPlaceholder({ slide }: { slide: WrappedSlideConfig }) {
  const placeholderHeadline =
    slide.kind === 'quiz'
      ? '???'
      : slide.kind === 'top-moments'
        ? '5 → 1'
        : 'PALING'
  const titleId = `wrapped-${slide.id}-title`

  return (
    <section
      className={`wrapped-data-slide wrapped-data-slide--${slide.kind}`}
      aria-labelledby={titleId}
    >
      {slide.eyebrow && (
        <p className="wrapped-data-slide__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      <h2 className="wrapped-data-slide__headline" id={titleId}>
        {placeholderHeadline}
      </h2>
      <p className="wrapped-data-slide__title">{slide.title}</p>
      {import.meta.env.DEV && slide.placeholder && (
        <p className="wrapped-data-slide__todo" role="note">
          {slide.placeholder}
        </p>
      )}
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedQuizSlide({
  slide,
  quiz,
}: {
  slide: WrappedSlideConfig
  quiz: WrappedQuizData | null
}) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)
  const titleId = `wrapped-${slide.id}-title`

  if (!quiz) return <WrappedDataPlaceholder slide={slide} />

  const isCorrect = selectedIndex === quiz.answerIndex

  return (
    <section className="wrapped-quiz" aria-labelledby={titleId}>
      {slide.eyebrow && (
        <p className="wrapped-quiz__eyebrow wrapped-small">{slide.eyebrow}</p>
      )}
      <h2 className="wrapped-quiz__question" id={titleId}>
        {quiz.question}
      </h2>
      <div className="wrapped-quiz__options">
        {quiz.options.map((option, index) => (
          <button
            className="wrapped-quiz__option"
            key={index}
            type="button"
            data-wrapped-interactive
            aria-pressed={selectedIndex === index}
            disabled={selectedIndex !== null}
            onClick={() => setSelectedIndex(index)}
          >
            <span aria-hidden="true">{String.fromCharCode(65 + index)}</span>
            {option}
          </button>
        ))}
      </div>
      {selectedIndex !== null && (
        <>
          <p className="wrapped-quiz__reveal wrapped-small" role="status">
            {isCorrect
              ? WRAPPED_2026_CONFIG.copy.quizCorrectLabel
              : `${WRAPPED_2026_CONFIG.copy.quizAnswerLabel} `}
            {quiz.options[quiz.answerIndex]}
          </p>
          <div className="wrapped-quiz__confetti" aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => (
              <span
                key={index}
                style={{ '--confetti-index': index } as CSSProperties}
              />
            ))}
          </div>
        </>
      )}
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedTopMomentsSlide({
  slide,
  moments,
  photos,
  paused,
}: {
  slide: WrappedSlideConfig
  moments: WrappedTopMoment[] | null
  photos: RecapMedia[]
  paused: boolean
}) {
  const rankedMoments = useMemo(
    () => [...(moments ?? [])].sort((first, second) => second.rank - first.rank),
    [moments],
  )
  const [activeIndex, setActiveIndex] = useState(0)
  const moment = rankedMoments[activeIndex]
  const photo = moment
    ? photos.find((item) => item.id === moment.photoId)
    : undefined
  const titleId = `wrapped-${slide.id}-title`
  const moveMoment = (delta: -1 | 1) => {
    setActiveIndex((index) =>
      Math.max(0, Math.min(rankedMoments.length - 1, index + delta)),
    )
  }

  useEffect(() => {
    if (paused || activeIndex >= rankedMoments.length - 1) return
    const timer = window.setTimeout(
      () => setActiveIndex((index) => index + 1),
      1400,
    )
    return () => window.clearTimeout(timer)
  }, [activeIndex, paused, rankedMoments.length])

  if (rankedMoments.length !== 5) {
    return <WrappedDataPlaceholder slide={slide} />
  }

  return (
    <section
      className={`wrapped-moments${moment?.rank === 1 ? ' is-final' : ''}`}
      aria-labelledby={titleId}
    >
      {slide.eyebrow && (
        <p className="wrapped-moments__eyebrow wrapped-small">{slide.eyebrow}</p>
      )}
      <p className="wrapped-moments__rank" aria-hidden="true">
        {moment?.rank}
      </p>
      <h2 className="wrapped-moments__title" id={titleId} key={moment?.rank}>
        {moment?.title}
      </h2>
      {photo && (
        <img
          className="wrapped-moments__photo"
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          loading="eager"
          decoding="async"
        />
      )}
      {!photo && (
        <p className="wrapped-moments__no-photo wrapped-small" role="status">
          {WRAPPED_2026_CONFIG.copy.momentPhotoEmptyLabel}
        </p>
      )}
      <p className="wrapped-moments__progress wrapped-small" aria-live="polite">
        {WRAPPED_2026_CONFIG.copy.momentProgressLabel
          .replace('{current}', String(activeIndex + 1))
          .replace('{total}', String(rankedMoments.length))}
      </p>
      <div className="wrapped-moments__nav">
        <button
          type="button"
          data-wrapped-interactive
          aria-label={WRAPPED_2026_CONFIG.copy.momentPreviousLabel}
          disabled={activeIndex === 0}
          onClick={() => moveMoment(-1)}
        >
          ‹
        </button>
        <button
          type="button"
          data-wrapped-interactive
          aria-label={WRAPPED_2026_CONFIG.copy.momentNextLabel}
          disabled={activeIndex === rankedMoments.length - 1}
          onClick={() => moveMoment(1)}
        >
          ›
        </button>
      </div>
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedSuperlativesSlide({
  slide,
  superlatives,
  photos,
}: {
  slide: WrappedSlideConfig
  superlatives: WrappedSuperlative[] | null
  photos: RecapMedia[]
}) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const entries = superlatives ?? []
  const activeEntry = entries[activeIndex]
  const photo = activeEntry?.photoId
    ? photos.find((item) => item.id === activeEntry.photoId)
    : undefined
  const titleId = `wrapped-${slide.id}-title`

  if (!activeEntry) return <WrappedDataPlaceholder slide={slide} />

  const actionLabel = revealed
    ? WRAPPED_2026_CONFIG.copy.superlativeNextLabel
    : WRAPPED_2026_CONFIG.copy.superlativeRevealLabel.replace(
        '{category}',
        activeEntry.category,
      )

  return (
    <section className="wrapped-superlatives" aria-labelledby={titleId}>
      {slide.eyebrow && (
        <p className="wrapped-superlatives__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      <h2 className="wrapped-superlatives__category" id={titleId}>
        {activeEntry.category}
      </h2>
      <button
        className={`wrapped-superlatives__card${revealed ? ' is-revealed' : ''}`}
        type="button"
        data-wrapped-interactive
        aria-label={actionLabel}
        aria-pressed={revealed}
        onClick={() => {
          if (!revealed) {
            setRevealed(true)
            return
          }
          setActiveIndex((index) => (index + 1) % entries.length)
          setRevealed(false)
        }}
      >
        {photo && (
          <img
            src={photo.src}
            alt=""
            width={photo.width}
            height={photo.height}
            loading="lazy"
            decoding="async"
          />
        )}
        <span className="wrapped-superlatives__name">
          {revealed
            ? activeEntry.name
            : WRAPPED_2026_CONFIG.copy.superlativeCardPrompt}
        </span>
      </button>
      <p className="wrapped-superlatives__progress wrapped-small" aria-live="polite">
        {revealed
          ? WRAPPED_2026_CONFIG.copy.superlativeNextHint
          : WRAPPED_2026_CONFIG.copy.superlativeProgressLabel
              .replace('{current}', String(activeIndex + 1))
              .replace('{total}', String(entries.length))}
      </p>
      <Marquee text={slide.marqueeText} />
    </section>
  )
}

function WrappedClosing({
  slide,
  photo,
  onRepeat,
  onPreviewChange,
}: {
  slide: WrappedSlideConfig
  photo?: RecapMedia
  onRepeat: () => void
  onPreviewChange: (active: boolean) => void
}) {
  const titleId = `wrapped-${slide.id}-title`
  const saveButtonRef = useRef<HTMLButtonElement>(null)
  const dismissButtonRef = useRef<HTMLButtonElement>(null)
  const hadPreview = useRef(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [imageState, setImageState] = useState<{
    photoId: string | null
    file: File | null
    message: string
  }>({ photoId: null, file: null, message: '' })
  const hasCurrentImageState = imageState.photoId === photo?.id
  const exporting = Boolean(photo) && !hasCurrentImageState
  const exportReady = Boolean(hasCurrentImageState && imageState.file)
  const exportMessage = !photo
    ? WRAPPED_2026_CONFIG.copy.photoUnavailableLabel
    : hasCurrentImageState
      ? imageState.message
      : ''

  useEffect(() => {
    if (!photo) return
    let cancelled = false
    void createWrappedImage(photo)
      .then((file) => {
        if (!cancelled) {
          setImageState({ photoId: photo.id, file, message: '' })
        }
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        console.error('Kartu foto Wrapped gagal dibuat.', reason)
        setImageState({
          photoId: photo.id,
          file: null,
          message: WRAPPED_2026_CONFIG.copy.exportError,
        })
      })
    return () => {
      cancelled = true
    }
  }, [photo])

  useEffect(() => {
    if (previewUrl) {
      dismissButtonRef.current?.focus()
      hadPreview.current = true
    } else if (hadPreview.current) {
      saveButtonRef.current?.focus()
      hadPreview.current = false
    }
  }, [previewUrl])

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  const exportWrappedImage = async (intent: 'save' | 'share') => {
    const file = imageState.file
    if (!file || imageState.photoId !== photo?.id) {
      setImageState((state) => ({
        ...state,
        message: WRAPPED_2026_CONFIG.copy.exportError,
      }))
      return
    }

    setImageState((state) => ({ ...state, message: '' }))
    setPreviewUrl(URL.createObjectURL(file))
    onPreviewChange(true)

    try {
      if (
        intent === 'share' &&
        typeof navigator.share === 'function' &&
        (!navigator.canShare || navigator.canShare({ files: [file] }))
      ) {
        await navigator.share({
          files: [file],
          title: WRAPPED_2026_CONFIG.title,
        })
        setImageState((state) => ({
          ...state,
          message: WRAPPED_2026_CONFIG.copy.exportSharedLabel,
        }))
        return
      }

      const downloadUrl = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = file.name
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setImageState((state) => ({
        ...state,
        message:
          intent === 'share'
            ? WRAPPED_2026_CONFIG.copy.exportFallbackLabel
            : WRAPPED_2026_CONFIG.copy.exportDownloadedLabel,
      }))
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') {
        setImageState((state) => ({
          ...state,
          message: WRAPPED_2026_CONFIG.copy.exportCancelledLabel,
        }))
        return
      }
      console.error('Kartu foto Wrapped gagal dibuat.', reason)
      setImageState((state) => ({
        ...state,
        message: WRAPPED_2026_CONFIG.copy.exportError,
      }))
    }
  }

  if (previewUrl) {
    return (
      <section className="wrapped-closing wrapped-closing--preview">
        <img
          className="wrapped-closing__preview"
          src={previewUrl}
          width={1080}
          height={1920}
          alt={WRAPPED_2026_CONFIG.copy.previewAlt}
        />
        <p className="wrapped-closing__preview-hint wrapped-small">
          {WRAPPED_2026_CONFIG.copy.imageLongPressHint}
        </p>
        <button
          ref={dismissButtonRef}
          className="wrapped-closing__dismiss"
          type="button"
          data-wrapped-interactive
          onClick={() => {
            setPreviewUrl(null)
            onPreviewChange(false)
          }}
        >
          {WRAPPED_2026_CONFIG.copy.previewBackLabel}
        </button>
      </section>
    )
  }

  return (
    <section className="wrapped-closing" aria-labelledby={titleId}>
      {slide.eyebrow && (
        <p className="wrapped-closing__eyebrow wrapped-small">
          {slide.eyebrow}
        </p>
      )}
      {photo ? (
        <img
          className="wrapped-closing__photo"
          src={photo.src}
          alt={photo.alt}
          width={photo.width}
          height={photo.height}
          loading="eager"
          decoding="async"
        />
      ) : (
        <div className="wrapped-closing__empty wrapped-small" role="status">
          {WRAPPED_2026_CONFIG.copy.photoUnavailableLabel}
        </div>
      )}
      <h2 className="wrapped-closing__title" id={titleId}>
        {slide.title}
      </h2>
      <div className="wrapped-closing__actions">
        <button
          ref={saveButtonRef}
          className="wrapped-closing__button wrapped-closing__button--primary"
          type="button"
          data-wrapped-interactive
          disabled={exporting || !photo || !exportReady}
          onClick={() => void exportWrappedImage('save')}
        >
          {WRAPPED_2026_CONFIG.copy.saveLabel}
        </button>
        <button
          className="wrapped-closing__button"
          type="button"
          data-wrapped-interactive
          disabled={exporting || !photo || !exportReady}
          onClick={() => void exportWrappedImage('share')}
        >
          {WRAPPED_2026_CONFIG.copy.shareLabel}
        </button>
        <button
          className="wrapped-closing__repeat"
          type="button"
          data-wrapped-interactive
          onClick={onRepeat}
        >
          {WRAPPED_2026_CONFIG.copy.repeatLabel}
        </button>
      </div>
      <p className="wrapped-closing__status wrapped-small" role="status">
        {exporting
          ? WRAPPED_2026_CONFIG.copy.exportPreparingLabel
          : exportMessage}
      </p>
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
  onRepeat,
  onPreviewChange,
}: {
  slide: WrappedSlideConfig
  onStart: () => void
  praPhotos: RecapMedia[]
  puncakMedia: PuncakMedia[]
  puncakLoading: boolean
  puncakError: boolean
  onRetryPuncak: () => void
  paused: boolean
  onRepeat: () => void
  onPreviewChange: (active: boolean) => void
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
    const stats = WRAPPED_2026_CONFIG.stats
    const reels = stats
      ? String(stats.value)
          .split('')
          .map((digit) => [
            ...Array.from({ length: 10 }, (_, index) =>
              String((Number(digit) + index + 1) % 10),
            ),
            digit,
          ])
      : slide.slotGlyphs ?? []
    const finalReelIndex = stats ? 10 : 5
    const statsAriaLabel = stats
      ? WRAPPED_2026_CONFIG.copy.statsValueLabel
          .replace('{value}', String(stats.value))
          .replace('{label}', stats.label)
          .replace('{source}', stats.source)
      : WRAPPED_2026_CONFIG.copy.statsLabel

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
          aria-label={statsAriaLabel}
        >
          {reels.map((reel, index) => (
            <span className="wrapped-slot-wheel" key={index}>
              <span
                className={`wrapped-slot-reel${stats ? ' wrapped-slot-reel--number' : ''}`}
                style={
                  {
                    '--reel-index': index,
                    '--slot-offset': `-${finalReelIndex}em`,
                  } as CSSProperties
                }
              >
                {reel.map((glyph, glyphIndex) => (
                  <span key={`${glyph}-${glyphIndex}`}>{glyph}</span>
                ))}
              </span>
            </span>
          ))}
        </div>
        {stats && (
          <>
            <p className="wrapped-stats__metric-label">{stats.label}</p>
            <p className="wrapped-stats__source wrapped-small">
              {WRAPPED_2026_CONFIG.copy.statsSourceLabel.replace(
                '{source}',
                stats.source,
              )}
            </p>
          </>
        )}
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

  if (slide.kind === 'quiz') {
    return (
      <WrappedQuizSlide
        slide={slide}
        quiz={WRAPPED_2026_CONFIG.quiz}
      />
    )
  }

  if (slide.kind === 'top-moments') {
    return (
      <WrappedTopMomentsSlide
        slide={slide}
        moments={WRAPPED_2026_CONFIG.topMoments}
        photos={[...praPhotos, ...puncakMedia]}
        paused={paused}
      />
    )
  }

  if (slide.kind === 'superlatives') {
    return (
      <WrappedSuperlativesSlide
        slide={slide}
        superlatives={WRAPPED_2026_CONFIG.superlatives}
        photos={[...praPhotos, ...puncakMedia]}
      />
    )
  }

  if (slide.kind === 'closing') {
    return (
      <WrappedClosing
        slide={slide}
        photo={praPhotos[0]}
        onRepeat={onRepeat}
        onPreviewChange={onPreviewChange}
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
  const [imagePreviewActive, setImagePreviewActive] = useState(false)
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
    (delta: -1 | 1, focusClose = false) => {
      if (focusClose) closeRef.current?.focus()
      setImagePreviewActive(false)
      setActiveIndex((current) =>
        Math.max(0, Math.min(slides.length - 1, current + delta)),
      )
    },
    [slides.length],
  )

  const goToSlide = useCallback(
    (index: number) => {
      const nextIndex = Math.max(0, Math.min(slides.length - 1, index))
      if (nextIndex !== activeIndex) setImagePreviewActive(false)
      setActiveIndex(nextIndex)
    },
    [activeIndex, slides.length],
  )

  const startMusic = useCallback(() => {
    musicStarted.current = true
    if (!WRAPPED_2026_CONFIG.musicPath) return
    let audio = audioRef.current
    if (!audio) {
      audio = new Audio(WRAPPED_2026_CONFIG.musicPath)
      audio.loop = true
      audio.volume = 0.32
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
  }, [])
  const startFirstSlide = useCallback(() => {
    startMusic()
    moveSlide(1, true)
  }, [moveSlide, startMusic])

  const repeatWrapped = useCallback(() => {
    setImagePreviewActive(false)
    setActiveIndex(0)
    closeRef.current?.focus()
  }, [])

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
      moveSlide(1, true)
      return
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      moveSlide(-1, true)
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
          'button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])',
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
      moveSlide(deltaX < 0 ? 1 : -1, true)
      return
    }
    if (
      Math.abs(deltaX) < 12 &&
      Math.abs(deltaY) < 12 &&
      performance.now() - start.startedAt < HOLD_DELAY
    ) {
      startMusic()
      const bounds = event.currentTarget.getBoundingClientRect()
      moveSlide(
        event.clientX < bounds.left + bounds.width / 2 ? -1 : 1,
        true,
      )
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
      data-image-preview={imagePreviewActive ? 'true' : 'false'}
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
                paused={paused || interacting || reducedMotion}
                onRepeat={repeatWrapped}
                onPreviewChange={setImagePreviewActive}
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
