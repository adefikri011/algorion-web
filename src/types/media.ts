export type RecapMedia = {
  id: string
  type: 'photo' | 'video'
  src: string
  poster?: string
  srcSet?: string
  alt: string
  width?: number
  height?: number
}
