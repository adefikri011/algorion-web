interface R2Photo {
  key: string
  uploaded: Date
  customMetadata?: Record<string, string>
}

interface R2PhotoBody {
  body: ReadableStream<Uint8Array>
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
  get(key: string): Promise<R2PhotoBody | null>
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
const galleryKeyPattern = /^gallery\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/i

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
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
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

  return null
}

function readDimension(value: FormDataEntryValue | null): number | null {
  if (typeof value !== 'string') return null
  const dimension = Number(value)
  return Number.isInteger(dimension) && dimension > 0 && dimension <= 20000
    ? dimension
    : null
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
    .map(({ uploaded: _uploaded, ...photo }) => photo)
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

  if (!galleryKeyPattern.test(key)) {
    return new Response('Not found', { status: 404 })
  }

  const photo = await env.PHOTOS.get(key)
  if (!photo) return new Response('Not found', { status: 404 })

  const headers = corsHeaders(request, env)
  headers.set('Content-Type', photo.httpMetadata?.contentType ?? 'application/octet-stream')
  headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  headers.set('X-Content-Type-Options', 'nosniff')
  return new Response(photo.body, { headers })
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

      if (url.hostname === env.PHOTOS_HOST && request.method === 'GET') {
        if (url.pathname === '/gallery.json') {
          return await serveGallery(request, env)
        }
        if (url.pathname.startsWith('/images/')) {
          return await servePhoto(request, env, url.pathname)
        }
      }

      if (
        url.hostname === env.PHOTOS_HOST &&
        request.method === 'OPTIONS' &&
        url.pathname === '/gallery.json'
      ) {
        return await serveGallery(request, env)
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
