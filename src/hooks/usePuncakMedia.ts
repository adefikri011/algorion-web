import { useCallback, useEffect, useRef, useState } from 'react'
import type { RecapMedia } from '../types/media'
import { WRAPPED_2026_CONFIG } from '../data/wrapped2026'

export type PuncakMedia = RecapMedia & {
  type: 'photo' | 'video'
}

type PuncakResponse = {
  media: PuncakMedia[]
  loading: boolean
  error: boolean
  retry: () => Promise<void>
}

function isLocalHost() {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1')
  )
}

function resolvePuncakEndpoint(): string {
  const configured = import.meta.env.VITE_PUNCAK_URL as string | undefined
  if (configured) return configured
  // Saat dev, worker R2 belum mengizinkan origin localhost, jadi pakai proxy Vite.
  return isLocalHost()
    ? WRAPPED_2026_CONFIG.media.puncakManifest
    : WRAPPED_2026_CONFIG.puncakEndpoint
}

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
    const dimensionsProvided = width !== undefined || height !== undefined
    const hasDimensions =
      typeof width === 'number' &&
      Number.isInteger(width) &&
      width > 0 &&
      typeof height === 'number' &&
      Number.isInteger(height) &&
      height > 0
    if (
      typeof id !== 'string' ||
      !/^[0-9a-f-]{36}$/i.test(id) ||
      (type !== 'photo' && type !== 'video') ||
      typeof src !== 'string' ||
      typeof alt !== 'string' ||
      (type === 'photo' && !hasDimensions) ||
      (dimensionsProvided && !hasDimensions) ||
      (poster !== undefined && typeof poster !== 'string') ||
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
      ...(hasDimensions ? { width, height } : {}),
    }]
  })
}

export function usePuncakMedia(): PuncakResponse {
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
      const endpoint = new URL(resolvePuncakEndpoint(), window.location.origin)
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
