import { describe, expect, it } from 'vitest'
import { introduce } from '../src/domain/progress'
import { browserStore } from '../src/storage/browserStore'
import { createBackup, readBackup } from '../src/storage/backup'
import { emptyData } from '../src/storage/store'

function memory(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial))
  return { items, getItem: (k: string) => items.get(k) ?? null, setItem: (k: string, v: string) => void items.set(k, v) }
}

describe('browser storage', () => {
  it('starts empty and gives back what was saved', () => {
    const storage = memory()
    expect(browserStore(storage).load()).toEqual(emptyData())
    const data = { ...emptyData(), gender: 'female' as const, words: { eat: introduce(1000) } }
    browserStore(storage).save(data)
    expect(browserStore(storage).load()).toEqual(data)
  })

  it('keeps the progress saved before the mini-games', () => {
    const words = { eat: introduce(1000) }
    const storage = memory({ 'practise-thai': JSON.stringify({ version: 1, gender: 'male', words }) })
    expect(browserStore(storage).load()).toEqual({ version: 2, gender: 'male', words, games: {} })
    expect(storage.items.has('practise-thai.unreadable')).toBe(false)
  })

  it('keeps the progress saved before the lesson choice, and saves the new settings', () => {
    const old = { version: 2, gender: 'female', words: { eat: introduce(1000) }, games: { days: { monday: { seen: 1, correct: 1 } } } }
    const storage = memory({ 'practise-thai': JSON.stringify(old) })
    const data = browserStore(storage).load()
    expect(data).toEqual(old)
    const next = { ...data, lessons: ['1.3', '2.1'], daily: { day: '2027-01-05', added: 4, limit: 10 } }
    browserStore(storage).save(next)
    expect(browserStore(storage).load()).toEqual(next)
    expect(readBackup(createBackup(next, 0).text).data).toEqual(next)
    expect(readBackup(createBackup(data, 0).text).data).toEqual(old)
  })

  it('keeps a copy of data it cannot read', () => {
    for (const bad of ['{oops', '{"version":99}', '{"version":1,"gender":"male","words":{"eat":{}}}', '{"version":2,"gender":"male","words":{},"games":{},"lessons":[3]}']) {
      const storage = memory({ 'practise-thai': bad })
      expect(browserStore(storage).load()).toEqual(emptyData())
      expect(storage.items.get('practise-thai.unreadable')).toBe(bad)
    }
  })
})
