import { describe, expect, it } from 'vitest'
import { introduce } from '../src/domain/progress'
import { browserStore } from '../src/storage/browserStore'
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

  it('keeps a copy of data it cannot read', () => {
    for (const bad of ['{oops', '{"version":99}', '{"version":1,"gender":"male","words":{"eat":{}}}']) {
      const storage = memory({ 'practise-thai': bad })
      expect(browserStore(storage).load()).toEqual(emptyData())
      expect(storage.items.get('practise-thai.unreadable')).toBe(bad)
    }
  })
})
