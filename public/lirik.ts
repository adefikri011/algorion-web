export interface BarisLirik {
  /** Waktu mulai baris, dalam detik. */
  waktu: number
  /** Teks baris yel-yel. */
  teks: string
  /** 'aba-aba' untuk baris non-vokal, misalnya instruksi tepuk. */
  jenis?: 'lirik' | 'aba-aba'
}

// Diisi pemilik proyek. File ini dibaca oleh plugin Vite `algorion-lirik`.
// Waktu mengikuti rekaman public/yelyel_algorion_rombongan.mp3 (2:20). Ubah angka `waktu`
// bila perlu menyelaraskan ulang; urutan boleh tidak rapi karena akan diurutkan.
export const lirik: BarisLirik[] = [
  { waktu: 1.721, teks: 'THINK SMART, ACT TOGETHER, CREATE SOLUTIONS' },
  { waktu: 6.776, teks: 'Algorion We Are Ready?' },
  { waktu: 8.755, teks: 'We are Algorion Algorion' },
  { waktu: 14.938, teks: 'Start come to you again' },
  { waktu: 18.103, teks: 'Tetterettereret 2x' },
  { waktu: 20.537, teks: 'We are Algorion Algorion' },
  { waktu: 26.710, teks: 'Start come to you again' },
  { waktu: 29.678, teks: 'Tetterettereret 2x' },
  { waktu: 32.052, teks: 'Tepuk tiga kali', jenis: 'aba-aba' },
  { waktu: 35.059, teks: 'Hum balahum bala heya' },
  { waktu: 38.146, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 41.351, teks: 'Hum balahum bala heya' },
  { waktu: 43.191, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 46.020, teks: 'Baju hitam celana hitam' },
  { waktu: 48.494, teks: 'Bawa senjata berupa tongkat' },
  { waktu: 51.343, teks: 'Siap tempur terjun ke lumpur' },
  { waktu: 54.073, teks: 'Kalo lapar pergi ke dapur' },
  { waktu: 56.863, teks: 'Hum balahum bala heya' },
  { waktu: 59.455, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 62.027, teks: 'Hum balahum bala heya' },
  { waktu: 64.856, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 67.072, teks: 'Kami dari Algorion' },
  { waktu: 69.723, teks: 'Dua tanganku respect untukmu' },
  { waktu: 72.414, teks: 'Kami dari Algorion' },
  { waktu: 75.263, teks: 'Salam respect senjataku' },
  { waktu: 77.657, teks: 'Diktara diktara diktara' },
  { waktu: 80.506, teks: 'Diktara diktara diktara' },
  { waktu: 82.900, teks: 'Algorion diktara hei' },
  { waktu: 85.868, teks: 'Kelompok paling kece' },
  { waktu: 87.906, teks: 'hei, apa kata mama, apa kata papa' },
  { waktu: 93.980, teks: 'yg boleh gk boleh manja' },
  { waktu: 97.838, teks: 'hei, apa kata mama, apa kata papa' },
  { waktu: 104.169, teks: 'yg boleh harus bahagia' },
  { waktu: 107.790, teks: 'Algorion asikin aja yu...' },
  { waktu: 110.936, teks: 'Duhh duh duhh aduh emang asik...' },
  { waktu: 114.062, teks: 'Masuk fakultas teknik...' },
  { waktu: 117.208, teks: 'Teman nyaa pada asik' },
  { waktu: 120.630, teks: 'Kating nya ganteng cantik....' },
  { waktu: 124.627, teks: 'Tak ada malam mingguan' },
  { waktu: 128.960, teks: 'kita sibuk codingan' },
  { waktu: 132.323, teks: 'Duh aduh engges cape' },
  { waktu: 135.113, teks: 'Teu kuat hayang gera sare' },
]
