import type { GameResults } from '../domain/games'
import type { WordProgress } from '../domain/progress'
import type { Daily } from '../domain/practice'
import type { Gender } from '../domain/types'

export interface SaveData {
  version: 2
  gender: Gender | null
  words: Record<string, WordProgress>
  /** Mini-game results, kept apart from the sentence results. */
  games: GameResults
  /** Optional, so that data saved before these settings, or by an older version of the app, still loads. */
  daily?: Daily
  /** Lessons to practise ("1.3"). Missing: everything. */
  lessons?: string[]
}

/** Everything the app saves goes through this, so the browser storage can be replaced later. */
export interface Store {
  load(): SaveData
  save(data: SaveData): void
}

export const emptyData = (): SaveData => ({ version: 2, gender: null, words: {}, games: {} })

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isCount = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 0

/** Checks saved data, and upgrades data saved before the mini-games. Null when it can't be read. */
export function readSaveData(value: unknown): SaveData | null {
  const data = isRecord(value) && value.version === 1 ? { ...value, version: 2, games: {} } : value
  return isSaveData(data) ? data : null
}

function isSaveData(value: unknown): value is SaveData {
  if (!isRecord(value)) return false
  const d = value
  if (d.version !== 2 || !(d.gender === null || d.gender === 'male' || d.gender === 'female')) return false
  if (d.lessons !== undefined && !(Array.isArray(d.lessons) && d.lessons.every((l) => typeof l === 'string'))) return false
  const daily = d.daily
  if (daily !== undefined && !(isRecord(daily) && typeof daily.day === 'string' && isCount(daily.added) && isCount(daily.limit))) return false
  if (!isRecord(d.words) || !isRecord(d.games)) return false
  const gamesOk = Object.values(d.games).every(
    (game) => isRecord(game) && Object.values(game).every((r) => isRecord(r) && isCount(r.seen) && isCount(r.correct) && r.correct <= r.seen),
  )
  return gamesOk && Object.values(d.words).every((w) => {
    if (!isRecord(w)) return false
    return (
      ['seen', 'correct', 'streak', 'lastSeen', 'due', 'shown'].every((k) => isCount(w[k])) &&
      (w.correct as number) <= (w.seen as number) &&
      (w.streakDay === null || typeof w.streakDay === 'string') &&
      (w.status === 'learning' || w.status === 'known')
    )
  })
}
