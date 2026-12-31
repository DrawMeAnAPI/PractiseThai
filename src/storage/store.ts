import type { WordProgress } from '../domain/progress'
import type { Gender } from '../domain/types'

export interface SaveData {
  version: 1
  gender: Gender | null
  words: Record<string, WordProgress>
}

/** Everything the app saves goes through this, so the browser storage can be replaced later. */
export interface Store {
  load(): SaveData
  save(data: SaveData): void
}

export const emptyData = (): SaveData => ({ version: 1, gender: null, words: {} })

export function isSaveData(value: unknown): value is SaveData {
  if (typeof value !== 'object' || value === null) return false
  const d = value as Record<string, unknown>
  if (d.version !== 1 || !(d.gender === null || d.gender === 'male' || d.gender === 'female')) return false
  if (typeof d.words !== 'object' || d.words === null || Array.isArray(d.words)) return false
  return Object.values(d.words).every((p) => {
    if (typeof p !== 'object' || p === null) return false
    const w = p as Record<string, unknown>
    return (
      ['seen', 'correct', 'streak', 'lastSeen', 'due', 'shown'].every((k) => Number.isSafeInteger(w[k]) && (w[k] as number) >= 0) &&
      (w.correct as number) <= (w.seen as number) &&
      (w.streakDay === null || typeof w.streakDay === 'string') &&
      (w.status === 'learning' || w.status === 'known')
    )
  })
}
