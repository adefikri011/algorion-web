import type { RecapMedia } from '../types/media'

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

const sortedPraPhotos: RecapMedia[] = Object.entries(praPhotoFiles)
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

export const praPhotos = sortedPraPhotos
