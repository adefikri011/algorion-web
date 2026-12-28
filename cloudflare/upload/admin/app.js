const maxImageBytes = 15 * 1024 * 1024
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
let heicConverterPromise

const uploadForm = document.querySelector('#upload-form')
const photoInput = document.querySelector('#photos')
const photoFields = document.querySelector('#photo-fields')
const submitButton = document.querySelector('#submit-button')
const statusMessage = document.querySelector('#status')
const results = document.querySelector('#results')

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
