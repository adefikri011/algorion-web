import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { lirik as lirikMentah } from 'virtual:lirik'
import {
  doubtfulLyricLines,
  keywordWordTimings,
  lyricWordTimings,
  type WordTiming,
} from '../data/lyricWordTimings'
import { audioDurationFallback, keywords } from '../config/site'

interface LyricWord {
  text: string
  timing: WordTiming | null
}

interface LyricLine {
  sourceIndex: number
  waktu: number
  teks: string
  jenis?: 'lirik' | 'aba-aba'
  words: LyricWord[]
}

interface FlatWord {
  lineIndex: number
  wordIndex: number
  globalIndex: number
  text: string
  timing: WordTiming | null
}

function formatWaktu(detik: number): string {
  if (!Number.isFinite(detik) || detik < 0) return '0:00'
  const bulat = Math.floor(detik)
  return `${Math.floor(bulat / 60)}:${String(bulat % 60).padStart(2, '0')}`
}

function findLineIndex(waktu: number, lines: LyricLine[]): number {
  let active = 0
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]
    const hasCompleteWordTimings =
      line.words.length > 0 && line.words.every((word) => word.timing !== null)
    const start = hasCompleteWordTimings
      ? line.words[0].timing!.start
      : line.waktu
    if (waktu >= start) active = index
  }
  return active
}

export function YellStage() {
  const lines = useMemo(
    () =>
      lirikMentah
        .map((line, sourceIndex): LyricLine => ({
          ...line,
          sourceIndex,
          words: (line.teks.match(/\S+/g) ?? []).map((text, wordIndex) => ({
            text,
            timing: lyricWordTimings[sourceIndex]?.[wordIndex] ?? null,
          })),
        }))
        .sort((a, b) => a.waktu - b.waktu),
    [],
  )
  const flatWords = useMemo(() => {
    let globalIndex = 0
    return lines.flatMap((line, lineIndex) =>
      line.words.map((word, wordIndex): FlatWord => ({
        lineIndex,
        wordIndex,
        globalIndex: globalIndex++,
        text: word.text,
        timing: word.timing,
      })),
    )
  }, [lines])

  const audioRef = useRef<HTMLAudioElement>(null)
  const fillRef = useRef<HTMLDivElement>(null)
  const rangeRef = useRef<HTMLInputElement>(null)
  const clockRef = useRef<HTMLSpanElement>(null)
  const lyricsRef = useRef<HTMLDivElement>(null)
  const currentLineRef = useRef<HTMLParagraphElement>(null)
  const countdownRef = useRef<HTMLSpanElement>(null)
  const wordRefs = useRef<Array<HTMLSpanElement | null>>([])
  const keywordRefs = useRef<Array<HTMLSpanElement | null>>([])
  const activeIndexRef = useRef(0)
  const currentTimeRef = useRef(0)
  const seekTimeRef = useRef(0)
  const displayedSecondRef = useRef(-1)
  const calibrationStartsRef = useRef<Record<number, number>>({})
  const compensationRef = useRef(-0.1)

  useEffect(() => {
    const pauseYell = () => audioRef.current?.pause()
    document.addEventListener('hakrab:pause-yell', pauseYell)
    return () => document.removeEventListener('hakrab:pause-yell', pauseYell)
  }, [])

  const [playing, setPlaying] = useState(false)
  const [duration, setDuration] = useState(audioDurationFallback)
  const [activeIndex, setActiveIndex] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [calibrationIndex, setCalibrationIndex] = useState(0)
  const [calibrationStarts, setCalibrationStarts] = useState<Record<number, number>>({})
  const [playbackRate, setPlaybackRate] = useState(1)
  const [compensation, setCompensation] = useState(-0.1)
  const [calibrationMessage, setCalibrationMessage] = useState<string | null>(null)
  const calibrationEnabled =
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).has('kalibrasi')

  const activeLine = lines[activeIndex] ?? null
  const previousLine = activeIndex > 0 ? lines[activeIndex - 1] : null
  const nextLine = activeIndex < lines.length - 1 ? lines[activeIndex + 1] : null
  const nextCalibrationWord = flatWords[calibrationIndex] ?? null

  const updateVisuals = useCallback(
    (waktu: number, total: number) => {
      currentTimeRef.current = waktu
      seekTimeRef.current = waktu

      const ratio = total > 0 ? Math.max(0, Math.min(1, waktu / total)) : 0
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${ratio})`
      if (rangeRef.current) {
        rangeRef.current.value = String(Math.min(waktu, total))
        rangeRef.current.setAttribute(
          'aria-valuetext',
          `${formatWaktu(waktu)} dari ${formatWaktu(total)}`,
        )
      }
      const second = Math.floor(waktu)
      if (clockRef.current && displayedSecondRef.current !== second) {
        displayedSecondRef.current = second
        clockRef.current.textContent = formatWaktu(waktu)
      }

      if (lines.length === 0) return
      const lineIndex = findLineIndex(waktu, lines)
      if (activeIndexRef.current !== lineIndex) {
        activeIndexRef.current = lineIndex
        setActiveIndex(lineIndex)
      }

      const line = lines[lineIndex]
      let currentWord = false
      const hasCompleteWordTimings =
        line.words.length > 0 && line.words.every((word) => word.timing !== null)
      line.words.forEach((word, index) => {
        const node = wordRefs.current[index]
        if (!node) return

        const timing = word.timing
        let state = hasCompleteWordTimings ? 'upcoming' : 'line'
        if (hasCompleteWordTimings && timing && waktu < timing.start) state = 'upcoming'
        else if (hasCompleteWordTimings && timing && waktu >= timing.end) state = 'complete'
        else if (hasCompleteWordTimings && timing) {
          state = 'current'
          currentWord = true
          const span = Math.max(0.001, timing.end - timing.start)
          const progress = Math.max(0, Math.min(1, (waktu - timing.start) / span))
          node.style.setProperty('--word-progress', `${progress * 100}%`)
        }
        if (node.dataset.state !== state) node.dataset.state = state
      })

      const upcomingWord = flatWords.find(
        (word) => word.timing && word.timing.start > waktu,
      )
      const nextLine = lines[lineIndex + 1]
      const nextLineHasCompleteWordTimings =
        !!nextLine &&
        nextLine.words.length > 0 &&
        nextLine.words.every((word) => word.timing !== null)
      const nextLineStart = nextLine
        ? nextLineHasCompleteWordTimings
          ? nextLine.words[0].timing!.start
          : nextLine.waktu
        : undefined
      const upcomingStart = [
        upcomingWord?.timing?.start,
        nextLineStart,
      ]
        .filter((start): start is number => start !== undefined && start > waktu)
        .sort((a, b) => a - b)[0]
      if (countdownRef.current) {
        const remaining = upcomingStart ? upcomingStart - waktu : 0
        const dots = !currentWord && remaining > 0 && remaining <= 3.2
          ? '•'.repeat(Math.min(3, Math.ceil(remaining)))
          : ''
        countdownRef.current.textContent = dots
        countdownRef.current.hidden = dots.length === 0
      }

      keywords.forEach((keyword, index) => {
        const isActive = keywordWordTimings[keyword].some(
          (timing) => waktu >= timing.start && waktu < timing.end,
        )
        const node = keywordRefs.current[index]
        if (node && node.classList.contains('is-active') !== isActive) {
          node.classList.toggle('is-active', isActive)
        }
      })
    },
    [flatWords, lines],
  )

  useEffect(() => {
    updateVisuals(currentTimeRef.current, duration)
  }, [activeIndex, duration, updateVisuals])

  useEffect(() => {
    const card = lyricsRef.current
    const line = currentLineRef.current
    if (!card || !line) return
    const offset = line.offsetTop - card.clientHeight / 2 + line.clientHeight / 2
    card.scrollTo({ top: Math.max(0, offset), behavior: 'smooth' })
  }, [activeIndex])

  useEffect(() => {
    if (!playing) return
    let frame = 0

    const tick = () => {
      const audio = audioRef.current
      if (!audio) return
      const total = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : duration
      updateVisuals(audio.currentTime, total)
      frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [duration, playing, updateVisuals])

  const recordCalibrationWord = useCallback(() => {
    if (!calibrationEnabled || calibrationIndex >= flatWords.length) return
    const audio = audioRef.current
    const word = flatWords[calibrationIndex]
    if (!audio || !word) return
    if (audio.paused) {
      setCalibrationMessage('Putar audio sebelum mencatat kata.')
      return
    }

    const time = Math.max(
      0,
      audio.currentTime + compensationRef.current * audio.playbackRate,
    )
    const nextStarts = {
      ...calibrationStartsRef.current,
      [word.globalIndex]: Number(time.toFixed(3)),
    }
    calibrationStartsRef.current = nextStarts
    setCalibrationStarts(nextStarts)
    setCalibrationMessage(null)
    setCalibrationIndex((current) => current + 1)
  }, [calibrationEnabled, calibrationIndex, flatWords])

  useEffect(() => {
    if (!calibrationEnabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || event.repeat) return
      const target = event.target
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      ) return
      event.preventDefault()
      recordCalibrationWord()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [calibrationEnabled, recordCalibrationWord])

  const togglePlay = async () => {
    const audio = audioRef.current
    if (!audio) return

    if (!audio.paused) {
      audio.pause()
      return
    }

    try {
      setError(null)
      if (!audio.getAttribute('src')) {
        audio.src = '/yelyel_algorion_rombongan.mp3'
        audio.load()
      }
      if (audio.ended || (Number.isFinite(audio.duration) && audio.currentTime >= audio.duration - 0.05)) {
        audio.currentTime = 0
        updateVisuals(0, duration)
      } else if (audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
        audio.currentTime = seekTimeRef.current
      }
      await audio.play()
    } catch {
      setError('Audio belum bisa diputar. Coba tekan tombol putar sekali lagi.')
    }
  }

  const onSeek = (nilai: number) => {
    const audio = audioRef.current
    const total = Number.isFinite(audio?.duration) && audio && audio.duration > 0
      ? audio.duration
      : duration
    const time = Math.max(0, Math.min(total, nilai))
    seekTimeRef.current = time
    if (audio && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = time
    }
    updateVisuals(time, total)
  }

  const onLoadedMetadata = () => {
    const audio = audioRef.current
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return
    setDuration(audio.duration)
    audio.currentTime = Math.min(seekTimeRef.current, audio.duration)
    updateVisuals(audio.currentTime, audio.duration)
  }

  const onEnded = () => {
    setPlaying(false)
    const audio = audioRef.current
    const total = audio && Number.isFinite(audio.duration) ? audio.duration : duration
    updateVisuals(total, total)
  }

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate)
    if (audioRef.current) audioRef.current.playbackRate = rate
  }

  const rewindOneWord = () => {
    const target = Math.max(0, calibrationIndex - 1)
    const targetWord = flatWords[target]
    if (!targetWord) return
    const previousStart = calibrationStartsRef.current[targetWord.globalIndex]
    const nextStarts = Object.fromEntries(
      Object.entries(calibrationStartsRef.current)
        .filter(([index]) => Number(index) < targetWord.globalIndex),
    )
    calibrationStartsRef.current = nextStarts
    setCalibrationStarts(nextStarts)
    setCalibrationIndex(target)
    const targetTime = previousStart ?? targetWord.timing?.start
    if (targetTime !== undefined) {
      seekTimeRef.current = targetTime
      const audio = audioRef.current
      if (audio && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
        audio.currentTime = targetTime
      }
      updateVisuals(targetTime, duration)
    }
    setCalibrationMessage(null)
  }

  const repeatCalibrationLine = () => {
    const current = flatWords[Math.min(calibrationIndex, flatWords.length - 1)]
    if (!current) return
    const firstIndex = flatWords.findIndex((word) => word.lineIndex === current.lineIndex)
    const firstWord = flatWords[firstIndex]
    const line = lines[current.lineIndex]
    const start = firstWord.timing?.start ?? line.waktu
    const nextStarts = Object.fromEntries(
      Object.entries(calibrationStartsRef.current)
        .filter(([index]) => Number(index) < firstWord.globalIndex),
    )
    calibrationStartsRef.current = nextStarts
    setCalibrationStarts(nextStarts)
    setCalibrationIndex(firstIndex)
    seekTimeRef.current = start
    const audio = audioRef.current
    if (audio && audio.readyState >= HTMLMediaElement.HAVE_METADATA) {
      audio.currentTime = start
    }
    updateVisuals(start, duration)
    setCalibrationMessage(null)
  }

  const getCalibrationResult = () => {
    const linesResult = lirikMentah.map((_sourceLine, sourceIndex) => {
      const lineIndex = lines.findIndex((entry) => entry.sourceIndex === sourceIndex)
      const line = lines[lineIndex]
      return line.words.map((word, wordIndex) => {
        const flatWord = flatWords.find(
          (entry) => entry.lineIndex === lineIndex && entry.wordIndex === wordIndex,
        )
        if (!flatWord) return null
        const start = calibrationStartsRef.current[flatWord.globalIndex] ?? word.timing?.start
        const nextWord = flatWords[flatWord.globalIndex + 1]
        const nextStart = nextWord
          ? calibrationStartsRef.current[nextWord.globalIndex] ?? nextWord.timing?.start
          : undefined
        const wasCalibrated = calibrationStartsRef.current[flatWord.globalIndex] !== undefined
        const end = wasCalibrated
          ? nextStart ?? word.timing?.end ?? (nextWord ? undefined : duration)
          : word.timing?.end ?? nextStart ?? (nextWord ? undefined : duration)
        if (start === undefined || end === undefined || end <= start) return null
        return {
          start,
          end,
          ...(!wasCalibrated && word.timing?.confidence !== undefined
            ? { confidence: word.timing.confidence }
            : {}),
        }
      })
    })
    const doubtfulLinesResult = linesResult.flatMap((timings, sourceIndex) =>
      timings.some((timing) => timing === null) ? [sourceIndex] : [],
    )
    return {
      lyricWordTimings: linesResult,
      keywordWordTimings,
      doubtfulLyricLines: doubtfulLinesResult,
    }
  }

  const copyCalibration = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(getCalibrationResult(), null, 2))
      setCalibrationMessage('Hasil kalibrasi disalin.')
    } catch {
      setCalibrationMessage('Tidak dapat menyalin. Unduh hasil sebagai gantinya.')
    }
  }

  const downloadCalibration = () => {
    const blob = new Blob([JSON.stringify(getCalibrationResult(), null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'lyric-word-timings.json'
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    setCalibrationMessage('File kalibrasi diunduh.')
  }

  const changeCompensation = (value: number) => {
    setCompensation(value)
    compensationRef.current = value
  }

  const renderLineWords = (line: LyricLine, index: number) =>
    line.words.map((word, wordIndex) => (
      <Fragment key={`${line.sourceIndex}-${wordIndex}`}>
        {wordIndex > 0 ? ' ' : ''}
        <span
          ref={index === activeIndex ? (node) => { wordRefs.current[wordIndex] = node } : undefined}
          className="yell__word"
          data-state="upcoming"
          title={
            doubtfulLyricLines.includes(line.sourceIndex)
              ? 'Waktu kata ini perlu dicek dengan telinga'
              : undefined
          }
        >
          {word.text}
        </span>
      </Fragment>
    ))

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
            {keywords.map((keyword, index) => (
              <span
                key={keyword}
                ref={(node) => { keywordRefs.current[index] = node }}
                className="yell__keyword"
                aria-hidden="true"
              >
                {keyword}
              </span>
            ))}
          </div>

          <div className="yell__panel">
            {calibrationEnabled && (
              <div className="yell__calibration-prompt" aria-live="polite">
                <span>Kata berikutnya</span>
                <strong>{nextCalibrationWord?.text ?? 'Selesai'}</strong>
              </div>
            )}

            <div ref={lyricsRef} className="yell__lyrics" aria-label="Lirik yel-yel">
              {activeLine ? (
                <>
                  <p className="yell__line yell__line--prev" aria-hidden="true">
                    {previousLine?.teks ?? ''}
                  </p>
                  <p
                    ref={currentLineRef}
                    className={`yell__line yell__line--current${activeLine.jenis === 'aba-aba' ? ' is-cue' : ''}`}
                    aria-live="polite"
                    aria-atomic="true"
                  >
                    {renderLineWords(activeLine, activeIndex)}
                  </p>
                  <p className="yell__line yell__line--next" aria-hidden="true">
                    {nextLine?.teks ?? ''}
                  </p>
                  <span ref={countdownRef} className="yell__countdown" aria-hidden="true" hidden />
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
                    <span ref={clockRef}>0:00</span> <span aria-hidden="true">/</span>{' '}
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
                    max={duration}
                    step={0.1}
                    defaultValue={0}
                    onChange={(event) => onSeek(Number(event.target.value))}
                    aria-label="Posisi audio yel-yel"
                    aria-valuetext={`0:00 dari ${formatWaktu(duration)}`}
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
                <div className="yell__calibration-actions">
                  <button
                    type="button"
                    onClick={recordCalibrationWord}
                    disabled={calibrationIndex >= flatWords.length}
                  >
                    Catat kata
                  </button>
                  <button type="button" onClick={rewindOneWord} disabled={calibrationIndex === 0}>
                    Mundur satu kata
                  </button>
                  <button type="button" onClick={repeatCalibrationLine} disabled={flatWords.length === 0}>
                    Ulang baris
                  </button>
                </div>
                <div className="yell__calibration-actions">
                  {[0.5, 0.75, 1].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      aria-pressed={playbackRate === rate}
                      onClick={() => changePlaybackRate(rate)}
                    >
                      {rate.toString().replace('.', ',')}x
                    </button>
                  ))}
                </div>
                <label className="yell__calibration-offset">
                  Kompensasi tekan (detik)
                  <input
                    type="number"
                    min={-0.5}
                    max={0.5}
                    step={0.01}
                    value={compensation}
                    onChange={(event) => changeCompensation(Number(event.target.value))}
                  />
                </label>
                <div className="yell__calibration-actions">
                  <button type="button" onClick={copyCalibration}>Salin hasil</button>
                  <button type="button" onClick={downloadCalibration}>Unduh hasil</button>
                  <span>
                    {Object.keys(calibrationStarts).length}/{flatWords.length} kata tercatat
                  </span>
                </div>
                {calibrationMessage && (
                  <p className="yell__calibration-message" role="status">
                    {calibrationMessage}
                  </p>
                )}
              </div>
            )}

            <p className="sr-only">
              Gunakan tombol putar, lalu geser bilah posisi untuk berpindah bagian.
            </p>
          </div>
        </div>
      </div>

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          const audio = audioRef.current
          if (audio) updateVisuals(audio.currentTime, duration)
          setPlaying(false)
        }}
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
