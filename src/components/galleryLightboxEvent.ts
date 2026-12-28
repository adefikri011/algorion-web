export type GalleryLightboxPhoto = {
  src: string
  srcSet?: string
  alt: string
  width?: number
  height?: number
}

export type GalleryLightboxRequest = {
  photos: GalleryLightboxPhoto[]
  index: number
  opener: HTMLButtonElement
}

export const GALLERY_LIGHTBOX_EVENT = 'hakrab:open-gallery-lightbox'
