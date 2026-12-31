import { studyDay, type Status, type WordProgress } from './progress'
import type { Progress } from './session'
import type { Word } from './types'

const MIN_ANSWERS = 3

export function statusOf(word: Word, progress: Progress): Status {
  return progress[word.id]?.status ?? 'new'
}

/** Share of right answers from 0 to 1, or null before the first answer. */
export function accuracy(p: WordProgress | undefined): number | null {
  return p && p.seen > 0 ? p.correct / p.seen : null
}

export interface LevelTotals extends Record<Status, number> {
  level: number
  /** Words that can be learned now. */
  available: number
  /** Words of the level, with or without sentences. */
  planned: number
}

export function levelTotals(allWords: Word[], released: Word[], progress: Progress): LevelTotals[] {
  const levels = [...new Set(allWords.map((w) => w.level))].sort((a, b) => a - b)
  return levels.map((level) => {
    const words = released.filter((w) => w.level === level)
    const count = (status: Status) => words.filter((w) => statusOf(w, progress) === status).length
    return {
      level,
      available: words.length,
      planned: allWords.filter((w) => w.level === level).length,
      new: count('new'),
      learning: count('learning'),
      known: count('known'),
    }
  })
}

/** Lowest accuracy first. Words with few answers are left out: one mistake says little. */
export function weakestWords(words: Word[], progress: Progress, count = 5): Word[] {
  const score = (w: Word) => accuracy(progress[w.id]) ?? 1
  return words
    .filter((w) => (progress[w.id]?.seen ?? 0) >= MIN_ANSWERS && score(w) < 1)
    .sort((a, b) => score(a) - score(b) || progress[b.id].seen - progress[a.id].seen)
    .slice(0, count)
}

export function nextDue(words: Word[], progress: Progress): number | null {
  const times = words.flatMap((w) => (progress[w.id] ? [progress[w.id].due] : []))
  return times.length > 0 ? Math.min(...times) : null
}

/** "now", "in 10 min", "today 14:05", "tomorrow", "in 3 days". Days start at 4 a.m. */
export function describeReview(due: number, now: number): string {
  if (due <= now) return 'now'
  const minutes = Math.ceil((due - now) / 60_000)
  if (minutes < 60) return `in ${minutes} min`
  const days = Math.round((Date.parse(studyDay(due)) - Date.parse(studyDay(now))) / 86_400_000)
  if (days === 1) return 'tomorrow'
  if (days > 1) return `in ${days} days`
  const d = new Date(due)
  return `today ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
