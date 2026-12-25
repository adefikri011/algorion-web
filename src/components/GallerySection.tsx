import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

const photos = Array.from({ length: 13 }, (_, index) => ({
  src: new URL(`../assets/img/image${index + 1}.jpeg`, import.meta.url).href,
  alt: `Foto kegiatan ALGORION ${index + 1}`,
}))

export function GallerySection() {
  const [selected, setSelected] = useState<number | null>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (selected === null) return
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [selected])

  return (
    <section id="galeri" className="gallery" aria-labelledby="galeri-title">
      <div className="gallery__inner">
        <header className="gallery__head">
          <h2 id="galeri-title" className="section-title">Galeri</h2>
        </header>
        <div className="gallery__grid">
          {photos.map((photo, index) => (
            <button
              type="button"
              className="gallery__item"
              key={photo.src}
              onClick={() => setSelected(index)}
              aria-label={`Buka foto ${index + 1}`}
            >
              <img
                src={photo.src}
                alt={photo.alt}
                width="3120"
                height="4160"
                loading="lazy"
              />
            </button>
          ))}
        </div>
      </div>

      {selected !== null && (
        <div
          className="gallery__lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Foto ${selected + 1}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelected(null)
          }}
        >
          <button
            ref={closeRef}
            type="button"
            className="gallery__close"
            aria-label="Tutup foto"
            onClick={() => setSelected(null)}
          >
            <X size={24} strokeWidth={2.2} aria-hidden="true" />
          </button>
          <img
            src={photos[selected].src}
            alt={photos[selected].alt}
            width="3120"
            height="4160"
          />
        </div>
      )}
    </section>
  )
}
