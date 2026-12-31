const maxImageBytes = 15 * 1024 * 1024
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
let heicConverterPromise

class VideoDecodeError extends Error {
  constructor() {
    super(
      'Browser ini tidak dapat membaca video untuk membuat poster. Ekspor sebagai MP4 H.264 lalu coba lagi.',
    )
  }
}

const uploadForm = document.querySelector('#upload-form')
const photoInput = document.querySelector('#photos')
const photoFields = document.querySelector('#photo-fields')
const submitButton = document.querySelector('#submit-button')
const statusMessage = document.querySelector('#status')
const results = document.querySelector('#results')
const puncakForm = document.querySelector('#puncak-upload-form')
const puncakInput = document.querySelector('#puncak-files')
const puncakSelection = document.querySelector('#puncak-selection')
const puncakSubmitButton = document.querySelector('#puncak-submit-button')
const puncakStatusMessage = document.querySelector('#puncak-status')
const puncakResults = document.querySelector('#puncak-results')

function isHeicFile(file) {
  return /\.(?:heic|heif)$/i.test(file.name) ||
    file.type === 'image/heic' ||
    file.type === 'image/heif'
}

function isImageFile(file) {
  return isHeicFile(file) || allowedTypes.has(file.type)
}

function getVideoFormat(file) {
  if (/\.mov$/i.test(file.name)) return 'mov'
  if (/\.mp4$/i.test(file.name)) return 'mp4'
  if (file.type === 'video/quicktime') return 'mov'
  if (file.type === 'video/mp4') return 'mp4'
  return null
}

function setInputFiles(input, files) {
  const transfer = new DataTransfer()
  for (const file of files) transfer.items.add(file)
  input.files = transfer.files
  input.dispatchEvent(new Event('change', { bubbles: true }))
}

function setupDropzone(input) {
  const dropzone = input.closest('.upload-dropzone')
  if (!dropzone) throw new Error('Area seret berkas tidak ditemukan.')

  let dragDepth = 0
  const hasFiles = (event) =>
    Array.from(event.dataTransfer?.types ?? []).includes('Files')

  dropzone.addEventListener('dragenter', (event) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    dragDepth += 1
    dropzone.classList.add('is-dragging')
  })

  dropzone.addEventListener('dragover', (event) => {
    if (!hasFiles(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  })

  dropzone.addEventListener('dragleave', (event) => {
    if (!hasFiles(event)) return
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) dropzone.classList.remove('is-dragging')
  })

  dropzone.addEventListener('drop', (event) => {
    if (!event.dataTransfer?.files.length) return
    event.preventDefault()
    dragDepth = 0
    dropzone.classList.remove('is-dragging')
    if (input.disabled) return

    try {
      setInputFiles(input, event.dataTransfer.files)
    } catch (error) {
      console.error('Berkas hasil seret tidak dapat dipilih.', error)
      const message =
        input === puncakInput ? puncakStatusMessage : statusMessage
      message.textContent =
        'Browser tidak dapat menerima seret berkas. Gunakan tombol pilih berkas.'
    }
  })
}

function renderPuncakSelection() {
  const files = [...puncakInput.files]
  puncakSelection.replaceChildren()
  puncakSubmitButton.disabled = files.length === 0

  if (files.length === 0) {
    const empty = document.createElement('li')
    empty.textContent = 'Pilih foto atau video untuk mulai.'
    puncakSelection.append(empty)
    return
  }

  files.forEach((file) => {
    const item = document.createElement('li')
    item.textContent = file.name
    puncakSelection.append(item)
  })
}

function addPuncakResult(fileName, url, note) {
  const item = document.createElement('li')
  item.className = 'result-item'
  const link = document.createElement('a')
  link.className = 'result-link'
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = fileName
  item.append(link)
  if (note) {
    const description = document.createElement('span')
    description.className = 'result-note'
    description.textContent = note
    item.append(description)
  }
  puncakResults.append(item)
}

function addPuncakFailure(fileName, message) {
  const item = document.createElement('li')
  item.className = 'result-item'
  item.textContent = `${fileName}: ${message}`
  puncakResults.append(item)
}

async function toWebp(canvas, fileName) {
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result)
        else reject(new Error('Foto tidak dapat dikompres ke WebP.'))
      },
      'image/webp',
      0.84,
    )
  })
  if (blob.type !== 'image/webp') {
    throw new Error('Browser tidak menghasilkan WebP.')
  }
  return new File([blob], fileName, { type: 'image/webp' })
}

async function preparePhoto(file) {
  let bitmapSource = file
  if (isHeicFile(file)) {
    puncakStatusMessage.textContent = `Membaca orientasi ${file.name}...`
    const heicTo = await loadHeicConverter()
    try {
      bitmapSource = await heicTo({
        blob: file,
        type: 'image/jpeg',
        quality: 0.92,
      })
    } catch (error) {
      console.error(`Foto HEIC tidak dapat dibaca: ${file.name}`, error)
      throw new Error('Foto HEIC tidak dapat dibaca. Pastikan file tidak rusak.')
    }
  }

  const bitmap = await createImageBitmap(bitmapSource, {
    imageOrientation: 'from-image',
  })
  const sourceWidth = bitmap.width
  const sourceHeight = bitmap.height
  const createVariant = async (targetWidth) => {
    const scale = Math.min(1, targetWidth / sourceWidth)
    const width = Math.max(1, Math.round(sourceWidth * scale))
    const height = Math.max(1, Math.round(sourceHeight * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas foto tidak dapat disiapkan.')
    context.drawImage(bitmap, 0, 0, width, height)
    const variant = await toWebp(canvas, `${file.name}-${width}.webp`)
    return { file: variant, width, height }
  }

  try {
    return {
      width: sourceWidth,
      height: sourceHeight,
      small: await createVariant(800),
      large: await createVariant(1600),
    }
  } finally {
    bitmap.close()
  }
}

async function isCompatibleVideo(file, requireFastStart, codecs) {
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
    const boxType = new TextDecoder().decode(header.subarray(4, 8))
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

async function preparePoster(file) {
  const url = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.muted = true
  video.preload = 'metadata'
  video.playsInline = true

  try {
    const metadataLoaded = new Promise((resolve, reject) => {
      video.addEventListener('loadedmetadata', resolve, { once: true })
      video.addEventListener(
        'error',
        () => reject(new VideoDecodeError()),
        { once: true },
      )
    })
    video.src = url
    await metadataLoaded
    const width = video.videoWidth
    const height = video.videoHeight
    if (!width || !height || Math.max(width, height) > 1280) {
      throw new Error('Dimensi video harus maksimal 1280 px.')
    }
    const frameLoaded = new Promise((resolve, reject) => {
      video.addEventListener('loadeddata', resolve, { once: true })
      video.addEventListener(
        'error',
        () => reject(new VideoDecodeError()),
        { once: true },
      )
    })
    await frameLoaded

    const scale = Math.min(1, 800 / width)
    const posterWidth = Math.max(1, Math.round(width * scale))
    const posterHeight = Math.max(1, Math.round(height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = posterWidth
    canvas.height = posterHeight
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas poster tidak dapat disiapkan.')
    context.drawImage(video, 0, 0, posterWidth, posterHeight)
    return {
      width,
      height,
      posterWidth,
      posterHeight,
      poster: await toWebp(canvas, `${file.name}-poster.webp`),
    }
  } finally {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

async function uploadPuncakFile(file, index, total) {
  const formData = new FormData()
  let uploadNote = ''
  formData.append('file', file)

  if (isImageFile(file)) {
    if (file.size > maxImageBytes) {
      throw new Error('Ukuran foto asli melebihi batas 15 MB.')
    }
    const prepared = await preparePhoto(file)
    formData.append('kind', 'photo')
    formData.append('width', String(prepared.width))
    formData.append('height', String(prepared.height))
    formData.append('small', prepared.small.file)
    formData.append('large', prepared.large.file)
    formData.append('smallWidth', String(prepared.small.width))
    formData.append('smallHeight', String(prepared.small.height))
    formData.append('largeWidth', String(prepared.large.width))
    formData.append('largeHeight', String(prepared.large.height))
  } else if (getVideoFormat(file)) {
    const format = getVideoFormat(file)
    if (file.size > 95 * 1024 * 1024) {
      throw new Error('Ukuran video melebihi batas 95 MB.')
    }
    const codecs = format === 'mov' ? /avc1|avc3|hvc1|hev1/ : /avc1|avc3/
    if (!(await isCompatibleVideo(file, format === 'mp4', codecs))) {
      throw new Error(
        format === 'mp4'
          ? 'Video MP4 harus H.264 dengan faststart. Kompres dan ekspor ulang sebelum upload.'
          : 'Video MOV harus memakai H.264 atau HEVC. Codec lain belum didukung.',
      )
    }
    let prepared
    try {
      prepared = await preparePoster(file)
    } catch (error) {
      if (format !== 'mov' || !(error instanceof VideoDecodeError)) throw error
      console.warn(`Poster dilewati untuk video MOV ${file.name}.`, error)
      uploadNote =
        'Terunggah tanpa poster. Pemutaran bergantung dukungan browser/perangkat.'
    }
    formData.append('kind', 'video')
    formData.append('videoFormat', format)
    if (prepared) {
      formData.append('width', String(prepared.width))
      formData.append('height', String(prepared.height))
      formData.append('poster', prepared.poster)
      formData.append('posterWidth', String(prepared.posterWidth))
      formData.append('posterHeight', String(prepared.posterHeight))
    }
  } else {
    throw new Error(
      'Gunakan foto JPG, PNG, WebP, HEIC, HEIF, atau video MP4/MOV.',
    )
  }

  puncakStatusMessage.textContent = `Mengunggah dokumentasi ${index} dari ${total}...`
  const response = await fetch('/api/upload-puncak', {
    method: 'POST',
    body: formData,
  })
  const contentType = response.headers.get('Content-Type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error('Sesi login berakhir. Muat ulang halaman dan masuk kembali.')
  }
  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.error ?? 'Dokumentasi gagal diunggah.')
  }

  const videoFormat = getVideoFormat(file)
  const mediaUrl = videoFormat
    ? `https://photos.algorion.me/images/puncak/${result.id}-video.${videoFormat}`
    : `https://photos.algorion.me/images/puncak/${result.id}-1600.webp`
  addPuncakResult(file.name, mediaUrl, uploadNote)
}

puncakInput.addEventListener('change', () => {
  puncakStatusMessage.textContent = ''
  puncakResults.replaceChildren()
  renderPuncakSelection()
})
setupDropzone(puncakInput)

puncakForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const files = [...puncakInput.files]
  if (files.length === 0) {
    puncakStatusMessage.textContent = 'Pilih foto atau video yang ingin diunggah.'
    return
  }

  puncakSubmitButton.disabled = true
  puncakInput.disabled = true
  puncakResults.replaceChildren()
  let uploadedCount = 0
  let failedCount = 0
  for (const [index, file] of files.entries()) {
    try {
      await uploadPuncakFile(file, index + 1, files.length)
      uploadedCount += 1
    } catch (error) {
      failedCount += 1
      const message = error instanceof Error ? error.message : 'Dokumentasi gagal diunggah.'
      addPuncakFailure(file.name, message)
    }
  }

  puncakInput.disabled = false
  puncakSubmitButton.disabled = false
  puncakStatusMessage.textContent =
    failedCount === 0
      ? `${uploadedCount} berkas berhasil diunggah ke dokumentasi Puncak.`
      : `${uploadedCount} berhasil, ${failedCount} gagal. Periksa pesan pada daftar.`
})

function renderPhotoFields() {
  const files = [...photoInput.files]
  photoFields.replaceChildren()
  submitButton.disabled = files.length === 0

  if (files.length === 0) {
    const empty = document.createElement('p')
    empty.className = 'empty-selection'
    empty.textContent = 'Pilih satu atau beberapa foto untuk mulai.'
    photoFields.append(empty)
    return
  }

  files.forEach((file, index) => {
    const fieldset = document.createElement('fieldset')
    const legend = document.createElement('legend')
    const label = document.createElement('label')
    const description = document.createElement('textarea')
    const id = `photo-description-${index}`

    legend.textContent = file.name
    label.htmlFor = id
    label.textContent = 'Deskripsi foto (opsional)'
    description.id = id
    description.name = `description-${index}`
    description.maxLength = 180
    description.placeholder = 'Jelaskan isi foto untuk galeri'

    fieldset.append(legend, label, description)
    photoFields.append(fieldset)
  })
}

function addResult(fileName, url) {
  const item = document.createElement('li')
  item.className = 'result-item'

  const link = document.createElement('a')
  link.className = 'result-link'
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.textContent = fileName

  const copyButton = document.createElement('button')
  copyButton.className = 'copy-button'
  copyButton.type = 'button'
  copyButton.textContent = 'Salin URL'
  copyButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(url)
      statusMessage.textContent = `URL ${fileName} berhasil disalin.`
    } catch (error) {
      console.error('URL foto tidak dapat disalin.', error)
      statusMessage.textContent = 'Gagal menyalin URL. Buka tautan lalu salin dari bilah alamat.'
    }
  })

  item.append(link, copyButton)
  results.append(item)
}

function addFailure(fileName, message) {
  const item = document.createElement('li')
  item.className = 'result-item'
  item.textContent = `${fileName}: ${message}`
  results.append(item)
}

async function uploadOne(file, alt, index, total) {
  const isHeic = /\.(?:heic|heif)$/i.test(file.name) ||
    file.type === 'image/heic' ||
    file.type === 'image/heif'
  if (!isHeic && !allowedTypes.has(file.type)) {
    throw new Error('Gunakan foto berformat JPG, PNG, WebP, HEIC, atau HEIF.')
  }
  if (file.size > maxImageBytes) {
    throw new Error('Ukuran foto melebihi batas 15 MB.')
  }

  let uploadFile = file
  if (isHeic) {
    statusMessage.textContent = `Mengonversi ${file.name} ke JPG...`
    const heicTo = await loadHeicConverter()
    let converted
    try {
      converted = await heicTo({
        blob: file,
        type: 'image/jpeg',
        quality: 0.9,
      })
    } catch (error) {
      console.error(`Foto HEIC tidak dapat dikonversi: ${file.name}`, error)
      throw new Error('Foto HEIC tidak dapat dikonversi. Pastikan file tidak rusak.')
    }

    if (!(converted instanceof Blob) || converted.type !== 'image/jpeg') {
      throw new Error('Konversi HEIC tidak menghasilkan foto JPG.')
    }
    if (converted.size > maxImageBytes) {
      throw new Error('Hasil konversi melebihi batas 15 MB.')
    }
    uploadFile = new File(
      [converted],
      file.name.replace(/\.(?:heic|heif)$/i, '.jpg'),
      { type: 'image/jpeg', lastModified: file.lastModified },
    )
  }

  const bitmap = await createImageBitmap(uploadFile)
  const formData = new FormData()
  formData.append('file', uploadFile)
  formData.append('alt', alt)
  formData.append('width', String(bitmap.width))
  formData.append('height', String(bitmap.height))
  bitmap.close()

  statusMessage.textContent = `Mengunggah foto ${index} dari ${total}...`
  const response = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  })

  const contentType = response.headers.get('Content-Type') ?? ''
  if (!contentType.includes('application/json')) {
    throw new Error('Sesi login berakhir. Muat ulang halaman dan masuk kembali.')
  }

  const result = await response.json()
  if (!response.ok) {
    throw new Error(result.error ?? 'Foto gagal diunggah.')
  }

  addResult(file.name, result.url)
}

function loadHeicConverter() {
  if (!heicConverterPromise) {
    heicConverterPromise = import('/heic-to-csp.js')
      .then(({ heicTo }) => heicTo)
      .catch((error) => {
        heicConverterPromise = undefined
        console.error('Konverter HEIC gagal dimuat.', error)
        throw new Error('Konverter HEIC gagal dimuat. Coba muat ulang halaman.')
      })
  }

  return heicConverterPromise
}

photoInput.addEventListener('change', () => {
  statusMessage.textContent = ''
  results.replaceChildren()
  renderPhotoFields()
})
setupDropzone(photoInput)

renderPuncakSelection()

uploadForm.addEventListener('submit', async (event) => {
  event.preventDefault()
  const files = [...photoInput.files]
  const descriptions = [...photoFields.querySelectorAll('textarea')]

  if (files.length === 0 || descriptions.length !== files.length) {
    statusMessage.textContent = 'Pilih foto yang ingin diunggah.'
    return
  }

  submitButton.disabled = true
  photoInput.disabled = true
  results.replaceChildren()
  let uploadedCount = 0
  let failedCount = 0

  for (const [index, file] of files.entries()) {
    try {
      await uploadOne(
        file,
        descriptions[index].value.trim(),
        index + 1,
        files.length,
      )
      uploadedCount += 1
    } catch (error) {
      failedCount += 1
      const message =
        error instanceof Error ? error.message : 'Foto gagal diunggah.'
      addFailure(file.name, message)
    }
  }

  photoInput.disabled = false
  submitButton.disabled = false
  statusMessage.textContent =
    failedCount === 0
      ? `${uploadedCount} foto berhasil diunggah.`
      : `${uploadedCount} foto berhasil, ${failedCount} gagal. Periksa pesan pada daftar.`
})

renderPhotoFields()
