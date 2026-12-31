import { describe, expect, it } from 'vitest'
import { content } from '../src/content'
import { releasedWords } from '../src/domain/course'
import { introduce, type WordProgress } from '../src/domain/progress'
import { accuracy, describeReview, levelTotals, nextDue, weakestWords } from '../src/domain/stats'

const words = releasedWords(content, 'male').filter((w) => w.level === 1)
const now = new Date(2027, 0, 10, 10).getTime()
const made = (seen: number, correct: number, extra: Partial<WordProgress> = {}): WordProgress => ({ ...introduce(now), seen, correct, ...extra })

describe('statistics', () => {
  it('computes accuracy, and none before the first answer', () => {
    expect(accuracy(made(4, 3))).toBe(0.75)
    expect(accuracy(made(0, 0))).toBeNull()
    expect(accuracy(undefined)).toBeNull()
  })

  it('counts each level, and every word once', () => {
    const progress = { [words[0].id]: made(5, 5, { status: 'known' }), [words[1].id]: made(1, 0), 'removed-word': made(1, 1) }
    const totals = levelTotals(content.words, words, progress)
    expect(totals.map((t) => t.level)).toEqual([1, 2, 3])
    expect(totals[0]).toMatchObject({ available: words.length, known: 1, learning: 1, new: words.length - 2 })
    expect(totals.reduce((n, t) => n + t.planned, 0)).toBe(content.words.length)
    for (const t of totals) expect(t.new + t.learning + t.known).toBe(t.available)
  })

  it('lists the weakest words first, without perfect or barely seen ones', () => {
    const [a, b, c, d, e] = words
    const progress = { [a.id]: made(10, 9), [b.id]: made(4, 1), [c.id]: made(8, 8), [d.id]: made(2, 0), [e.id]: made(8, 2) }
    expect(weakestWords(words, progress).map((w) => w.id)).toEqual([e.id, b.id, a.id])
    expect(weakestWords(words, progress, 1).map((w) => w.id)).toEqual([e.id])
    expect(weakestWords(words, {})).toEqual([])
  })

  it('says when the next review is', () => {
    const at = (day: number, hour: number, minute = 0) => describeReview(new Date(2027, 0, day, hour, minute).getTime(), now)
    expect([at(10, 9), at(10, 10), at(10, 10, 10), at(10, 14, 5), at(11, 4), at(13, 4)]).toEqual(['now', 'now', 'in 10 min', 'today 14:05', 'tomorrow', 'in 3 days'])
    // 1 a.m. is still the evening before.
    expect(describeReview(new Date(2027, 0, 11, 4).getTime(), new Date(2027, 0, 11, 1).getTime())).toBe('tomorrow')
    // The day changes in 5 minutes, but the review is still soon.
    expect(describeReview(new Date(2027, 0, 11, 4, 5).getTime(), new Date(2027, 0, 11, 3, 55).getTime())).toBe('in 10 min')
    expect(nextDue(words, { [words[0].id]: made(1, 1, { due: 50 }), [words[1].id]: made(1, 1, { due: 20 }) })).toBe(20)
    expect(nextDue(words, {})).toBeNull()
  })
})
