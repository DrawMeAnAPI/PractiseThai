import { studyDay } from './progress'
import { dueWords, nextNewWord, type Progress } from './session'
import type { Lesson, Word } from './types'

export const NEW_PER_DAY = 10

/** New words of one study day, all lessons together. */
export interface Daily {
  day: string
  added: number
  limit: number
}

/** Reviews come first: fewer new words when many are due at the start of the day. */
export function newWordLimit(reviewsDue: number): number {
  if (reviewsDue > 80) return 0
  if (reviewsDue > 40) return NEW_PER_DAY / 2
  return NEW_PER_DAY
}

/** Today's count: the saved one, or a new one on a new day. `words` are all the words, whatever the choice. */
export function today(saved: Daily | undefined, words: Word[], progress: Progress, now: number): Daily {
  const day = studyDay(now)
  return saved?.day === day ? saved : { day, added: 0, limit: newWordLimit(dueWords(words, progress, now).length) }
}

export const newLeft = (daily: Daily) => Math.max(0, daily.limit - daily.added)

export const withMoreWords = (daily: Daily): Daily => ({ ...daily, limit: Math.max(daily.limit, daily.added) + NEW_PER_DAY })

export const lessonId = (word: Word) => `${word.level}.${word.lesson}`

export const levelsOf = (lessons: Lesson[]) => [...new Set(lessons.map((l) => l.id.split('.')[0]))]

export const lessonsOfLevel = (lessons: Lesson[], level: string) => lessons.filter((l) => l.id.startsWith(level + '.'))

/** The level, when exactly its lessons are chosen. */
export function chosenLevel(lessons: Lesson[], chosen: string[] | undefined): string | undefined {
  return levelsOf(lessons).find((level) => {
    const own = lessonsOfLevel(lessons, level)
    return own.length === chosen?.length && own.every((l) => chosen.includes(l.id))
  })
}

/** The words of the chosen lessons. No choice means everything. */
export function chosenWords(words: Word[], lessons: string[] | undefined): Word[] {
  const chosen = words.filter((w) => lessons?.includes(lessonId(w)))
  return chosen.length > 0 ? chosen : words
}

/** Adds the lessons, or removes them when all are already chosen. Undefined when that means everything. */
export function toggleLessons(chosen: string[] | undefined, lessons: string[], all: string[]): string[] | undefined {
  const before = chosen ?? []
  const remove = lessons.every((l) => before.includes(l))
  const after = all.filter((l) => (lessons.includes(l) ? !remove : before.includes(l)))
  return after.length === 0 || after.length === all.length ? undefined : after
}

export interface Outlook {
  due: number
  /** New words that can come today. */
  fresh: number
  /** Something is new or due. */
  ready: boolean
  /** Untaught words remain, but today's limit is reached. */
  canAddMore: boolean
  /** Some words were started, so they can be practised even when nothing is due. */
  canRepeat: boolean
}

export function outlook(words: Word[], progress: Progress, left: number, now: number): Outlook {
  const due = dueWords(words, progress, now).length
  const untaught = words.filter((w) => !w.filler && !progress[w.id]).length
  const fresh = Math.min(left, untaught)
  return {
    due,
    fresh,
    ready: due > 0 || nextNewWord(words, progress, left) !== undefined,
    canAddMore: fresh === 0 && untaught > 0,
    canRepeat: words.some((w) => !w.filler && progress[w.id]),
  }
}
