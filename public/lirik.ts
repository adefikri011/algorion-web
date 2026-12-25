export interface BarisLirik {
  /** Waktu mulai baris, dalam detik. */
  waktu: number
  /** Teks baris yel-yel. */
  teks: string
  /** 'aba-aba' untuk baris non-vokal, misalnya instruksi tepuk. */
  jenis?: 'lirik' | 'aba-aba'
}

// Diisi pemilik proyek. File ini dibaca oleh plugin Vite `algorion-lirik`.
// Waktu mengikuti rekaman src/assets/jargon.mp3 (2:22). Ubah angka `waktu`
// bila perlu menyelaraskan ulang; urutan boleh tidak rapi karena akan diurutkan.
export const lirik: BarisLirik[] = [
  { waktu: 1.74, teks: 'THINK SMART, ACT TOGETHER, CREATE SOLUTIONS' },
  { waktu: 6.85, teks: 'Algorion We Are Ready?' },
  { waktu: 8.85, teks: 'We are Algorion Algorion' },
  { waktu: 15.1, teks: 'Start come to you again' },
  { waktu: 18.3, teks: 'Tetterettereret 2x' },
  { waktu: 20.76, teks: 'We are Algorion Algorion' },
  { waktu: 27.0, teks: 'Start come to you again' },
  { waktu: 30.0, teks: 'Tetterettereret 2x' },
  { waktu: 32.4, teks: 'Tepuk tiga kali', jenis: 'aba-aba' },
  { waktu: 35.44, teks: 'Hum balahum bala heya' },
  { waktu: 38.56, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 41.8, teks: 'Hum balahum bala heya' },
  { waktu: 43.66, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 46.52, teks: 'Baju hitam celana hitam' },
  { waktu: 49.02, teks: 'Bawa senjata berupa tongkat' },
  { waktu: 51.9, teks: 'Siap tempur terjun ke lumpur' },
  { waktu: 54.66, teks: 'Kalo lapar pergi ke dapur' },
  { waktu: 57.48, teks: 'Hum balahum bala heya' },
  { waktu: 60.1, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 62.7, teks: 'Hum balahum bala heya' },
  { waktu: 65.56, teks: 'Hum balahum bala heya heya hum' },
  { waktu: 67.8, teks: 'Kami dari Algorion' },
  { waktu: 70.48, teks: 'Dua tanganku respect untukmu' },
  { waktu: 73.2, teks: 'Kami dari Algorion' },
  { waktu: 76.08, teks: 'Salam respect senjataku' },
  { waktu: 78.5, teks: 'Diktara diktara diktara' },
  { waktu: 81.38, teks: 'Diktara diktara diktara' },
  { waktu: 83.8, teks: 'Algorion diktara hei' },
  { waktu: 86.8, teks: 'Kelompok paling kece' },
  { waktu: 88.86, teks: 'hei, apa kata mama, apa kata papa' },
  { waktu: 95.0, teks: 'yg boleh gk boleh manja' },
  { waktu: 98.9, teks: 'hei, apa kata mama, apa kata papa' },
  { waktu: 105.3, teks: 'yg boleh harus bahagia' },
  { waktu: 108.96, teks: 'Algorion asikin aja yu...' },
  { waktu: 112.14, teks: 'Duhh duh duhh aduh emang asik...' },
  { waktu: 115.3, teks: 'Masuk fakultas teknik...' },
  { waktu: 118.48, teks: 'Teman nyaa pada asik' },
  { waktu: 121.94, teks: 'Kating nya ganteng cantik....' },
  { waktu: 125.98, teks: 'Tak ada malam mingguan' },
  { waktu: 130.36, teks: 'kita sibuk codingan' },
  { waktu: 133.76, teks: 'Duh aduh engges cape' },
  { waktu: 136.58, teks: 'Teu kuat hayang gera sare' },
]
