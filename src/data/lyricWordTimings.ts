export interface WordTiming {
  start: number
  end: number
  confidence?: number
}

export const lyricWordTimings: Readonly<
  Partial<Record<number, readonly (WordTiming | null)[]>>
> = {
  // Only the second "hei, apa kata mama..." line matched with reliable word timings.
  31: [
    { start: 97.88, end: 98.56, confidence: 0.96 },
    { start: 98.96, end: 99.36, confidence: 0.977 },
    { start: 99.36, end: 99.98, confidence: 0.998 },
    { start: 99.98, end: 100.66, confidence: 0.959 },
    { start: 101.44, end: 101.9, confidence: 0.965 },
    { start: 101.9, end: 102.42, confidence: 0.996 },
    { start: 102.42, end: 103.12, confidence: 0.98 },
  ],
}

export const keywordWordTimings: Record<'LOGIC' | 'UNITY' | 'SOLUTION', readonly WordTiming[]> = {
  // No keyword interval was confidently matched to the source audio.
  LOGIC: [],
  UNITY: [],
  SOLUTION: [],
}

// Zero-based source lyric rows that still need an ear check.
export const doubtfulLyricLines: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20,
  21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41,
]
