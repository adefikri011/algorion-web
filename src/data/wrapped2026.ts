import type { RecapMedia } from '../types/media'

export type WrappedTransition = 'circle' | 'ribbon' | 'blocks' | 'zoom'
export type WrappedSlideKind =
  | 'intro'
  | 'stats'
  | 'chapter'
  | 'collage'
  | 'polaroid'
  | 'quiz'
  | 'top-moments'
  | 'superlatives'
  | 'closing'

export type WrappedQuizData = {
  question: string
  options: [string, string, string]
  answerIndex: number
}

export type WrappedStatsData = {
  value: number
  label: string
  source: string
}

export type WrappedTopMoment = {
  rank: 1 | 2 | 3 | 4 | 5
  title: string
  photoId: string
}

export type WrappedSuperlative = {
  category: string
  name: string
  photoId?: string
}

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

const wrappedQuiz = null as WrappedQuizData | null
const wrappedStats = null as WrappedStatsData | null
const wrappedTopMoments = null as WrappedTopMoment[] | null
const wrappedSuperlatives = null as WrappedSuperlative[] | null
const wrappedQuizReady =
  wrappedQuiz !== null &&
  wrappedQuiz.question.trim().length > 0 &&
  wrappedQuiz.options.every((option) => option.trim().length > 0) &&
  Number.isInteger(wrappedQuiz.answerIndex) &&
  wrappedQuiz.answerIndex >= 0 &&
  wrappedQuiz.answerIndex < wrappedQuiz.options.length
const wrappedStatsReady =
  wrappedStats !== null &&
  Number.isSafeInteger(wrappedStats.value) &&
  wrappedStats.value >= 0 &&
  wrappedStats.value <= 999 &&
  wrappedStats.label.trim().length > 0 &&
  wrappedStats.source.trim().length > 0
const wrappedMomentRanks = new Set(
  wrappedTopMoments?.map((moment) => moment.rank),
)
const expectedMomentRanks: WrappedTopMoment['rank'][] = [1, 2, 3, 4, 5]
const wrappedTopMomentsReady = Boolean(
  wrappedTopMoments &&
    wrappedTopMoments.length === 5 &&
    wrappedMomentRanks.size === 5 &&
    wrappedTopMoments.every((moment) => moment.title.trim().length > 0) &&
    expectedMomentRanks.every((rank) => wrappedMomentRanks.has(rank)),
)
const wrappedSuperlativesReady = Boolean(
  (wrappedSuperlatives?.length ?? 0) > 0 &&
  wrappedSuperlatives?.every(
    (entry) => entry.category.trim().length > 0 && entry.name.trim().length > 0,
  ),
)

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
    statsSourceLabel: 'Sumber: {source}',
    statsValueLabel: '{value} {label}. Sumber: {source}',
    mediaActionLabel: 'Foto {index} dari {total}. Tampilkan foto berikutnya.',
    finishedEyebrow: 'ALGORION IV · HAKRAB 2026',
    finishedTitle: 'HAKRAB 2026',
    finishedTitleAccent: 'telah selesai',
    finishedCopy: 'Lihat foto Pra dan Puncak HAKRAB.',
    finishedCta: 'Buka Wrapped',
    saveLabel: 'Simpan PNG',
    shareLabel: 'Bagikan',
    repeatLabel: 'Ulangi Wrapped',
    exportError: 'Gambar Wrapped gagal dibuat. Coba lagi.',
    imageLongPressHint: 'Tekan lama gambar untuk menyimpannya.',
    quizCorrectLabel: 'Betul.',
    quizAnswerLabel: 'Jawaban yang tepat:',
    momentPhotoEmptyLabel: 'Foto untuk momen ini belum tersedia.',
    momentPreviousLabel: 'Momen sebelumnya',
    momentNextLabel: 'Momen berikutnya',
    momentProgressLabel: 'Momen {current} dari {total}',
    superlativeRevealLabel: 'Tampilkan nama untuk {category}',
    superlativeNextLabel: 'Tampilkan kategori berikutnya',
    superlativeCardPrompt: 'Buka kartunya',
    superlativeNextHint: 'Ketuk lagi untuk kategori berikutnya.',
    superlativeProgressLabel: 'Kategori {current} dari {total}',
    photoUnavailableLabel: 'Foto Pra HAKRAB belum tersedia.',
    previewBackLabel: 'Kembali',
    previewAlt: 'Kartu foto HAKRAB siap disimpan atau dibagikan',
    exportPreparingLabel: 'Menyiapkan PNG.',
    exportSharedLabel: 'PNG siap dibagikan.',
    exportCancelledLabel: 'Berbagi dibatalkan. PNG tetap bisa disimpan.',
    exportFallbackLabel: 'Fitur berbagi tidak tersedia. Unduhan PNG dimulai.',
    exportDownloadedLabel: 'Unduhan PNG dimulai.',
    shareCardHeading: 'HAKRAB',
    shareCardPraLabel: 'PRA HAKRAB',
    shareCardPeakLabel: 'PUNCAK HAKRAB',
    shareCardCaption: 'Kenangan HAKRAB Algorion',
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
      dataReady: wrappedStatsReady,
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
      id: 'quiz',
      kind: 'quiz',
      title: 'Kuis HAKRAB',
      eyebrow: 'JAWAB DULU',
      placeholder: '[TODO: pertanyaan, tiga pilihan, dan jawaban benar]',
      durationMs: null,
      transition: 'zoom',
      implemented: true,
      dataReady: wrappedQuizReady,
    },
    {
      id: 'top-moments',
      kind: 'top-moments',
      title: 'Momen HAKRAB',
      eyebrow: 'URUTAN MOMEN',
      placeholder: '[TODO: lima momen dan urutannya]',
      durationMs: 8000,
      transition: 'circle',
      implemented: true,
      dataReady: wrappedTopMomentsReady,
    },
    {
      id: 'superlatives',
      kind: 'superlatives',
      title: 'Paling di HAKRAB',
      eyebrow: 'SUPERLATIF HAKRAB',
      placeholder: '[TODO: kategori dan nama anggota yang disepakati]',
      durationMs: 7000,
      transition: 'ribbon',
      implemented: true,
      dataReady: wrappedSuperlativesReady,
    },
    {
      id: 'closing',
      kind: 'closing',
      title: 'Foto HAKRAB',
      eyebrow: 'ALGORION · HAKRAB 2026',
      marqueeText: 'PRA HAKRAB / PUNCAK HAKRAB',
      durationMs: null,
      transition: 'blocks',
      implemented: true,
      dataReady: true,
    },
  ] satisfies WrappedSlideConfig[],
  stats: wrappedStats,
  quiz: wrappedQuiz,
  topMoments: wrappedTopMoments,
  superlatives: wrappedSuperlatives,
}

export function getWrappedSlides(isDevelopment: boolean) {
  return WRAPPED_2026_CONFIG.slides.filter(
    (slide) =>
      slide.implemented && (slide.dataReady || isDevelopment),
  )
}
