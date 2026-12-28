import { useEffect, useState } from 'react'
import './Countdown.css'

const PUNCAK = new Date('2026-12-29T00:00:00+07:00').getTime()
const SATU_HARI = 24 * 60 * 60 * 1000
const formatHari = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  timeZone: 'Asia/Jakarta',
})

export function Countdown() {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(interval)
  }, [])

  const awalPra = PUNCAK - SATU_HARI
  const akhirPuncak = PUNCAK + SATU_HARI
  const praHariIni = now >= awalPra && now < PUNCAK
  const puncakHariIni = now >= PUNCAK && now < akhirPuncak
  const selesai = now >= akhirPuncak
  const sisa = Math.max(0, PUNCAK - now)
  const progres = Math.max(0, Math.min(1, (now - awalPra) / SATU_HARI))

  const nilai = [
    { label: 'Hari', value: Math.floor(sisa / SATU_HARI), pad: false },
    { label: 'Jam', value: Math.floor((sisa % SATU_HARI) / 3_600_000), pad: true },
    { label: 'Menit', value: Math.floor((sisa % 3_600_000) / 60_000), pad: true },
    { label: 'Detik', value: Math.floor((sisa % 60_000) / 1000), pad: true },
  ]

  const hariPra = formatHari.format(awalPra)
  const hariPuncak = formatHari.format(PUNCAK)
  const angkaWaktu = `${nilai[0].value} hari, ${String(nilai[1].value).padStart(2, '0')} jam, ${String(nilai[2].value).padStart(2, '0')} menit, ${String(nilai[3].value).padStart(2, '0')} detik`

  return (
    <section className="countdown" aria-labelledby="countdown-title">
      <div className="countdown__inner">
        <h2 id="countdown-title" className="countdown__title">
          {puncakHariIni
            ? 'Puncak HAKRAB hari ini'
            : selesai
              ? 'HAKRAB 2026 telah selesai'
              : 'Menuju Puncak HAKRAB'}
        </h2>

        {!puncakHariIni && !selesai && (
          <p className="countdown__description">
            {praHariIni
              ? 'Pra HAKRAB berlangsung hari ini'
              : 'Pra HAKRAB 28 Desember, puncak 29 Desember'}
          </p>
        )}

        {!puncakHariIni && !selesai && (
          <div className="countdown__numbers" role="timer" aria-label={angkaWaktu}>
            {nilai.map(({ label, value, pad }) => {
              const displayValue = pad ? String(value).padStart(2, '0') : String(value)
              return (
                <div className="countdown__unit" key={label} aria-hidden="true">
                  <span className="countdown__number-window">
                    <span className="countdown__number" key={displayValue}>
                      {displayValue}
                    </span>
                  </span>
                  <span className="countdown__label">{label}</span>
                </div>
              )
            })}
          </div>
        )}

        <ol className="countdown__timeline" aria-label="Tahapan HAKRAB">
          <li
            className={`countdown__milestone${praHariIni ? ' is-current' : ''}${now >= PUNCAK ? ' is-complete' : ''}`}
            aria-current={praHariIni ? 'step' : undefined}
          >
            <span className="countdown__marker" aria-hidden="true" />
            <span className="countdown__milestone-label">
              <time dateTime={new Date(awalPra).toISOString()}>
                {hariPra} Pra HAKRAB
              </time>
            </span>
          </li>
          <li
            className={`countdown__milestone countdown__milestone--peak${puncakHariIni ? ' is-current' : ''}${selesai ? ' is-complete' : ''}`}
            aria-current={puncakHariIni ? 'step' : undefined}
          >
            <span className="countdown__marker" aria-hidden="true" />
            <span className="countdown__milestone-label">
              <time dateTime={new Date(PUNCAK).toISOString()}>
                {hariPuncak} Puncak
              </time>
            </span>
          </li>
          <li className="countdown__timeline-track" aria-hidden="true">
            <span
              className="countdown__timeline-progress"
              style={{ transform: `scaleX(${progres})` }}
            />
          </li>
        </ol>
      </div>
    </section>
  )
}
