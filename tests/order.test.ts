import { describe, expect, it } from 'vitest'
import order from '../content/order.json'
import { content } from '../src/content'
import { orderedWords } from '../src/domain/course'

const place = (id: string) => order.indexOf(id) + 1

describe('order for practising everything', () => {
  it('has every word once', () => {
    expect([...order].sort()).toEqual(content.words.map((w) => w.id).sort())
  })

  it('teaches numbers, prices and basic wants within the first 60 words', () => {
    for (const id of ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'how-much', 'baht', 'want-to', 'water', 'rice'])
      expect(place(id), id).toBeLessThanOrEqual(60)
  })

  it('never teaches two countries on the same day', () => {
    const countries = content.words.filter((w) => w.group === 'country' && w.id !== 'thai').map((w) => place(w.id)).sort((a, b) => a - b)
    countries.slice(1).forEach((c, i) => expect(c - countries[i]).toBeGreaterThan(10))
  })

  it('leaves the order inside the lessons as it was', () => {
    expect(orderedWords(content, 'male', 'order').map((w) => w.order)).toEqual(content.words.map((_, i) => i + 1))
    expect(orderedWords(content, 'female', 'order')[0].id).toBe('i-female')
    expect(orderedWords(content, 'female')[0].id).toBe('i-female')
    expect(orderedWords(content, 'male').map((w) => w.id)).toEqual(order)
  })
})

/** Levels whose sentences were rewritten for this order. */
const LEVELS = [1, 2, 3]

describe('sentences', () => {
  const level = new Map(content.words.map((w) => [w.id, w.level]))
  const fillers = new Set(content.words.filter((w) => w.filler).map((w) => w.id))
  const sentences = content.sentences.filter((s) => LEVELS.includes(level.get(s.word)!))

  it('have at most one word not taught yet, besides the word to learn and the fillers', () => {
    const untaught = (word: string, tokens: string) =>
      [...new Set(tokens.split(' '))].filter((t) => t !== word && t !== ',' && !t.startsWith('{') && !fillers.has(t) && !(place(t) && place(t) < place(word)))
    expect(sentences.filter((s) => untaught(s.word, s.tokens).length > 1).map((s) => s.id)).toEqual([])
  })

  it('are all written for this app', () => {
    expect(sentences.filter((s) => s.source !== 'original').map((s) => s.id)).toEqual([])
  })
})
