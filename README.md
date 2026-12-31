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
    Countdown.tsx         Banner HAKRAB selesai + CTA "Lihat Recap"
    RecapExperience.tsx   Mesin slide dan overlay Algorion Wrapped 2026
    RecapExperience.css   Panggung 9:16, tema, transisi, dan motion recap
    StaticFallback.tsx    Diagram SVG statis untuk reduced-motion / tanpa WebGL
    SceneBoundary.tsx     Error boundary scene 3D
  scene/
    NetworkStage.tsx      Satu-satunya <Canvas> WebGL; shader jaringan; DPR <= 1,5
    networkGeometry.ts    Generator titik dan edge untuk fase morph
  hooks/usePrefersReducedMotion.ts
  hooks/usePuncakMedia.ts Memuat dokumentasi Puncak dari R2 (proxy Vite saat dev)
  index.css               Tema Tailwind (@theme), komponen, keyframes, reduced-motion
  config/site.ts          URL Instagram, ID Drive, jargon, kata kunci
  data/content.ts         Isi tiga langkah jargon
  data/wrapped2026.ts     Sumber copy, urutan, durasi, media, dan placeholder Wrapped
  data/praPhotos.ts       Inventaris foto Pra HAKRAB
  types/media.ts          Tipe media bersama (foto/video)
```

### Algorion Wrapped 2026

- Titik masuk tombol **Buka recap** di dalam banner "HAKRAB 2026 telah selesai".
- Recap tampil sebagai overlay full-screen (`position: fixed; inset: 0`) tanpa reload dan
  tanpa mengubah posisi scroll halaman.
- Panggung memakai rasio 9:16 di desktop dan layar penuh di HP.
- Mesin slide mencakup intro, placeholder angka, bab Pra HAKRAB, kolase Pra, bab Puncak,
  tumpukan foto Puncak, kuis, Top 5 momen, superlatif, dan kartu penutup. TODO kuis, momen,
  superlatif, dan angka hanya tampil saat development sampai data riil tersedia.
- Navigasi: tap sisi kiri/kanan, swipe, ArrowLeft/ArrowRight, tahan atau tombol Jeda, Space,
  progress bersegmen, serta Escape/Tutup.
- Copy, urutan, durasi, referensi aset lokal, path musik, dan TODO data berada di
  `src/data/wrapped2026.ts`. Statistik dan isi cerita tidak direkayasa.
- Slide media Wrapped hanya menampilkan foto. Kartu penutup membuat PNG 1080 x 1920 untuk
  disimpan atau dibagikan, dengan unduhan sebagai fallback Web Share API.
- Musik baru dimuat setelah interaksi pertama. Tombol suara disembunyikan bila path musik
  tidak tersedia.
- Saat dev, `/puncak.json` diproksikan Vite ke `https://photos.algorion.me` agar foto Puncak
  tetap bisa dipratinjau di localhost.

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

## Upload foto ke Cloudflare R2

Situs utama tetap di Vercel. Uploader berjalan sebagai Cloudflare Worker terpisah pada
`upload.algorion.me`; Cloudflare Access membatasi halaman dan API upload. Worker juga
menyediakan daftar dan URL foto publik melalui `photos.algorion.me`. Bucket R2 tetap privat,
Worker hanya menampilkan media yang berada di prefix `gallery/` dan `puncak/`.

Sebelum deploy:

1. Pastikan zona `algorion.me` aktif di Cloudflare, host `upload` dan `photos` memiliki DNS
   record proxied, lalu buat bucket R2 `algorion-photos`.
2. Buat aplikasi Access untuk `upload.algorion.me/*`. Pilih hanya identity provider
   **Cloudflare** dan buat policy **Allow** dengan email pengelola tepat pada **Include**.
   Jangan gunakan **Everyone**. `photos.algorion.me` tetap publik dan tidak perlu aplikasi
   Access. Aplikasi Access tidak dibuat otomatis oleh kode Worker. Catat team domain sebagai
   issuer dan audience tag aplikasi.
3. Pastikan Wrangler terhubung ke akun Cloudflare yang memiliki bucket dan zona:
   `npx wrangler whoami`. Jika berbeda, jalankan `npx wrangler login` dan masuk ke akun yang
   benar. `account_id` di `wrangler.upload.jsonc` mengunci Worker ke akun bucket.
4. Ganti `ACCESS_ISSUER` di `wrangler.upload.jsonc` dengan issuer Access, lalu deploy:
   `npx wrangler@latest deploy --config wrangler.upload.jsonc`.
5. Setelah deploy pertama, simpan audience tag aplikasi dan email pengelola sebagai Worker
   secrets:

   ```sh
   npx wrangler@latest secret put ACCESS_AUD --config wrangler.upload.jsonc
   npx wrangler@latest secret put ALLOWED_EMAIL --config wrangler.upload.jsonc
   ```

6. Situs utama otomatis membaca `https://photos.algorion.me/gallery.json` saat halaman
   dibuka, dan memperbarui daftar saat tab kembali aktif atau paling lama setiap 30 detik.
   `VITE_PUBLIC_GALLERY_URL` di Vercel hanya diperlukan jika memakai endpoint galeri lain.

Access menolak semua email kecuali yang diizinkan. Worker juga memeriksa tanda tangan JWT,
audience, issuer, masa berlaku, dan email sebelum menyajikan uploader atau menerima upload.
Jangan menaruh Access secrets atau kredensial R2 di frontend atau repository.

Uploader menerima JPG, PNG, WebP, HEIC, dan HEIF sampai 15 MB per foto. HEIC/HEIF dikonversi
secara lokal di browser menjadi JPG sebelum dikirim. Deskripsi foto opsional; jika dikosongkan,
gambar mendapat deskripsi alternatif umum "Foto galeri". Foto yang diunggah muncul di
lightbox galeri publik; tautan fotonya memang dapat
dibuka siapa pun. Jika DNS `algorion.me` belum dikelola Cloudflare, hostname Worker dan Access
perlu disiapkan di Cloudflare sebelum fitur ini dapat dipakai.

Bagian **Dokumentasi Puncak HAKRAB** pada halaman uploader menerima beberapa foto/video
sekaligus lewat pemilih berkas atau drag-and-drop. Foto disimpan bersama berkas aslinya dan
dibuatkan varian WebP 800 px serta 1600 px dengan orientasi gambar diterapkan; aset masuk ke
prefix R2 `puncak/`. Foto dari prefix ini tampil di Wrapped; video tetap tersimpan, tetapi
Wrapped hanya menampilkan foto. Prefix R2 dibuat saat upload pertama. Video MP4 H.264 harus
memiliki sisi terpanjang maksimal 1280 px, memakai `faststart`,
dan berukuran maksimal 95 MB. MOV H.264/HEVC dibatasi 95 MB. MOV yang tak dapat dibaca browser
diunggah tanpa poster dan pemeriksaan dimensi; pemutaran MOV/HEVC bergantung browser. Uploader
memeriksa format dan codec, membuat poster WebP jika browser dapat membaca video, dan tidak
mentranskode video. Berkas video disimpan apa adanya dan tidak ada endpoint penghapusan.

Halaman uploader memiliki dua tujuan terpisah: **Galeri** mengunggah ke `gallery/`, sedangkan
**Dokumentasi Puncak HAKRAB** mengunggah ke `puncak/`. Keduanya mendukung drag-and-drop dan
pemilih berkas. Foto Pra HAKRAB di situs tetap memakai aset yang sudah ada dan tidak berubah
ketika mengunggah ke salah satu tujuan tersebut. Setelah mengubah halaman uploader, deploy
ulang Worker agar perubahan terlihat di `upload.algorion.me`.

## Catatan pengujian

Diverifikasi dengan Chrome headless (CDP) pada lebar 360, 390, 430, dan 1440 px, DPR 2
(mobile), serta mode `prefers-reduced-motion`: tanpa error konsol dan tanpa scroll horizontal.
