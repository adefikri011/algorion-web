export interface StepContent {
  judul: string
  baris: readonly [string, string]
  isi: string
}

export const steps: readonly StepContent[] = [
  {
    judul: 'THINK SMART',
    baris: ['THINK', 'SMART'],
    isi: 'Logika dulu. Susun langkah, uji kemungkinan, cari pola.',
  },
  {
    judul: 'ACT TOGETHER',
    baris: ['ACT', 'TOGETHER'],
    isi: 'Satu simpul tidak cukup. Kumpulkan tenaga, satukan arah.',
  },
  {
    judul: 'CREATE SOLUTIONS',
    baris: ['CREATE', 'SOLUTIONS'],
    isi: 'Garis yang tersambung menjadi bentuk utuh yang bisa dipakai.',
  },
]
