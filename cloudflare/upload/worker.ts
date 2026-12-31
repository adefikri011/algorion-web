interface R2Photo {
  key: string
  uploaded: Date
  customMetadata?: Record<string, string>
}

interface R2PhotoBody {
  body: ReadableStream<Uint8Array>
  size: number
  httpMetadata?: {
    contentType?: string
  }
}

interface PhotoBucket {
  put(
    key: string,
    value: ReadableStream<Uint8Array>,
    options: {
      httpMetadata: { contentType: string }
      customMetadata: Record<string, string>
    },
  ): Promise<unknown>
  get(
    key: string,
    options?: { range?: { offset: number; length: number } },
  ): Promise<R2PhotoBody | null>
  head(key: string): Promise<Pick<R2PhotoBody, 'size' | 'httpMetadata'> | null>
  list(options: {
    prefix: string
    limit: number
    cursor?: string
    include: ['customMetadata']
  }): Promise<{
    objects: R2Photo[]
    truncated: boolean
    cursor?: string
  }>
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> }
  PHOTOS: PhotoBucket
  UPLOAD_HOST: string
  PHOTOS_HOST: string
  ACCESS_ISSUER: string
  ACCESS_AUD: string
  ALLOWED_EMAIL: string
  SITE_ORIGINS: string
}

interface AccessKey extends JsonWebKey {
  kid: string
  kty: string
  n: string
  e: string
}

const maxImageBytes = 15 * 1024 * 1024
const maxVideoBytes = 95 * 1024 * 1024
const galleryKeyPattern = /^gallery\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i
const puncakKeyPattern =
  /^puncak\/([0-9a-f-]{36})-(?:original\.(?:jpg|png|webp|heic|heif)|800\.webp|1600\.webp|video\.(?:mp4|mov)|poster\.webp)$/i

let accessKeysCache: {
  issuer: string
  expiresAt: number
  keys: AccessKey[]
} | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let index = 0; index < binary.length; index += 1) {
      bytes[index] = binary.charCodeAt(index)
    }
    return bytes
  } catch {
    return null
  }
}

function decodeJwtPart(value: string): Record<string, unknown> | null {
  const bytes = decodeBase64Url(value)
  if (!bytes) return null

  try {
    const parsed: unknown = JSON.parse(new TextDecoder().decode(bytes))
    return isRecord(parsed) ? parsed : null
  } catch {
    return null
  }
}

async function getAccessKeys(issuer: string): Promise<AccessKey[]> {
  if (
    accessKeysCache?.issuer === issuer &&
    accessKeysCache.expiresAt > Date.now()
  ) {
    return accessKeysCache.keys
  }

  const response = await fetch(`${issuer}/cdn-cgi/access/certs`, {
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) {
    throw new Error(`Cloudflare Access certificate request failed: ${response.status}`)
  }

  const payload: unknown = await response.json()
  if (!isRecord(payload) || !Array.isArray(payload.keys)) {
    throw new Error('Cloudflare Access returned an invalid certificate set.')
  }

  const keys = payload.keys.filter(
    (key): key is AccessKey =>
      isRecord(key) &&
      typeof key.kid === 'string' &&
      key.kty === 'RSA' &&
      typeof key.n === 'string' &&
      typeof key.e === 'string',
  )
  if (keys.length === 0) {
    throw new Error('Cloudflare Access returned no usable signing keys.')
  }

  accessKeysCache = {
    issuer,
    expiresAt: Date.now() + 60 * 60 * 1000,
    keys,
  }
  return keys
}

async function hasValidAccessToken(request: Request, env: Env): Promise<boolean> {
  const token = request.headers.get('cf-access-jwt-assertion')
  if (!token || !env.ACCESS_ISSUER || !env.ACCESS_AUD || !env.ALLOWED_EMAIL) {
    return false
  }

  const parts = token.split('.')
  if (parts.length !== 3) return false

  const header = decodeJwtPart(parts[0])
  const claims = decodeJwtPart(parts[1])
  const signature = decodeBase64Url(parts[2])
  if (
    !header ||
    !claims ||
    !signature ||
    header.alg !== 'RS256' ||
    typeof header.kid !== 'string'
  ) {
    return false
  }

  const issuer = env.ACCESS_ISSUER.replace(/\/+$/, '')
  const now = Math.floor(Date.now() / 1000)
  const audience = Array.isArray(claims.aud)
    ? claims.aud.filter((value): value is string => typeof value === 'string')
    : typeof claims.aud === 'string'
      ? [claims.aud]
      : []

  if (
    claims.iss !== issuer ||
    !audience.includes(env.ACCESS_AUD) ||
    typeof claims.exp !== 'number' ||
    claims.exp <= now ||
    (typeof claims.nbf === 'number' && claims.nbf > now) ||
    typeof claims.email !== 'string' ||
    claims.email.toLowerCase() !== env.ALLOWED_EMAIL.toLowerCase()
  ) {
    return false
  }

  const key = (await getAccessKeys(issuer)).find(
    (candidate) => candidate.kid === header.kid,
  )
  if (!key) return false

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    key,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  )

  return crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    signature,
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  )
}

function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit,
): Response {
  const headers = new Headers(extraHeaders)
  headers.set('Content-Type', 'application/json; charset=utf-8')
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store')
  return new Response(JSON.stringify(body), { status, headers })
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Range',
    Vary: 'Origin',
  })
  const origin = request.headers.get('Origin')
  const allowedOrigins = env.SITE_ORIGINS.split(',').map((item) => item.trim())
  if (origin && allowedOrigins.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin)
  }
  return headers
}

function readImageType(bytes: Uint8Array): {
  extension: string
  contentType: string
} | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return { extension: 'jpg', contentType: 'image/jpeg' }
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { extension: 'png', contentType: 'image/png' }
  }

  const signature = new TextDecoder().decode(bytes)
  if (signature.slice(0, 4) === 'RIFF' && signature.slice(8, 12) === 'WEBP') {
    return { extension: 'webp', contentType: 'image/webp' }
  }

  const imageBrand = signature.slice(8, 12)
  if (
    bytes.length >= 12 &&
    signature.slice(4, 8) === 'ftyp' &&
    /^(?:heic|heix|hevc|hevx|heif|heis|heim|hevm|mif1|msf1)$/.test(imageBrand)
  ) {
    const isHeif = ['heif', 'heis', 'heim', 'hevm', 'mif1', 'msf1'].includes(
      imageBrand,
    )
    return {
      extension: isHeif ? 'heif' : 'heic',
      contentType: isHeif ? 'image/heif' : 'image/heic',
    }
  }

  return null
}

function isWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' &&
    new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  )
}

function isIsoBmff(bytes: Uint8Array): boolean {
  return bytes.length >= 12 && new TextDecoder().decode(bytes.slice(4, 8)) === 'ftyp'
}

async function isCompatibleVideo(
  file: File,
  requireFastStart: boolean,
  codecs: RegExp,
): Promise<boolean> {
  let offset = 0
  let hasFileType = false
  let hasMediaData = false
  const maxMovieBoxBytes = 16 * 1024 * 1024

  while (offset + 8 <= file.size) {
    const header = new Uint8Array(
      await file.slice(offset, Math.min(offset + 16, file.size)).arrayBuffer(),
    )
    const view = new DataView(header.buffer, header.byteOffset, header.byteLength)
    let boxSize = view.getUint32(0)
    const boxType = new TextDecoder().decode(header.slice(4, 8))
    let headerSize = 8
    if (boxSize === 1) {
      if (header.byteLength < 16) return false
      const extendedSize = view.getBigUint64(8)
      if (extendedSize > BigInt(Number.MAX_SAFE_INTEGER)) return false
      boxSize = Number(extendedSize)
      headerSize = 16
    } else if (boxSize === 0) {
      return false
    }

    if (boxSize < headerSize || offset + boxSize > file.size) return false
    if (boxType === 'ftyp') hasFileType = true
    if (boxType === 'mdat') hasMediaData = true
    if (boxType === 'moov') {
      if ((requireFastStart && hasMediaData) || boxSize > maxMovieBoxBytes) return false
      const movie = new Uint8Array(
        await file.slice(offset + headerSize, offset + boxSize).arrayBuffer(),
      )
      const movieBox = new TextDecoder().decode(movie)
      return hasFileType && codecs.test(movieBox)
    }
    offset += boxSize
  }

  return false
}

function readDimension(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string') return null
  const dimension = Number(value)
  return Number.isInteger(dimension) && dimension > 0 && dimension <= 20000
    ? dimension
    : null
}

async function uploadPuncak(request: Request, env: Env): Promise<Response> {
  const contentLength = Number(request.headers.get('Content-Length'))
  if (
    Number.isFinite(contentLength) &&
    contentLength > maxVideoBytes + 2 * maxImageBytes + 128 * 1024
  ) {
    return jsonResponse({ error: 'Ukuran dokumentasi melebihi batas upload.' }, 413)
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return jsonResponse({ error: 'Formulir dokumentasi tidak valid.' }, 400)
  }

  const kind = form.get('kind')
  const file = form.get('file')
  const videoFormat = form.get('videoFormat')
  const widthValue = form.get('width')
  const heightValue = form.get('height')
  const width = readDimension(widthValue)
  const height = readDimension(heightValue)
  if (
    (kind !== 'photo' && kind !== 'video') ||
    !(file instanceof File) ||
    file.size === 0
  ) {
    return jsonResponse({ error: 'Data dokumentasi tidak lengkap.' }, 400)
  }

  const id = crypto.randomUUID()
  const alt = 'Dokumentasi Puncak HAKRAB'
  if (kind === 'photo') {
    if (file.size > maxImageBytes) {
      return jsonResponse({ error: 'Ukuran foto asli melebihi batas 15 MB.' }, 413)
    }
    if (width === null || height === null) {
      return jsonResponse({ error: 'Dimensi foto tidak valid.' }, 400)
    }

    const imageType = readImageType(
      new Uint8Array(await file.slice(0, 12).arrayBuffer()),
    )
    const small = form.get('small')
    const large = form.get('large')
    const smallWidth = readDimension(form.get('smallWidth'))
    const smallHeight = readDimension(form.get('smallHeight'))
    const largeWidth = readDimension(form.get('largeWidth'))
    const largeHeight = readDimension(form.get('largeHeight'))
    if (
      !imageType ||
      !(small instanceof File) ||
      !(large instanceof File) ||
      !isWebp(new Uint8Array(await small.slice(0, 12).arrayBuffer())) ||
      !isWebp(new Uint8Array(await large.slice(0, 12).arrayBuffer())) ||
      small.size === 0 ||
      large.size === 0 ||
      small.size > maxImageBytes ||
      large.size > maxImageBytes ||
      smallWidth === null ||
      smallHeight === null ||
      largeWidth === null ||
      largeHeight === null
    ) {
      return jsonResponse({ error: 'Foto harus memiliki file asli dan varian WebP.' }, 415)
    }

    const metadata = { id, kind: 'photo', alt, width: String(width), height: String(height) }
    await Promise.all([
      env.PHOTOS.put(`puncak/${id}-original.${imageType.extension}`, file.stream(), {
        httpMetadata: { contentType: imageType.contentType },
        customMetadata: { ...metadata, variant: 'original' },
      }),
      env.PHOTOS.put(`puncak/${id}-800.webp`, small.stream(), {
        httpMetadata: { contentType: 'image/webp' },
        customMetadata: {
          ...metadata,
          variant: '800',
          variantWidth: String(smallWidth),
          variantHeight: String(smallHeight),
        },
      }),
      env.PHOTOS.put(`puncak/${id}-1600.webp`, large.stream(), {
        httpMetadata: { contentType: 'image/webp' },
        customMetadata: {
          ...metadata,
          variant: '1600',
          variantWidth: String(largeWidth),
          variantHeight: String(largeHeight),
        },
      }),
    ])

    return jsonResponse({ id }, 201)
  }

  const poster = form.get('poster')
  const posterWidth = readDimension(form.get('posterWidth'))
  const posterHeight = readDimension(form.get('posterHeight'))
  const videoExtension =
    videoFormat === 'mov' && /\.mov$/i.test(file.name)
      ? 'mov'
      : videoFormat === 'mp4' && /\.mp4$/i.test(file.name)
        ? 'mp4'
        : null
  if (videoExtension === null) {
    return jsonResponse({ error: 'Pilih video dengan format MP4 atau MOV.' }, 415)
  }
  const videoContentType =
    videoExtension === 'mov' ? 'video/quicktime' : 'video/mp4'
  const videoError =
    videoExtension === 'mov'
      ? 'Video MOV harus H.264 atau HEVC dan maksimal 95 MB.'
      : 'Video MP4 harus H.264 faststart, maksimal 1280 px, dan menyertakan poster WebP.'
  const videoCodecs =
    videoExtension === 'mov' ? /avc1|avc3|hvc1|hev1/ : /avc1|avc3/
  const posterFieldsProvided =
    poster !== null ||
    form.get('posterWidth') !== null ||
    form.get('posterHeight') !== null
  const posterIsValid =
    poster instanceof File &&
    poster.size > 0 &&
    poster.size <= maxImageBytes &&
    posterWidth !== null &&
    posterHeight !== null &&
    isWebp(new Uint8Array(await poster.slice(0, 12).arrayBuffer()))
  const videoWithPosterTooLarge =
    poster instanceof File &&
    posterIsValid &&
    file.size + poster.size > 99 * 1024 * 1024
  const dimensionsProvided = widthValue !== null || heightValue !== null
  const dimensionsPartial =
    (width === null) !== (height === null) ||
    (dimensionsProvided && width === null && height === null)
  if (
    file.size > maxVideoBytes ||
    videoWithPosterTooLarge ||
    dimensionsPartial ||
    (width !== null && height !== null && Math.max(width, height) > 1280) ||
    !isIsoBmff(new Uint8Array(await file.slice(0, 12).arrayBuffer())) ||
    !(await isCompatibleVideo(file, videoExtension === 'mp4', videoCodecs)) ||
    (videoExtension === 'mp4' &&
      (width === null || height === null || !posterIsValid)) ||
    (videoExtension === 'mov' && posterFieldsProvided && !posterIsValid)
  ) {
    return jsonResponse(
      { error: videoError },
      415,
    )
  }

  const metadata = {
    id,
    kind: 'video',
    alt,
    ...(width !== null && height !== null
      ? { width: String(width), height: String(height) }
      : {}),
  }
  const uploads = [
    env.PHOTOS.put(`puncak/${id}-video.${videoExtension}`, file.stream(), {
      httpMetadata: { contentType: videoContentType },
      customMetadata: metadata,
    }),
  ]
  if (posterIsValid && poster instanceof File) {
    uploads.push(env.PHOTOS.put(`puncak/${id}-poster.webp`, poster.stream(), {
      httpMetadata: { contentType: 'image/webp' },
      customMetadata: {
        ...metadata,
        width: String(posterWidth),
        height: String(posterHeight),
        variant: 'poster',
      },
    }))
  }
  await Promise.all(uploads)
  return jsonResponse({ id }, 201)
}

async function uploadPhoto(request: Request, env: Env): Promise<Response> {
  const contentLength = Number(request.headers.get('Content-Length'))
  if (Number.isFinite(contentLength) && contentLength > maxImageBytes + 64 * 1024) {
    return jsonResponse({ error: 'Ukuran foto melebihi batas 15 MB.' }, 413)
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return jsonResponse({ error: 'Formulir upload tidak valid.' }, 400)
  }

  const file = form.get('file')
  const altValue = form.get('alt')
  const alt =
    altValue === null
      ? ''
      : typeof altValue === 'string'
        ? altValue.trim()
        : null
  const width = readDimension(form.get('width'))
  const height = readDimension(form.get('height'))

  if (!(file instanceof File) || file.size === 0) {
    return jsonResponse({ error: 'Pilih satu foto yang tidak kosong.' }, 400)
  }
  if (file.size > maxImageBytes) {
    return jsonResponse({ error: 'Ukuran foto melebihi batas 15 MB.' }, 413)
  }
  if (alt === null || alt.length > 180) {
    return jsonResponse({ error: 'Deskripsi foto maksimal 180 karakter.' }, 400)
  }
  if (width === null || height === null) {
    return jsonResponse({ error: 'Ukuran foto tidak terbaca. Pilih ulang fotonya.' }, 400)
  }

  const imageType = readImageType(
    new Uint8Array(await file.slice(0, 12).arrayBuffer()),
  )
  if (!imageType) {
    return jsonResponse({ error: 'Gunakan foto berformat JPG, PNG, atau WebP.' }, 415)
  }

  const key = `gallery/${crypto.randomUUID()}.${imageType.extension}`
  const photoAlt = alt || 'Foto galeri'
  await env.PHOTOS.put(key, file.stream(), {
    httpMetadata: { contentType: imageType.contentType },
    customMetadata: {
      alt: photoAlt,
      width: String(width),
      height: String(height),
    },
  })

  const photoUrl = new URL(`/images/${key}`, `https://${env.PHOTOS_HOST}`)
  return jsonResponse(
    { key, url: photoUrl.toString(), alt: photoAlt },
    201,
  )
}

async function listPhotos(env: Env): Promise<
  Array<{ key: string; alt: string; width: number; height: number }>
> {
  const photos: Array<{
    key: string
    alt: string
    width: number
    height: number
    uploaded: number
  }> = []
  let cursor: string | undefined

  do {
    const page = await env.PHOTOS.list({
      prefix: 'gallery/',
      limit: 1000,
      ...(cursor ? { cursor } : {}),
      include: ['customMetadata'],
    })

    for (const object of page.objects) {
      const metadata = object.customMetadata
      const width = Number(metadata?.width)
      const height = Number(metadata?.height)
      if (
        !galleryKeyPattern.test(object.key) ||
        !metadata?.alt ||
        !Number.isInteger(width) ||
        !Number.isInteger(height)
      ) {
        continue
      }

      photos.push({
        key: object.key,
        alt: metadata.alt,
        width,
        height,
        uploaded: object.uploaded.getTime(),
      })
    }

    if (page.truncated && !page.cursor) {
      throw new Error('R2 returned a truncated photo list without a cursor.')
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)

  return photos
    .sort((left, right) => right.uploaded - left.uploaded)
    .map(({ key, alt, width, height }) => ({ key, alt, width, height }))
}

async function serveGallery(request: Request, env: Env): Promise<Response> {
  const headers = corsHeaders(request, env)

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }

  const photos = await listPhotos(env)
  headers.set('Cache-Control', 'public, max-age=60')
  return jsonResponse({ photos }, 200, headers)
}

async function listPuncakMedia(env: Env): Promise<
  Array<{
    id: string
    type: 'photo' | 'video'
    src: string
    poster?: string
    srcSet?: string
    alt: string
    width?: number
    height?: number
    uploaded: number
  }>
> {
  const objects = new Map<string, Map<string, R2Photo>>()
  let cursor: string | undefined

  do {
    const page = await env.PHOTOS.list({
      prefix: 'puncak/',
      limit: 1000,
      ...(cursor ? { cursor } : {}),
      include: ['customMetadata'],
    })
    for (const object of page.objects) {
      const match = object.key.match(puncakKeyPattern)
      if (!match) continue
      const group = objects.get(match[1]) ?? new Map<string, R2Photo>()
      group.set(object.key.slice(match[1].length + 'puncak/'.length + 1), object)
      objects.set(match[1], group)
    }
    if (page.truncated && !page.cursor) {
      throw new Error('R2 returned a truncated Puncak list without a cursor.')
    }
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)

  const media: Array<{
    id: string
    type: 'photo' | 'video'
    src: string
    poster?: string
    srcSet?: string
    alt: string
    width?: number
    height?: number
    uploaded: number
  }> = []

  for (const [id, group] of objects) {
    const large = group.get('1600.webp')
    const small = group.get('800.webp')
    const original = [...group.values()].find((object) =>
      /-original\.(?:jpg|png|webp|heic|heif)$/i.test(object.key),
    )
    const video = group.get('video.mp4') ?? group.get('video.mov')
    const poster = group.get('poster.webp')

    if (large && small && original) {
      const metadata = large.customMetadata
      const width = Number(metadata?.width)
      const height = Number(metadata?.height)
      if (
        metadata?.kind === 'photo' &&
        Number.isInteger(width) &&
        Number.isInteger(height)
      ) {
        const baseUrl = `https://${env.PHOTOS_HOST}/images/puncak/${id}`
        const smallWidth = Number(small?.customMetadata?.variantWidth)
        const largeWidth = Number(metadata.variantWidth)
        const srcSet =
          Number.isInteger(smallWidth) &&
          Number.isInteger(largeWidth) &&
          smallWidth > 0 &&
          largeWidth > smallWidth
            ? `${baseUrl}-800.webp ${smallWidth}w, ${baseUrl}-1600.webp ${largeWidth}w`
            : `${baseUrl}-1600.webp ${Number.isInteger(largeWidth) ? largeWidth : width}w`
        media.push({
          id,
          type: 'photo',
          src: `${baseUrl}-1600.webp`,
          srcSet,
          alt: metadata.alt || 'Dokumentasi Puncak HAKRAB',
          width,
          height,
          uploaded: Math.min(
            large.uploaded.getTime(),
            small.uploaded.getTime(),
            original.uploaded.getTime(),
          ),
        })
      }
    } else if (video) {
      const metadata = video.customMetadata
      const width = Number(metadata?.width)
      const height = Number(metadata?.height)
      const hasDimensions =
        Number.isInteger(width) &&
        Number.isInteger(height) &&
        width > 0 &&
        height > 0
      const dimensionsMissing =
        metadata?.width === undefined && metadata?.height === undefined
      if (
        metadata?.kind === 'video' &&
        (hasDimensions || dimensionsMissing)
      ) {
        const baseUrl = `https://${env.PHOTOS_HOST}/images/puncak/${id}`
        media.push({
          id,
          type: 'video',
          src: `${baseUrl}-video.${video.key.endsWith('.mov') ? 'mov' : 'mp4'}`,
          ...(poster ? { poster: `${baseUrl}-poster.webp` } : {}),
          alt: metadata.alt || 'Dokumentasi Puncak HAKRAB',
          ...(hasDimensions ? { width, height } : {}),
          uploaded: poster
            ? Math.min(video.uploaded.getTime(), poster.uploaded.getTime())
            : video.uploaded.getTime(),
        })
      }
    }
  }

  return media.sort((left, right) => left.uploaded - right.uploaded)
}

async function servePuncakGallery(request: Request, env: Env): Promise<Response> {
  const headers = corsHeaders(request, env)
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }

  const media = await listPuncakMedia(env)
  headers.set('Cache-Control', 'public, max-age=60')
  return jsonResponse({ media }, 200, headers)
}

async function servePhoto(
  request: Request,
  env: Env,
  pathname: string,
): Promise<Response> {
  let key: string
  try {
    key = decodeURIComponent(pathname.slice('/images/'.length))
  } catch {
    return new Response('Not found', { status: 404 })
  }

  if (!galleryKeyPattern.test(key) && !puncakKeyPattern.test(key)) {
    return new Response('Not found', { status: 404 })
  }

  const headers = corsHeaders(request, env)
  headers.set('Accept-Ranges', 'bytes')
  headers.set('Access-Control-Expose-Headers', 'Accept-Ranges, Content-Length, Content-Range')
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('X-Content-Type-Options', 'nosniff')

  const range = request.headers.get('Range')
  if (range) {
    const match = range.match(/^bytes=(\d*)-(\d*)$/)
    if (!match || (!match[1] && !match[2])) {
      return new Response(null, { status: 416, headers })
    }
    const metadata = await env.PHOTOS.head(key)
    if (!metadata) return new Response('Not found', { status: 404 })
    const start = match[1] ? Number(match[1]) : Math.max(0, metadata.size - Number(match[2]))
    const end = match[2] && match[1] ? Number(match[2]) : metadata.size - 1
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      end < start ||
      start >= metadata.size
    ) {
      headers.set('Content-Range', `bytes */${metadata.size}`)
      return new Response(null, { status: 416, headers })
    }
    const length = Math.min(end, metadata.size - 1) - start + 1
    const media = await env.PHOTOS.get(key, { range: { offset: start, length } })
    if (!media) return new Response('Not found', { status: 404 })
    headers.set('Content-Type', media.httpMetadata?.contentType ?? 'application/octet-stream')
    headers.set('Content-Length', String(length))
    headers.set('Content-Range', `bytes ${start}-${start + length - 1}/${metadata.size}`)
    return new Response(media.body, { status: 206, headers })
  }

  if (request.method === 'HEAD') {
    const metadata = await env.PHOTOS.head(key)
    if (!metadata) return new Response('Not found', { status: 404 })
    headers.set('Content-Type', metadata.httpMetadata?.contentType ?? 'application/octet-stream')
    headers.set('Content-Length', String(metadata.size))
    return new Response(null, { headers })
  }

  const media = await env.PHOTOS.get(key)
  if (!media) return new Response('Not found', { status: 404 })
  headers.set('Content-Type', media.httpMetadata?.contentType ?? 'application/octet-stream')
  headers.set('Content-Length', String(media.size))
  return new Response(media.body, { headers })
}

function secureAssetResponse(response: Response): Response {
  const headers = new Headers(response.headers)
  headers.set('Cache-Control', 'private, no-store')
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; connect-src 'self'; img-src 'self'; style-src 'self'; script-src 'self'; worker-src 'self' blob:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'",
  )
  headers.set('Referrer-Policy', 'no-referrer')
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('X-Frame-Options', 'DENY')
  return new Response(response.body, {
    status: response.status,
    headers,
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)

    try {
      if (url.hostname === env.UPLOAD_HOST) {
        if (!(await hasValidAccessToken(request, env))) {
          return jsonResponse({ error: 'Akses ditolak.' }, 401)
        }

        if (url.pathname === '/api/upload' && request.method === 'POST') {
          return await uploadPhoto(request, env)
        }
        if (url.pathname === '/api/upload-puncak' && request.method === 'POST') {
          return await uploadPuncak(request, env)
        }

        if (url.pathname.startsWith('/api/')) {
          return jsonResponse({ error: 'Rute API tidak ditemukan.' }, 404)
        }

        if (request.method === 'GET' || request.method === 'HEAD') {
          return secureAssetResponse(await env.ASSETS.fetch(request))
        }

        return new Response('Method not allowed', {
          status: 405,
          headers: { Allow: 'GET, HEAD, POST' },
        })
      }

      if (
        url.hostname === env.PHOTOS_HOST &&
        (request.method === 'GET' || request.method === 'HEAD')
      ) {
        if (url.pathname === '/gallery.json') {
          return await serveGallery(request, env)
        }
        if (url.pathname === '/puncak.json') {
          return await servePuncakGallery(request, env)
        }
        if (url.pathname.startsWith('/images/')) {
          return await servePhoto(request, env, url.pathname)
        }
      }

      if (
        url.hostname === env.PHOTOS_HOST &&
        request.method === 'OPTIONS' &&
        (url.pathname === '/gallery.json' || url.pathname === '/puncak.json')
      ) {
        return url.pathname === '/puncak.json'
          ? await servePuncakGallery(request, env)
          : await serveGallery(request, env)
      }

      return new Response('Not found', { status: 404 })
    } catch (error) {
      console.error('Photo uploader request failed.', error)
      return jsonResponse(
        { error: 'Layanan foto sedang bermasalah. Coba lagi nanti.' },
        503,
      )
    }
  },
}
