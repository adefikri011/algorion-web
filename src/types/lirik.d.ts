declare module 'virtual:lirik' {
  export type JenisBaris = 'lirik' | 'aba-aba'

  export interface BarisLirik {
    /** Waktu mulai baris, dalam detik. */
    waktu: number
    /** Teks yang tampil di panggung. */
    teks: string
    /** 'aba-aba' untuk baris non-vokal seperti tepuk tangan. */
    jenis?: JenisBaris
  }

  export const lirik: BarisLirik[]
}
