# ALGORION IV | Web Profil Kelompok

Situs profil kelompok **ALGORION IV**: hero dengan jaringan 3D, jargon kelompok,
panggung yel-yel dengan lirik bertimestamp, video Google Drive, dan tautan Instagram.

Dibangun dengan React 19, TypeScript, Vite, Tailwind CSS 4, Three.js, dan
`@react-three/fiber`. Seluruh grafis 3D memakai **satu canvas WebGL** dengan fallback SVG
statis bila WebGL tidak tersedia atau `prefers-reduced-motion` aktif.

## Menjalankan

Butuh Node.js 20+ (diuji pada Node 24).

```bash
npm install
npm run dev       # server pengembangan
npm run lint      # ESLint
npm run build     # type-check + build produksi ke dist/
npm run preview   # menyajikan hasil build
```

## Menyunting lirik yel-yel

Lirik dan waktu barisnya ada di [`public/lirik.ts`](public/lirik.ts), dibaca oleh plugin Vite
`algorion-lirik` di `vite.config.ts` dan diimpor sebagai `virtual:lirik`.

```ts
export interface BarisLirik {
  waktu: number                    // detik mulai baris
  teks: string                     // isi baris
  jenis?: 'lirik' | 'aba-aba'      // 'aba-aba' untuk baris non-vokal (mis. instruksi tepuk)
}
```

- `waktu` mengikuti rekaman `src/assets/jargon.mp3` (durasi 2:22).
- Urutan baris tidak harus rapi; daftar akan diurutkan berdasarkan `waktu`.
- Baris aktif disorot mengikuti `currentTime` audio; baris `aba-aba` tampil dengan gaya berbeda.
- Saat `npm run dev`, perubahan pada `public/lirik.ts` memicu reload otomatis. Setelah
  `npm run build`, jalankan ulang build agar perubahan ikut terdistribusi.
- Jika audio diganti, perbarui juga `audioDurationFallback` di `src/config/site.ts`.

## Aset dan konten

| Aset | Lokasi | Catatan |
| --- | --- | --- |
| Logo (tampil) | `src/assets/logo.webp` | Versi lossless dari `logo.png`; tidak digambar ulang/diwarnai ulang |
| Logo (sumber) | `src/assets/logo.png` | Dipertahankan sebagai master, tidak diimpor langsung |
| Favicon | `public/favicon.png`, `public/apple-touch-icon.png` | Diturunkan dari logo |
| Pratinjau tautan | `public/og-algorion.jpg` | Gambar Open Graph/Twitter, 1200x630 |
| Audio yel-yel | `src/assets/jargon.mp3` | Tidak dimuat sampai pengunjung menekan putar |
| Lagu rekap | `public/everything_u_are.mp3` | Diputar otomatis saat Rekap Kami terlihat, dijeda saat keluar bagian |
| Foto galeri | `src/assets/img/image{1..13}-{800,1400}.webp` | Varian responsif untuk galeri |
| Logo HMTI dan HAKRAB | `src/assets/img/logo_hmti.png`, `logo_hakrab.png` | Dipakai apa adanya |

Teks langkah jargon ada di `src/data/content.ts`. URL Instagram, ID video Google Drive,
jargon, dan kata kunci berada di `src/config/site.ts`.

## Embed video Google Drive

Video memakai iframe `/preview` milik Google Drive yang **baru dibuat setelah** pengunjung
menekan tombol putar (tidak ada autoplay, tidak ada permintaan ke Drive saat halaman dimuat).

- ID file diatur lewat `siteConfig.video.fileId` di `src/config/site.ts`.
- URL embed: `https://drive.google.com/file/d/<ID>/preview`.
- URL cadangan: `https://drive.google.com/file/d/<ID>/view`.
- File Drive harus dapat diakses publik. Jika berubah menjadi privat, iframe akan kosong dan
  tautan cadangan tetap tersedia.
- Batasan `allow` pada iframe: `fullscreen; encrypted-media; picture-in-picture`.

## Arsitektur singkat

```
src/
  App.tsx                 Orkestrasi status scene (live/gagal), lazy-load 3D
  components/
    SiteHeader.tsx        Header, navigasi aktif, menu HP layar penuh
    HeroBirth.tsx         Anchor hero, judul, jargon, fallback SVG
    ProcessSteps.tsx      Tiga langkah jargon: THINK SMART, ACT TOGETHER, CREATE SOLUTIONS
    YellStage.tsx         Pemutar audio + lirik bertimestamp (virtual:lirik)
    CinemaSection.tsx     Tombol putar video, lalu iframe Drive
    ClosingSection.tsx    Penutup dan tautan Instagram
    StaticFallback.tsx    Diagram SVG statis untuk reduced-motion / tanpa WebGL
    SceneBoundary.tsx     Error boundary scene 3D
  scene/
    NetworkStage.tsx      Satu-satunya <Canvas> WebGL; shader jaringan; DPR <= 1,5
    networkGeometry.ts    Generator titik dan edge untuk fase morph
  hooks/usePrefersReducedMotion.ts
  index.css               Tema Tailwind (@theme), komponen, keyframes, reduced-motion
  config/site.ts          URL Instagram, ID Drive, jargon, kata kunci
  data/content.ts         Isi tiga langkah jargon
```

### Perilaku penting

- **Satu canvas WebGL.** `NetworkStage` di-`lazy`, hanya dirender bila
  `prefers-reduced-motion` tidak aktif.
- **Hemat daya.** `frameloop` hanya `'always'` saat `#panggung` terlihat di viewport dan tab
  aktif; di luar itu berhenti (`'never'`). DPR dibatasi `min(devicePixelRatio, 1.5)`.
- **Fallback.** `prefers-reduced-motion`, WebGL tidak tersedia, chunk 3D gagal dimuat,
  error runtime, `webglcontextlost`, atau timeout 9 detik akan beralih ke diagram SVG statis.
- **Tanpa autoplay.** Audio tidak punya `src` sampai tombol putar ditekan; iframe Drive tidak
  dibuat sampai tombol putar video diklik. Menggeser progres audio sebelum diputar akan
  menyimpan posisi dan menerapkannya saat mulai diputar.
- **Aksesibilitas.** Menu HP adalah dialog modal (scroll terkunci, fokus terperangkap, Esc
  menutup); target sentuh minimal 44 px; tidak ada scroll horizontal sejak lebar 360 px.
- **Palet.** Biru `#215C9E`, biru tua `#03435E`, emas `#F1AF03`, putih `#FFFFFF`.

## Catatan pengujian

Diverifikasi dengan Chrome headless (CDP) pada lebar 360, 390, 430, dan 1440 px, DPR 2
(mobile), serta mode `prefers-reduced-motion`: tanpa error konsol dan tanpa scroll horizontal.
