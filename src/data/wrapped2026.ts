import type { RecapMedia } from '../types/media'

export type WrappedTransition = 'circle' | 'ribbon' | 'blocks' | 'zoom'
export type WrappedSlideKind =
  | 'intro'
  | 'stats'
  | 'chapter'
  | 'collage'
  | 'video'
  | 'polaroid'

export type WrappedSlideConfig = {
  id: string
  kind: WrappedSlideKind
  title: string
  eyebrow?: string
  lineParts?: string[]
  note?: string
  prompt?: string
  actionLabel?: string
  slotGlyphs?: string[][]
  marqueeText?: string
  loadingLabel?: string
  errorLabel?: string
  retryLabel?: string
  durationMs: number | null
  transition: WrappedTransition
  implemented: boolean
  dataReady: boolean
  placeholder?: string
}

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
  'pra6.jpg': { width: 640, height: 1136 },
}

function photoNumber(path: string) {
  const match = path.match(/pra\D*(\d+)/i)
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER
}

export const praPhotos: RecapMedia[] = Object.entries(praPhotoFiles)
  .sort(
    ([pathA], [pathB]) =>
      photoNumber(pathA) - photoNumber(pathB) || pathA.localeCompare(pathB),
  )
  .map(([path, src], index) => {
    const filename = path.split('/').pop() ?? ''
    return {
      id: src,
      type: 'photo',
      src,
      alt: `Foto Pra HAKRAB ${index + 1}`,
      ...(praPhotoDimensions[filename] ?? {}),
    }
  })

export const WRAPPED_2026_CONFIG = {
  title: 'Algorion HAKRAB Wrapped 2026',
  copy: {
    brand: 'ALGORION',
    year: '2026',
    progressLabel: 'Progress Wrapped',
    progressSlideLabel: 'Buka slide {index}: {title}',
    closeLabel: 'Tutup',
    closeAriaLabel: 'Tutup Wrapped',
    pauseLabel: 'Jeda',
    resumeLabel: 'Lanjut',
    pauseAriaLabel: 'Jeda animasi',
    resumeAriaLabel: 'Lanjutkan animasi',
    musicOnLabel: 'Suara hidup',
    musicOffLabel: 'Suara mati',
    muteAriaLabel: 'Matikan musik',
    unmuteAriaLabel: 'Nyalakan musik',
    introPrompt: 'Cerita HAKRAB, dimulai dari sini',
    statsLabel: 'Angka HAKRAB belum tersedia',
    mediaActionLabel: 'Foto {index} dari {total}. Tampilkan foto berikutnya.',
    finishedEyebrow: 'ALGORION IV · HAKRAB 2026',
    finishedTitle: 'HAKRAB 2026',
    finishedTitleAccent: 'telah selesai',
    finishedCopy: 'Tonton video Puncak dan lihat foto Pra serta Puncak HAKRAB.',
    finishedCta: 'Buka Wrapped',
  },
  musicPath: '/everything_u_are.mp3',
  puncakEndpoint: 'https://photos.algorion.me/puncak.json',
  media: {
    praPhotoPattern: '../assets/img/pra/pra*.{jpg,jpeg,png}',
    puncakManifest: '/puncak.json',
  },
  slides: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Algorion HAKRAB Wrapped 2026',
      lineParts: ['WRAPPED', 'HAKRAB'],
      eyebrow: 'ALGORION',
      prompt: 'Cerita HAKRAB, dimulai dari sini',
      actionLabel: 'Buka Wrapped',
      marqueeText: 'ALGORION / HAKRAB 2026',
      durationMs: null,
      transition: 'circle',
      implemented: true,
      dataReady: true,
    },
    {
      id: 'year-in-numbers',
      kind: 'stats',
      title: 'HAKRAB dalam angka',
      eyebrow: 'ALGORION · HAKRAB 2026',
      slotGlyphs: [
        ['?', '!', '+', '×', '/', '?'],
        ['+', '/', '×', '?', '!', '?'],
        ['/', '×', '!', '+', '?', '?'],
      ],
      marqueeText: 'ANGKA HAKRAB / ???',
      durationMs: 6000,
      transition: 'ribbon',
      implemented: true,
      dataReady: false,
      placeholder: '[TODO: data angka riil]',
    },
    {
      id: 'pra-chapter',
      kind: 'chapter',
      title: 'Pra HAKRAB',
      eyebrow: 'MENUJU HARI PUNCAK',
      lineParts: ['PRA', 'HAKRAB'],
      note: 'Bab pertama dimulai',
      marqueeText: 'PRA HAKRAB / 2026',
      durationMs: 4000,
      transition: 'blocks',
      implemented: true,
      dataReady: true,
    },
    {
      id: 'pra-collage',
      kind: 'collage',
      title: 'Cerita Pra HAKRAB',
      eyebrow: 'SEBELUM HARI PUNCAK',
      lineParts: ['CERITA', 'PRA HAKRAB'],
      note: 'Foto Pra HAKRAB belum tersedia.',
      marqueeText: 'PRA HAKRAB / 2026',
      durationMs: 7000,
      transition: 'zoom',
      implemented: true,
      dataReady: praPhotos.length >= 5,
    },
    {
      id: 'peak-video',
      kind: 'video',
      title: 'Video Puncak',
      eyebrow: 'PUNCAK HAKRAB 2026',
      note: 'Video Puncak belum tersedia.',
      loadingLabel: 'Memuat video Puncak.',
      errorLabel: 'Video Puncak gagal dimuat.',
      retryLabel: 'Coba muat ulang',
      marqueeText: 'PUNCAK HAKRAB / 2026',
      durationMs: 8000,
      transition: 'circle',
      implemented: true,
      dataReady: true,
    },
    {
      id: 'polaroid-stack',
      kind: 'polaroid',
      title: 'Foto Puncak HAKRAB',
      eyebrow: 'PUNCAK HAKRAB 2026',
      note: 'Foto Puncak belum tersedia.',
      loadingLabel: 'Memuat foto Puncak.',
      errorLabel: 'Foto Puncak gagal dimuat.',
      retryLabel: 'Coba muat ulang',
      marqueeText: 'PUNCAK HAKRAB / 2026',
      durationMs: 7000,
      transition: 'ribbon',
      implemented: true,
      dataReady: true,
    },
    {
      id: 'peak-chapter',
      kind: 'chapter',
      title: 'Puncak HAKRAB',
      eyebrow: 'HARI PUNCAK',
      lineParts: ['HARI', 'PUNCAK'],
      note: 'Puncak HAKRAB',
      marqueeText: 'PUNCAK HAKRAB / 2026',
      durationMs: 5000,
      transition: 'blocks',
      implemented: true,
      dataReady: true,
    },
    {
      id: 'quiz',
      kind: 'chapter',
      title: 'Kuis',
      durationMs: null,
      transition: 'zoom',
      implemented: false,
      dataReady: false,
      placeholder: '[TODO: pertanyaan dan pilihan kuis]',
    },
    {
      id: 'top-moments',
      kind: 'chapter',
      title: 'Top 5 momen',
      durationMs: 8000,
      transition: 'circle',
      implemented: false,
      dataReady: false,
      placeholder: '[TODO: urutan momen dari data nyata]',
    },
    {
      id: 'superlatives',
      kind: 'chapter',
      title: 'Superlatif',
      durationMs: 7000,
      transition: 'ribbon',
      implemented: false,
      dataReady: false,
      placeholder: '[TODO: kategori dan nama anggota]',
    },
    {
      id: 'closing',
      kind: 'chapter',
      title: 'Simpan kenangan ini',
      durationMs: null,
      transition: 'blocks',
      implemented: false,
      dataReady: true,
    },
  ] satisfies WrappedSlideConfig[],
  stats: null,
  quiz: null,
  topMoments: null,
  superlatives: null,
}

export function getWrappedSlides(isDevelopment: boolean) {
  return WRAPPED_2026_CONFIG.slides.filter(
    (slide) =>
      slide.implemented && (slide.dataReady || isDevelopment),
  )
}
