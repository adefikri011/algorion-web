import type { RecapMedia } from '../types/media'

export type RecapTheme = 'blue' | 'deep' | 'gold' | 'white' | 'night'
export type PhotoVariant = 'hero' | 'frame' | 'split' | 'poster'

type SlideBase = {
  key: string
  theme: RecapTheme
}

export type RecapSlide =
  | (SlideBase & {
      kind: 'cover'
      theme: 'blue'
      media?: RecapMedia
    })
  | (SlideBase & {
      kind: 'chapter'
      chapter: string
      label: string
      kicker: string
      title: string
      tone: 'pra' | 'peak'
      media?: RecapMedia
      extras: RecapMedia[]
    })
  | (SlideBase & {
      kind: 'photo'
      variant: PhotoVariant
      kicker: string
      headline: string
      media: RecapMedia
      position: number
      total: number
    })
  | (SlideBase & {
      kind: 'video'
      theme: 'night'
      kicker: string
      headline: string
      media: RecapMedia
      position: number
      total: number
    })
  | (SlideBase & {
      kind: 'closing'
      theme: 'deep'
      media?: RecapMedia
    })

const PRA_HEADLINES = [
  'It started here.',
  'Getting ready.',
  'Together, early on.',
  'The first steps.',
  'Before the big day.',
  'Small moments, kept.',
]

const PUNCAK_HEADLINES = [
  'One moment.',
  'A thousand memories.',
  'Right there.',
  'Together at the peak.',
  'This was it.',
  'Unforgettable.',
]

const VIDEO_HEADLINES = [
  'Press play on the moment.',
  'Moving memories.',
  'The day in motion.',
  'Watch it again.',
]

const PRA_THEMES: RecapTheme[] = ['white', 'blue', 'gold', 'deep']
const PUNCAK_THEMES: RecapTheme[] = ['night', 'blue', 'white', 'gold']

function pickPhotoVariant(media: RecapMedia, index: number): PhotoVariant {
  const ratio =
    media.width && media.height ? media.width / media.height : 1
  if (ratio < 0.95) return index % 2 === 0 ? 'frame' : 'split'
  return index % 2 === 0 ? 'hero' : 'poster'
}

function isPhoto(media: RecapMedia): media is RecapMedia {
  return media.type === 'photo'
}

export type RecapDeckInput = {
  praPhotos: RecapMedia[]
  puncakMedia: RecapMedia[]
}

export function buildRecapSlides({
  praPhotos,
  puncakMedia,
}: RecapDeckInput): RecapSlide[] {
  const pra = praPhotos.filter(isPhoto)
  const puncakPhotos = puncakMedia.filter(isPhoto)
  const slides: RecapSlide[] = []

  const coverMedia = puncakPhotos[0] ?? puncakMedia[0] ?? pra[0]
  slides.push({
    key: 'cover',
    kind: 'cover',
    theme: 'blue',
    ...(coverMedia ? { media: coverMedia } : {}),
  })

  if (pra.length > 0) {
    slides.push({
      key: 'chapter-pra',
      kind: 'chapter',
      theme: 'gold',
      chapter: '01',
      label: 'Pra HAKRAB',
      kicker: 'Before the big day',
      title: 'It all started with these moments.',
      tone: 'pra',
      extras: pra.slice(1, 3),
    })

    pra.forEach((media, index) => {
      slides.push({
        key: `pra-${media.id}-${index}`,
        kind: 'photo',
        theme: PRA_THEMES[index % PRA_THEMES.length],
        variant: pickPhotoVariant(media, index),
        kicker: 'Pra HAKRAB',
        headline: PRA_HEADLINES[index % PRA_HEADLINES.length],
        media,
        position: index + 1,
        total: pra.length,
      })
    })
  }

  if (puncakMedia.length > 0) {
    slides.push({
      key: 'chapter-puncak',
      kind: 'chapter',
      theme: 'night',
      chapter: '02',
      label: 'Puncak HAKRAB',
      kicker: 'And then, the moment arrived',
      title: 'One moment. A thousand memories.',
      tone: 'peak',
      media: puncakMedia[0],
      extras: [],
    })

    let photoIndex = 0
    let videoIndex = 0
    puncakMedia.forEach((media, index) => {
      if (media.type === 'video') {
        slides.push({
          key: `puncak-video-${media.id}-${index}`,
          kind: 'video',
          theme: 'night',
          kicker: 'Puncak HAKRAB',
          headline: VIDEO_HEADLINES[videoIndex % VIDEO_HEADLINES.length],
          media,
          position: index + 1,
          total: puncakMedia.length,
        })
        videoIndex += 1
      } else {
        slides.push({
          key: `puncak-photo-${media.id}-${index}`,
          kind: 'photo',
          theme: PUNCAK_THEMES[photoIndex % PUNCAK_THEMES.length],
          variant: pickPhotoVariant(media, photoIndex),
          kicker: 'Puncak HAKRAB',
          headline: PUNCAK_HEADLINES[photoIndex % PUNCAK_HEADLINES.length],
          media,
          position: index + 1,
          total: puncakMedia.length,
        })
        photoIndex += 1
      }
    })
  }

  const closingMedia =
    puncakPhotos[puncakPhotos.length - 1] ??
    puncakMedia[puncakMedia.length - 1] ??
    pra[pra.length - 1]
  slides.push({
    key: 'closing',
    kind: 'closing',
    theme: 'deep',
    ...(closingMedia ? { media: closingMedia } : {}),
  })

  return slides
}

export function slideMedia(slide: RecapSlide | undefined): RecapMedia | undefined {
  return slide?.media
}
