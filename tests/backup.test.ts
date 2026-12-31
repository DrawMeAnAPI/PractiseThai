import { describe, expect, it } from 'vitest'
import { introduce, recordAnswer } from '../src/domain/progress'
import { createBackup, readBackup } from '../src/storage/backup'
import type { SaveData } from '../src/storage/store'

const now = new Date(2027, 0, 10, 10).getTime()
const data: SaveData = {
  version: 2,
  gender: 'female',
  words: { eat: recordAnswer(introduce(now), true, now), like: recordAnswer(introduce(now), false, now) },
  games: { colours: { red: { seen: 3, correct: 2 } } },
}

describe('export and import', () => {
  it('gives back exactly the same data, gender included', () => {
    const { name, text } = createBackup(data, now)
    expect(name).toBe('practise-thai-2027-01-10.json')
    expect(readBackup(text)).toEqual({ exportedAt: new Date(now).toISOString(), data })
  })

  it('still reads exports made before the mini-games', () => {
    const { games: _, ...old } = data
    const text = JSON.stringify({ app: 'practise-thai', exportedAt: new Date(now).toISOString(), data: { ...old, version: 1 } })
    expect(readBackup(text).data).toEqual({ ...data, games: {} })
  })

  it('refuses files that are not a valid export', () => {
    const { text } = createBackup(data, now)
    const change = (edit: (b: any) => void) => {
      const b = JSON.parse(text)
      edit(b)
      return JSON.stringify(b)
    }
    for (const bad of ['', '{oops', 'null', '[]', '{}', JSON.stringify(data), change((b) => { b.app = 'other' }), change((b) => { delete b.exportedAt })])
      expect(() => readBackup(bad), bad).toThrow(/PractiseThai/)
    for (const bad of [
      change((b) => { b.data.version = 3 }),
      change((b) => { b.data.gender = 'x' }),
      change((b) => { b.data.words.eat.seen = -1 }),
      change((b) => { b.data.words.eat.correct = 5 }),
      change((b) => { b.data.words.eat.due = null }),
      change((b) => { b.data.words = [] }),
      change((b) => { delete b.data.games }),
      change((b) => { b.data.games.colours.red.correct = 9 }),
    ])
      expect(() => readBackup(bad), bad).toThrow(/damaged/)
  })
})
