import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { lirik as lirikMentah } from 'virtual:lirik'
import { audioDurationFallback, keywords } from '../config/site'

function formatWaktu(detik: number): string {
  if (!Number.isFinite(detik) || detik < 0) return '0:00'
  const bulat = Math.floor(detik)
  const menit = Math.floor(bulat / 60)
  const sisa = bulat % 60
  return `${menit}:${String(sisa).padStart(2, '0')}`
}

function cariBaris(waktu: number, baris: { waktu: number }[]): number {
  let hasil = 0
  for (let i = 0; i < baris.length; i += 1) {
    if (waktu >= baris[i].waktu) hasil = i
  }
  return hasil
}

function kataKunciAktif(teks: string): string | null {
  const upper = teks.toUpperCase()
  for (const kata of keywords) {
    if (upper.includes(kata)) return kata
  }
  return null
}

export function YellStage() {
  const baris = useMemo(
    () => [...lirikMentah]
      .sort((a, b) => a.waktu - b.waktu),
    [],
  )
  const adaLirik = baris.length > 0

  const audioRef = useRef<HTMLAudioElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const rangeRef = useRef<HTMLInputElement>(null)
  const lyricsRef = useRef<HTMLDivElement>(null)
  const currentLineRef = useRef<HTMLParagraphElement>(null)

  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(audioDurationFallback)
  const [currentTime, setCurrentTime] = useState(0)
  const [activeIndex, setActiveIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [calibrationTimes, setCalibrationTimes] = useState<Record<number, number>>({})
  const calibrationEnabled =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('kalibrasi')

  const aktif = Math.max(0, Math.min(activeIndex, Math.max(0, baris.length - 1)))
  const barisAktif = adaLirik ? baris[aktif] : null
  const barisSebelum = adaLirik && aktif > 0 ? baris[aktif - 1] : null
  const barisSesudah = adaLirik && aktif < baris.length - 1 ? baris[aktif + 1] : null
  const kataAktif = barisAktif ? kataKunciAktif(barisAktif.teks) : null

  const gambarUlangProgres = useCallback((waktu: number, total: number) => {
    const rasio = total > 0 ? Math.max(0, Math.min(1, waktu / total)) : 0
    if (fillRef.current) {
      fillRef.current.style.transform = `scaleX(${rasio})`
    }
    if (rangeRef.current) {
      rangeRef.current.style.setProperty('--progress', String(rasio))
    }
  }, [])

  const sinkronkanUI = useCallback(
    (waktu: number, total: number) => {
      gambarUlangProgres(waktu, total)
      setCurrentTime(waktu)
      if (adaLirik) {
        const index = cariBaris(waktu, baris)
        setActiveIndex(index)
      }
    },
    [adaLirik, baris, gambarUlangProgres],
  )

  useEffect(() => {
    if (!playing) return

    let raf = 0
    let detikTerakhir = -1
    let indexTerakhir = -1

    const tick = () => {
      const audio = audioRef.current
      if (!audio) return

      const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration
      const waktu = audio.currentTime
      gambarUlangProgres(waktu, total)

      const detik = Math.floor(waktu)
      if (detik !== detikTerakhir) {
        detikTerakhir = detik
        setCurrentTime(waktu)
      }

      if (adaLirik) {
        const index = cariBaris(waktu, baris)
        if (index !== indexTerakhir) {
          indexTerakhir = index
          setActiveIndex(index)
        }
      }

      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, duration, adaLirik, baris, gambarUlangProgres])

  useEffect(() => {
    gambarUlangProgres(currentTime, duration)
  }, [currentTime, duration, gambarUlangProgres])

  useEffect(() => {
    const card = lyricsRef.current
    const line = currentLineRef.current
    if (!card || !line) return
    const offset = line.offsetTop - card.clientHeight / 2 + line.clientHeight / 2
    card.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' })
  }, [aktif])

  const recordCalibrationLine = () => {
    const audio = audioRef.current
    if (!audio) return
    setCalibrationTimes((previous) => ({
      ...previous,
      [aktif]: Number(audio.currentTime.toFixed(3)),
    }))
  }

  const copyCalibration = async () => {
    const result = baris.map((line, index) => ({
      waktu: calibrationTimes[index] ?? line.waktu,
      teks: line.teks,
      ...(line.jenis ? { jenis: line.jenis } : {}),
    }))
    await navigator.clipboard.writeText(JSON.stringify(result, null, 2))
  }

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio) return

    if (playing) {
      audio.pause()
      return
    }

    try {
      setError(null)
      const baruDimuat = !audio.getAttribute('src')
      const mulaiDari = currentTime
      if (baruDimuat) {
        audio.src = '/yelyel_algorion_rombongan.mp3'
        audio.load()
      }
      if (audio.ended || (!baruDimuat && Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.05)) {
        audio.currentTime = 0
        sinkronkanUI(0, duration)
      }
      await audio.play()
      // Bila pengguna menggeser posisi sebelum audio dimuat, play() bisa memulai
      // dari 0; pindahkan ke posisi pilihan setelah pemutaran benar-benar jalan.
      if (baruDimuat && mulaiDari > 0.5 && Math.abs(audio.currentTime - mulaiDari) > 1.5) {
        const total = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : duration
        audio.currentTime = Math.min(mulaiDari, Math.max(0, total - 0.25))
        sinkronkanUI(audio.currentTime, total)
      }
    } catch {
      setPlaying(false)
      setError('Audio belum bisa diputar. Coba tekan tombol putar sekali lagi.')
    }
  }

  const onSeek = (nilai: number) => {
    const audio = audioRef.current
    const total = Number.isFinite(audio?.duration) && audio && audio.duration > 0 ? audio.duration : duration
    const waktu = Math.max(0, Math.min(total, nilai))
    if (audio && audio.getAttribute('src')) {
      audio.currentTime = waktu
    }
    sinkronkanUI(waktu, total)
  }

  const onLoadedMetadata = () => {
    const audio = audioRef.current
    if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
      // Dibulatkan agar total tampil konsisten 2:22 (berkas 141,9 detik).
      setDuration(Math.round(audio.duration))
      // Terapkan posisi yang dipilih sebelum audio sempat dimuat.
      if (currentTime > 0.5 && currentTime < audio.duration - 0.2) {
        audio.currentTime = currentTime
      }
      gambarUlangProgres(audio.currentTime, audio.duration)
    }
  }

  const onEnded = () => {
    setPlaying(false)
    if (adaLirik) setActiveIndex(baris.length - 1)
    setCurrentTime(duration)
  }

  return (
    <section id="yel-yel" className="yell" aria-labelledby="yel-title">
      <div className="yell__inner">
        <header className="yell__head">
          <h2 id="yel-title" className="section-title">
            Yel-yel
          </h2>
          <p className="section-lead yell__lead">
            Dengarkan yel-yel ALGORION IV sambil mengikuti liriknya.
          </p>
        </header>

        <div className="yell__grid">
          <div className="yell__keywords" aria-label="LOGIC, UNITY, SOLUTION">
            {keywords.map((kata) => (
              <span
                key={kata}
                className={`yell__keyword${kataAktif === kata ? ' is-active' : ''}`}
                aria-hidden="true"
              >
                {kata}
              </span>
            ))}
          </div>

          <div className="yell__panel">
            <div ref={lyricsRef} className="yell__lyrics" aria-label="Lirik yel-yel">
              {adaLirik && barisAktif ? (
                <>
                  <p className="yell__line yell__line--prev" aria-hidden="true">
                    {barisSebelum?.teks ?? ''}
                  </p>
                  <p
                    ref={currentLineRef}
                    className={`yell__line yell__line--current${barisAktif.jenis === 'aba-aba' ? ' is-cue' : ''}`}
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {barisAktif.teks}
                  </p>
                  <p className="yell__line yell__line--next" aria-hidden="true">
                    {barisSesudah?.teks ?? ''}
                  </p>
                </>
              ) : (
                <div className="yell__lyrics-empty">
                  <p>Lirik yel-yel belum tersedia. Pemutar tetap bisa dipakai.</p>
                </div>
              )}
            </div>

            <div className="yell__player" role="group" aria-label="Pemutar yel-yel ALGORION">
              <button
                type="button"
                className="yell__toggle"
                onClick={togglePlay}
                aria-label={playing ? 'Jeda yel-yel' : 'Putar yel-yel'}
                aria-pressed={playing}
              >
                {playing ? (
                  <Pause size={26} fill="currentColor" strokeWidth={1.8} aria-hidden="true" />
                ) : (
                  <Play size={26} fill="currentColor" strokeWidth={1.8} aria-hidden="true" />
                )}
              </button>

              <div className="yell__player-main">
                <div className="yell__player-meta">
                  <span className="yell__player-name">
                    {playing ? 'Sedang diputar' : 'Yel-yel ALGORION IV'}
                  </span>
                  <span className="yell__player-time" aria-live="off">
                    {formatWaktu(currentTime)} <span aria-hidden="true">/</span>{' '}
                    <span className="sr-only">dari</span> {formatWaktu(duration)}
                  </span>
                </div>

                <div className="yell__seek">
                  <div className="yell__seek-rail" aria-hidden="true">
                    <div ref={fillRef} className="yell__seek-fill" />
                  </div>
                  <input
                    ref={rangeRef}
                    className="yell__range"
                    type="range"
                    min={0}
                    max={Math.max(1, Math.round(duration))}
                    step={1}
                    value={Math.min(Math.round(currentTime), Math.max(1, Math.round(duration)))}
                    onChange={(event) => onSeek(Number(event.target.value))}
                    aria-label="Posisi audio yel-yel"
                    aria-valuetext={`${formatWaktu(currentTime)} dari ${formatWaktu(duration)}`}
                  />
                </div>
              </div>
            </div>

            {error && (
              <p className="yell__error" role="alert">
                {error}
              </p>
            )}

            {calibrationEnabled && (
              <div className="yell__calibration" aria-label="Kalibrasi waktu lirik">
                <button type="button" onClick={recordCalibrationLine}>
                  Mulai baris: {aktif + 1}
                </button>
                <button type="button" onClick={copyCalibration}>
                  Salin hasil
                </button>
                <span>{Object.keys(calibrationTimes).length}/{baris.length}</span>
              </div>
            )}

            <p className="sr-only">
              {adaLirik
                ? 'Pemutar audio yel-yel. Gunakan tombol putar, lalu geser bilah posisi untuk berpindah bagian.'
                : 'Pemutar audio yel-yel. Teks lirik belum tersedia.'}
            </p>
          </div>
        </div>
      </div>

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={onEnded}
        onLoadedMetadata={onLoadedMetadata}
        onError={() => {
          setPlaying(false)
          setError('Audio gagal dimuat. Periksa koneksi lalu coba lagi.')
        }}
      />
    </section>
  )
}
