export type Status = 'new' | 'learning' | 'known'

export interface WordProgress {
  seen: number
  correct: number
  /** Correct answers in a row that counted: the word was due. */
  streak: number
  /** Study day of the first answer of the streak, to check that it spans 2 days. */
  streakDay: string | null
  /** Times in ms. */
  lastSeen: number
  due: number
  status: Exclude<Status, 'new'>
  /** Number of sentences shown, to rotate through them. */
  shown: number
}

export const KNOWN_STREAK = 4
const DAY_STARTS_AT = 4 // a.m.
const MINUTE = 60_000

/** Delay after 1, 2, 3... correct answers in a row. The last one repeats. */
const INTERVALS: ({ minutes: number } | { days: number })[] = [
  { minutes: 10 },
  { days: 1 },
  { minutes: 10 },
  { days: 3 },
  { days: 7 },
  { days: 14 },
  { days: 30 },
  { days: 60 },
]

function studyDate(time: number): Date {
  const d = new Date(time)
  if (d.getHours() < DAY_STARTS_AT) d.setDate(d.getDate() - 1)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** The day a time belongs to. Studying at 1 a.m. still counts as the day before. */
export function studyDay(time: number): string {
  const d = studyDate(time)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function nextReview(streak: number, now: number): number {
  if (streak <= 0) return now
  const interval = INTERVALS[Math.min(streak, INTERVALS.length) - 1]
  if ('minutes' in interval) return now + interval.minutes * MINUTE
  const d = studyDate(now)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + interval.days, DAY_STARTS_AT).getTime()
}

export function introduce(now: number): WordProgress {
  return { seen: 0, correct: 0, streak: 0, streakDay: null, lastSeen: now, due: now, status: 'learning', shown: 1 }
}

export function isDue(p: WordProgress, now: number): boolean {
  return p.due <= now
}

export function recordAnswer(p: WordProgress, correct: boolean, now: number): WordProgress {
  const base = { ...p, seen: p.seen + 1, correct: p.correct + (correct ? 1 : 0), lastSeen: now, shown: p.shown + 1 }
  if (!correct) return { ...base, streak: 0, streakDay: null, due: now, status: 'learning' }
  // Extra practice before the review is due doesn't move the word forward.
  if (!isDue(p, now)) return base

  const streak = p.streak + 1
  const today = studyDay(now)
  const streakDay = p.streakDay ?? today
  const known = p.status === 'known' || (streak >= KNOWN_STREAK && streakDay !== today)
  return { ...base, streak, streakDay, due: nextReview(streak, now), status: known ? 'known' : 'learning' }
}
